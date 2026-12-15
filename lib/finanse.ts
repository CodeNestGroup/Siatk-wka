/**
 * Finanse zawodnika — logika serwerowa nowej wersji appki
 *
 * Co to jest: „Moje płatności”: składki za rozegrane mecze zalogowanego zawodnika z ich statusem,
 * stan depozytu, sezony do filtra okresu, dane do płatności i zgłoszenie wpłaty („Oznacz jako wysłane”).
 * Eksportuje: typy Wplata/Finanse/SposobPlatnosci, pobierzFinanse(idGracza), zglosWplate(...),
 * cofnijZgloszenie(...), sposobyPlatnosci(), SPOSOBY.
 * Używany przez: app/finanse/page.tsx, app/api/finanse/route.ts, app/api/finanse/[id]/zgloszenie/route.ts.
 * Uwagi:
 * - Składka należy się tylko za mecz, który się zaczął, nie jest odwołany i w którym zawodnik był
 *   w SKŁADZIE GŁÓWNYM (pierwsze `capacity` zapisów wg created_at) — rezerwowy, który nie zagrał, nie płaci.
 * - Status: is_paid → opłacone; inaczej zgłoszona wpłata (payment_reported_at) → wysłane; inaczej → nieopłacone.
 *   Potwierdza administrator, ustawiając is_paid (tak jak w starej appce).
 * - Zgłoszenie i cofnięcie sprawdzają składkę pod blokadą meczu, żeby nie zmienić
 *   zgłoszenia po potwierdzeniu wpłaty przez admina.
 * - Kolumny zgłoszenia dochodzą migracją supabase/zgloszenie-wplaty-migration.sql. Dopóki nie jest
 *   uruchomiona, wszystko działa, tylko bez stanu „wysłane” (sprawdzamy obecność kolumny).
 * - Dane do płatności (BLIK, konto, gotówka) są w zmiennych środowiskowych serwera, nie w repo:
 *   PLATNOSC_BLIK_TELEFON, PLATNOSC_KONTO (+ opcjonalnie PLATNOSC_KONTO_ODBIORCA), PLATNOSC_GOTOWKA_ODBIERA.
 */
import type { ISql } from "postgres"
import { sql } from "@/lib/db"
import { BladZapisu, zablokujMecz } from "@/lib/mecze"
import { czyJestZgloszenie } from "@/lib/zgloszenia"

export const SPOSOBY = ["blik", "przelew", "gotowka"] as const
export type KodSposobu = (typeof SPOSOBY)[number]

export type Wplata = {
  idMeczu: string
  data: string // RRRR-MM-DD
  tytul: string | null
  kwota: number
  status: "oplacone" | "wyslane" | "nieoplacone"
  zDepozytu: boolean
  sposob: KodSposobu | null
  zgloszono: string | null // RRRR-MM-DD (dzień zgłoszenia wpłaty)
  sezon: string | null
}

export type SposobPlatnosci = { id: KodSposobu; l: string; s: string; lab: string; val: string; kopiuj: boolean }

export type Finanse = {
  wplaty: Wplata[] // od najnowszej
  depozyt: number
  sezony: { id: string; nazwa: string; od: string; do: string | null; aktywny: boolean }[]
  zgloszenia: boolean // czy baza ma kolumny zgłoszenia wpłaty
  sposoby: SposobPlatnosci[]
}

/** Sposoby płatności z danymi ze zmiennych środowiskowych; brak wartości = sposób niepokazywany. */
export function sposobyPlatnosci(): SposobPlatnosci[] {
  const e = (k: string) => process.env[k]?.trim() || ""
  const konto = e("PLATNOSC_KONTO")
  const odbiorca = e("PLATNOSC_KONTO_ODBIORCA")
  const lista: (SposobPlatnosci | null)[] = [
    e("PLATNOSC_BLIK_TELEFON") ? { id: "blik", l: "BLIK na telefon", s: "Natychmiast, bez opłat", lab: "Numer telefonu", val: e("PLATNOSC_BLIK_TELEFON"), kopiuj: true } : null,
    konto ? { id: "przelew", l: "Przelew na konto", s: odbiorca ? `Odbiorca: ${odbiorca}` : "Do 1 dnia roboczego", lab: "Numer konta", val: konto, kopiuj: true } : null,
    e("PLATNOSC_GOTOWKA_ODBIERA") ? { id: "gotowka", l: "Gotówka", s: "U administratora przed meczem", lab: "Odbiera", val: e("PLATNOSC_GOTOWKA_ODBIERA"), kopiuj: false } : null,
  ]
  return lista.filter((x): x is SposobPlatnosci => !!x)
}

type Wiersz = {
  match_id: string; data: string; tytul: string | null; kwota: number; is_paid: boolean; z_depozytu: boolean
  sposob: string | null; zgloszono: string | null; sezon: string | null
}

