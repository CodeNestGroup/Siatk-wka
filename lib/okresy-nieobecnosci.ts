/**
 * Okresy nieobecności — „Nie ma mnie od–do”, także dla meczów dodanych później
 *
 * Co to jest: zapis, odczyt i cofanie okresów z tabeli player_absence_periods (supabase/okresy-nieobecnosci.sql).
 * Eksportuje: typ Okres, sprawdzOkres(dane), pobierzOkresy(idGracza), zapiszOkres(idGracza, okres),
 *   meczeWOkresie(idGracza, okres, znane), usunOkres(id, idGracza, zMeczami), oznaczNieobecnychNaMeczu(tx, idMeczu, data).
 * Używany przez: app/api/mecze/nieobecnosc/route.ts, app/pulpit/page.tsx, lib/admin-mecze.ts (nowe mecze).
 * Uwagi:
 * - match_absences dalej mówi, na których meczach zawodnika nie będzie. Okres jest po to, żeby taki wpis
 *   powstał też przy meczu, którego w chwili zgłoszenia jeszcze nie było.
 * - Oba dni okresu liczą się włącznie. „Dziś” zawsze w strefie Europe/Warsaw.
 * - Zapis na konkretny mecz w trakcie okresu dotyczy tylko tego meczu — okres zostaje.
 */
import type postgres from "postgres"
import { sql } from "@/lib/db"
import { BladZapisu } from "@/lib/mecze"

export type Okres = { id: string; od: string; do: string } // daty RRRR-MM-DD
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
type Tx = postgres.TransactionSql<{}>

const MAKS_DNI = 366 // to samo pilnuje baza (player_absence_periods_dlugosc)
const MAKS_OKRESOW = 20 // aktualnych na osobę; więcej to pomyłka albo skrypt

const dzien = (v: unknown) => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const d = new Date(v + "T00:00:00Z")
  // „2027-02-31” pasuje do wzorca, ale takiego dnia nie ma — baza odpowiedziałaby błędem 500.
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? d : null
}

/** Okres z treści żądania; błąd 400 z powodem, gdy daty są złe. */
export function sprawdzOkres(v: unknown): Omit<Okres, "id"> {
  const o = (v ?? {}) as { od?: unknown; do?: unknown }
  const od = dzien(o.od), doD = dzien(o.do)
  if (!od || !doD) throw new BladZapisu(400, "Podaj początek i koniec nieobecności.")
  if (doD < od) throw new BladZapisu(400, "Koniec nieobecności nie może być przed początkiem.")
  if ((doD.getTime() - od.getTime()) / 864e5 >= MAKS_DNI) throw new BladZapisu(400, "Nieobecność może trwać najwyżej rok.")
  return { od: o.od as string, do: o.do as string }
}

/** Trwające i przyszłe okresy zawodnika, od najbliższego. */
export async function pobierzOkresy(idGracza: string): Promise<Okres[]> {
  const w = await sql<Okres[]>`
    select id, to_char(date_from, 'YYYY-MM-DD') as od, to_char(date_to, 'YYYY-MM-DD') as "do"
    from player_absence_periods
    where player_id = ${idGracza} and date_to >= (now() at time zone 'Europe/Warsaw')::date
    order by date_from, date_to`
  return [...w]
}

/** Zapisuje okres. Zwraca id nowego wiersza albo null, gdy dokładnie taki okres już był (nie ma czego cofać). */
export async function zapiszOkres(idGracza: string, o: Omit<Okres, "id">): Promise<string | null> {
  const [stan] = await sql<{ miniony: boolean; ile: number }[]>`
    select ${o.do}::date < (now() at time zone 'Europe/Warsaw')::date as miniony,
      (select count(*)::int from player_absence_periods
        where player_id = ${idGracza} and date_to >= (now() at time zone 'Europe/Warsaw')::date) as ile`
  if (stan?.miniony) throw new BladZapisu(400, "Ten okres już minął.")
  if ((stan?.ile ?? 0) >= MAKS_OKRESOW) throw new BladZapisu(409, "Masz już dużo zgłoszonych okresów. Najpierw cofnij któryś na pulpicie.")
  const [n] = await sql<{ id: string }[]>`
    insert into player_absence_periods (player_id, date_from, date_to) values (${idGracza}, ${o.od}, ${o.do})
    on conflict (player_id, date_from, date_to) do nothing
    returning id`
  return n?.id ?? null
}

/** Nadchodzące mecze w okresie, bez podanych i bez już zgłoszonych — te, których zawodnik nie widział, bo doszły przy otwartym oknie. */
export async function meczeWOkresie(idGracza: string, o: Omit<Okres, "id">, znane: string[]): Promise<string[]> {
  const w = await sql<{ id: string }[]>`
    select m.id::text from matches m left join matches_status s on s.id = m.status_id
    where m.date between ${o.od}::date and ${o.do}::date and m.id <> all(${znane}::uuid[])
      and not coalesce(m.is_settled, false) and not coalesce(s.name ilike '%odwo%', false)
      and (m.date + coalesce(m.time_start, time '00:00')) > (now() at time zone 'Europe/Warsaw')
      and not exists (select 1 from match_absences a where a.match_id = m.id and a.player_id = ${idGracza})
    order by m.date`
  return w.map((x) => x.id)
}

/**
 * Cofa okres. `zMeczami` = zdejmuje też nieobecność z nierozpoczętych meczów w tym okresie, oprócz tych,
 * które obejmuje inny okres tej osoby. Nie zapisuje z powrotem na mecze — miejsca mogły już zająć inne osoby.
 */
export async function usunOkres(id: string, idGracza: string, zMeczami: boolean) {
  await sql.begin(async (tx) => {
    const [o] = await tx<{ od: string; do: string }[]>`
      delete from player_absence_periods where id = ${id} and player_id = ${idGracza}
      returning to_char(date_from, 'YYYY-MM-DD') as od, to_char(date_to, 'YYYY-MM-DD') as "do"`
    if (!o || !zMeczami) return
    await tx`
      delete from match_absences a using matches m
      where a.match_id = m.id and a.player_id = ${idGracza}
        and m.date between ${o.od}::date and ${o.do}::date
        and (m.date + coalesce(m.time_start, time '00:00')) > (now() at time zone 'Europe/Warsaw')
        and not exists (select 1 from player_absence_periods i
          where i.player_id = ${idGracza} and m.date between i.date_from and i.date_to)`
  })
}

/**
 * Nowy mecz: wpisuje nieobecność każdej aktywnej osobie, której okres obejmuje ten dzień (także spoza składu —
 * admin ma widzieć, kogo nie dopisywać). Zwraca ich id, żeby kreator pominął je w składzie.
 */
export async function oznaczNieobecnychNaMeczu(tx: Tx, idMeczu: string, data: string): Promise<string[]> {
  const w = await tx<{ player_id: string }[]>`
    insert into match_absences (match_id, player_id)
    select distinct ${idMeczu}::uuid, o.player_id
    from player_absence_periods o join players p on p.id = o.player_id and p.player_status_id = 1
    where ${data}::date between o.date_from and o.date_to
    on conflict (match_id, player_id) do nothing
    returning player_id`
  return w.map((x) => x.player_id)
}