function wierszeWplat(db: ISql, idGracza: string, zgloszenia: boolean, idMeczu?: string) {
  // Skład główny liczony w SQL: duplikaty tej samej osoby pomijane (jak w lib/mecze.ts), potem
  // numer w kolejności zapisu; składka należy się, gdy numer ≤ pojemność.
  const kolZgloszenia = zgloszenia
    ? db`r.payment_method as sposob, to_char((r.payment_reported_at at time zone 'Europe/Warsaw')::date, 'YYYY-MM-DD') as zgloszono`
    : db`null::text as sposob, null::text as zgloszono`
  return db<Wiersz[]>`
    with jedyne as (
      select distinct on (match_id, player_id) *
      from match_registrations
      ${idMeczu ? db`where match_id = ${idMeczu}` : db``}
      order by match_id, player_id, created_at nulls last, id
    ),
    numerowane as (
      select j.*, row_number() over (partition by j.match_id order by j.created_at nulls last, j.id) as nr
      from jedyne j
    )
    select r.match_id, to_char(m.date, 'YYYY-MM-DD') as data, m.title as tytul,
      coalesce(m.price_per_player, 0)::float8 as kwota,
      coalesce(r.is_paid, false) as is_paid, coalesce(r.paid_from_credit, false) as z_depozytu,
      ${kolZgloszenia}, m.season_id::text as sezon
    from numerowane r
    join matches m on m.id = r.match_id
    left join matches_status s on s.id = m.status_id
    where r.player_id = ${idGracza}
      and r.nr <= coalesce(m.capacity, m.max_players, 12)
      and not coalesce(s.name ilike '%odwo%', false)
      and coalesce(m.price_per_player, 0) > 0
      and (m.date + coalesce(m.time_start, time '00:00')) <= (now() at time zone 'Europe/Warsaw')
    order by m.date desc, m.time_start desc nulls last
  `
}

export async function pobierzFinanse(idGracza: string): Promise<Finanse> {
  const zgloszenia = await czyJestZgloszenie()
  const wiersze = await wierszeWplat(sql, idGracza, zgloszenia)
  const [saldo] = await sql<{ balance: number }[]>`select coalesce(balance, 0)::float8 as balance from player_balances where id = ${idGracza}`
  const sezony = await sql<{ id: string; nazwa: string; od: string; do: string | null; aktywny: boolean }[]>`
    select id::text, name as nazwa, to_char(started_at, 'YYYY-MM-DD') as od,
      to_char((closed_at at time zone 'Europe/Warsaw')::date, 'YYYY-MM-DD') as "do", closed_at is null as aktywny
    from seasons order by started_at desc
  `
  return {
    wplaty: wiersze.map((w) => ({
      idMeczu: w.match_id,
      data: w.data,
      tytul: w.tytul?.trim() && w.tytul.trim() !== w.data ? w.tytul.trim() : null,
      kwota: w.kwota,
      status: w.is_paid ? "oplacone" : w.zgloszono ? "wyslane" : "nieoplacone",
      zDepozytu: w.z_depozytu,
      sposob: (SPOSOBY as readonly string[]).includes(w.sposob ?? "") ? (w.sposob as KodSposobu) : null,
      zgloszono: w.zgloszono,
      sezon: w.sezon,
    })),
    depozyt: saldo?.balance ?? 0,
    sezony,
    zgloszenia,
    sposoby: sposobyPlatnosci(),
  }
}

async function zmienZgloszenie(idMeczu: string, idGracza: string, sposob: KodSposobu | null) {
  if (!(await czyJestZgloszenie())) throw new BladZapisu(409, "Zgłaszanie wpłat nie jest jeszcze włączone. Wpłatę potwierdzi administrator.")
  await sql.begin(async (tx) => {
    await zablokujMecz(tx, idMeczu)
    const [w] = await wierszeWplat(tx, idGracza, true, idMeczu)
    if (!w) throw new BladZapisu(404, "Za ten mecz nie ma składki do zapłaty.")
    if (w.is_paid) throw new BladZapisu(409, sposob ? "Ta składka jest już opłacona." : "Administrator już potwierdził tę wpłatę.")
    await tx`
      update match_registrations set payment_reported_at = ${sposob ? tx`now()` : tx`null`}, payment_method = ${sposob}
      where match_id = ${idMeczu} and player_id = ${idGracza} and not coalesce(is_paid, false)`
  })
}

export async function zglosWplate(idMeczu: string, idGracza: string, sposob: KodSposobu) {
  await zmienZgloszenie(idMeczu, idGracza, sposob)
}

export async function cofnijZgloszenie(idMeczu: string, idGracza: string) {
  await zmienZgloszenie(idMeczu, idGracza, null)
}
