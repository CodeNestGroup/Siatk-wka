/**
 * Głosowanie na MVP meczu — logika serwerowa nowej wersji appki
 *
 * Co to jest: odczyt wyników i oddanie (albo zmiana) głosu w `match_mvp_votes`.
 * Eksportuje: typy StanMvp i NagrodaMvp, pobierzStanMvp(idMeczu, idGracza), oddajGlosMvp(idMeczu, idGracza, naKogo),
 *   meczeBezProsbyOGlos(idGracza), meczeZMvp() (fragment SQL), tytulyMvp(), nowaNagrodaMvp(idGracza),
 *   odebranoNagrode(idMeczu, idGracza), zwyciezcyZamknietych(od, doKiedy).
 * Używany przez: app/api/mecze/[id]/mvp, app/pulpit/page.tsx, app/api/cron/mvp-vote-reminder oraz liczenie MVP
 *   w lib/statystyki.ts, lib/zawodnicy.ts, lib/admin-sezon.ts i lib/admin-zawodnicy.ts.
 * Uwagi:
 * - Administrator może wyłączyć MVP (lib/ustawienia-grupy.ts). Wtedy stan to „brak”, głosu nie da się oddać,
 *   a pulpit nie prosi o głos i nie gratuluje. Głosy zostają w bazie i wracają po włączeniu.
 * - Głosowanie rusza po godzinie KOŃCA meczu (time_end, domyślnie 21:00, czas Europe/Warsaw),
 *   niezależnie od rozliczenia (is_settled bywa klikane dzień później).
 * - Kończy się dobę po najbliższej 20:00 UTC od końca meczu (21:00 zimą, 22:00 latem), czyli zwykle następnego dnia
 *   wieczorem (decyzja Mateusza 23.12.2026). O 20:00 UTC działa cron, który ogłasza zwycięzcę: zmiana godziny
 *   w vercel.json wymaga zmiany PORA_CRONA_MVP.
 * - Tytuł dostaje osoba z największą liczbą głosów (przy remisie każda), ale dopiero po zamknięciu głosowania
 *   i gdy oddano co najmniej MIN_GLOSOW głosów, żeby jeden głos kolegi nie robił MVP.
 * - Głosują i są kandydatami tylko osoby ze składu głównego (pierwsze `capacity` zapisów wg
 *   created_at) — rezerwowy, który nie wszedł na boisko, nie ocenia meczu. Na siebie nie można.
 * - Jeden głos na osobę na mecz, można go zmienić: upsert po unikalnym (match_id, voter_id)
 *   z supabase/match-mvp-votes-migration.sql.
 * - Odwołany mecz: brak głosowania.
 */
import type { PendingQuery, Row } from "postgres"
import { sql } from "@/lib/db"
import { czyMvpWlaczone } from "@/lib/ustawienia-grupy"
import { BladZapisu } from "@/lib/mecze"

export type StanMvp = {
  stan: "brak" | "przed" | "otwarte" | "zamkniete" // brak = mecz odwołany albo MVP wyłączone
  zaMalo: boolean // zamknięte bez tytułu: mniej niż MIN_GLOSOW głosów
  do: string | null // „24.12, 21:00” — kiedy kończy się głosowanie
  koniec: string | null // GG:MM — kiedy ruszy głosowanie (dla stanu „przed”)
  wyniki: { id: string; nazwa: string; glosy: number }[] // malejąco, tylko osoby z głosami
  glosow: number
  mojGlos: string | null
  moge: boolean // czy zalogowany może głosować (był w składzie głównym)
  kandydaci: { id: string; nazwa: string }[] // skład główny bez zalogowanego
}

type Mecz = { id: string; odwolany: boolean; zakonczony: boolean; zamkniete: boolean; do: string; koniec: string; pojemnosc: number }

export const MIN_GLOSOW = 3
export const PORA_CRONA_MVP = "20 hours" // godzina crona mvp-vote-reminder w UTC

/** Koniec głosowania dla wiersza `m` z matches. Mikrosekunda: mecz kończący się równo o 20:00 UTC należy do tej samej doby. */
export const koniecGlosowania = () => sql`((date_trunc('day', ((m.date + coalesce(m.time_end, time '21:00')) at time zone 'Europe/Warsaw' at time zone 'UTC')
  - ${PORA_CRONA_MVP}::interval - interval '1 microsecond') + interval '2 days' + ${PORA_CRONA_MVP}::interval) at time zone 'UTC')`

/** Podzapytanie: id meczów, w których tytuł MVP jest już przyznany. */
export const meczeZMvp = () => sql`
  select m.id from matches m left join matches_status s on s.id = m.status_id
  where not coalesce(s.name ilike '%odwo%', false) and ${koniecGlosowania()} <= now()
    and (select count(*) from match_mvp_votes v where v.match_id = m.id) >= ${MIN_GLOSOW}`

/** Zwycięzcy z liczbą głosów; remis = kilka wierszy. */
const zwyciezcy = () => sql`
  select g.match_id, g.voted_for_id as player_id, g.glosy, g.wszystkich from (
    select match_id, voted_for_id, count(*)::int as glosy, sum(count(*)) over (partition by match_id)::int as wszystkich,
      rank() over (partition by match_id order by count(*) desc) as miejsce
    from match_mvp_votes where match_id in (${meczeZMvp()}) group by 1, 2
  ) g where g.miejsce = 1`

async function wczytajMecz(idMeczu: string): Promise<Mecz> {
  const [m] = await sql<Mecz[]>`
    select m.id,
      coalesce(s.name ilike '%odwo%', false) as odwolany,
      (m.date + coalesce(m.time_end, time '21:00')) <= (now() at time zone 'Europe/Warsaw') as zakonczony,
      ${koniecGlosowania()} <= now() as zamkniete,
      to_char(${koniecGlosowania()} at time zone 'Europe/Warsaw', 'FMDD.MM, HH24:MI') as do,
      to_char(coalesce(m.time_end, time '21:00'), 'HH24:MI') as koniec,
      coalesce(m.capacity, m.max_players, 12)::int as pojemnosc
    from matches m left join matches_status s on s.id = m.status_id
    where m.id = ${idMeczu}
  `
  if (!m) throw new BladZapisu(404, "Nie ma takiego meczu.")
  return m
}

/** Skład główny w kolejności zapisu (duplikaty tej samej osoby pomijane, jak w lib/mecze.ts). */
async function skladGlowny(idMeczu: string, pojemnosc: number) {
  const zapisy = await sql<{ id: string; nazwa: string | null }[]>`
    select r.player_id as id, p.full_name as nazwa
    from match_registrations r join players p on p.id = r.player_id
    where r.match_id = ${idMeczu}
    order by r.created_at nulls last, r.id
  `
  const wynik: { id: string; nazwa: string }[] = []
  for (const z of zapisy) if (!wynik.some((x) => x.id === z.id)) wynik.push({ id: z.id, nazwa: z.nazwa?.trim() || "Zawodnik" })
  return wynik.slice(0, pojemnosc)
}

export async function pobierzStanMvp(idMeczu: string, idGracza: string): Promise<StanMvp> {
  const m = await wczytajMecz(idMeczu)
  const pusty = { wyniki: [], glosow: 0, mojGlos: null, moge: false, kandydaci: [], zaMalo: false, do: null }
  if (m.odwolany || !(await czyMvpWlaczone())) return { stan: "brak", koniec: null, ...pusty }
  if (!m.zakonczony) return { stan: "przed", koniec: m.koniec, ...pusty }

  const sklad = await skladGlowny(idMeczu, m.pojemnosc)
  const glosy = await sql<{ voter_id: string; voted_for_id: string }[]>`
    select voter_id, voted_for_id from match_mvp_votes where match_id = ${idMeczu}
  `
  const liczba = new Map<string, number>()
  for (const g of glosy) liczba.set(g.voted_for_id, (liczba.get(g.voted_for_id) ?? 0) + 1)
  // Nazwy z aktualnego składu; ktoś, kto później się wypisał, nadal ma swoje głosy, więc dociągamy go osobno.
  const nazwy = new Map(sklad.map((z) => [z.id, z.nazwa]))
  const brakujace = [...liczba.keys()].filter((id) => !nazwy.has(id))
  if (brakujace.length) {
    const inni = await sql<{ id: string; nazwa: string | null }[]>`select id, full_name as nazwa from players where id = any(${brakujace}::uuid[])`
    for (const p of inni) nazwy.set(p.id, p.nazwa?.trim() || "Zawodnik")
  }
  const wyniki = [...liczba.entries()]
    .map(([id, n]) => ({ id, nazwa: nazwy.get(id) ?? "Zawodnik", glosy: n }))
    .sort((a, b) => b.glosy - a.glosy || a.nazwa.localeCompare(b.nazwa, "pl"))

  const moge = !m.zamkniete && sklad.some((z) => z.id === idGracza)
  return {
    stan: m.zamkniete ? "zamkniete" : "otwarte",
    zaMalo: m.zamkniete && glosy.length < MIN_GLOSOW,
    do: m.do,
    koniec: m.koniec,
    wyniki,
    glosow: glosy.length,
    mojGlos: glosy.find((g) => g.voter_id === idGracza)?.voted_for_id ?? null,
    moge,
    kandydaci: moge ? sklad.filter((z) => z.id !== idGracza) : [],
  }
}

/** Id meczów, o które pulpit nie prosi: zalogowany już oddał głos, głosowanie się skończyło albo MVP jest wyłączone. */
export async function meczeBezProsbyOGlos(idGracza: string): Promise<string[]> {
  const wiersze = await sql<{ id: string }[]>`
    select match_id::text as id from match_mvp_votes where voter_id = ${idGracza}
    union select m.id::text from matches m where m.date > (now() at time zone 'Europe/Warsaw')::date - 7 and (${!(await czyMvpWlaczone())} or ${koniecGlosowania()} <= now())`
  return wiersze.map((w) => w.id)
}

/** Liczba tytułów MVP każdego zawodnika ze wszystkich sezonów (poziomy odznaki). */
export async function tytulyMvp(): Promise<Map<string, number>> {
  const w = await sql<{ id: string; n: number }[]>`select player_id::text as id, count(*)::int as n from (${zwyciezcy()}) z group by 1`
  return new Map(w.map((x) => [x.id, x.n]))
}

const kluczNagrody = (idMeczu: string) => "mvp-" + idMeczu

export type NagrodaMvp = { idMeczu: string; data: string; glosy: number; wszystkich: number; razy: number; numer: number | null }

/** Najnowszy tytuł MVP, którego zawodnik jeszcze nie obejrzał. Starsze niż 2 tygodnie pomijamy, bo gratulacje byłyby spóźnione. */
export async function nowaNagrodaMvp(idGracza: string): Promise<NagrodaMvp | null> {
  if (!(await czyMvpWlaczone())) return null
  const [w] = await sql<NagrodaMvp[]>`
    with z as (${zwyciezcy()})
    select z.match_id::text as "idMeczu", to_char(m.date, 'YYYY-MM-DD') as data, z.glosy, z.wszystkich,
      (select count(*)::int from z z2 where z2.player_id = ${idGracza}) as razy,
      (select case when coalesce(is_core_roster, false) then core_order end from players where id = ${idGracza}) as numer
    from z join matches m on m.id = z.match_id
    where z.player_id = ${idGracza} and m.date > (now() at time zone 'Europe/Warsaw')::date - 14
      and not exists (select 1 from notification_reads r where r.player_id = ${idGracza} and r.item_key = 'mvp-' || z.match_id::text)
    order by m.date desc, m.time_end desc nulls last limit 1`
  return w ?? null
}

/** Zawodnik obejrzał ekran „Jesteś MVP!”. */
export async function odebranoNagrode(idMeczu: string, idGracza: string) {
  await sql`insert into notification_reads (player_id, item_key) select ${idGracza}, ${kluczNagrody(idMeczu)} where exists (select 1 from matches where id = ${idMeczu})
    on conflict (player_id, item_key) do nothing`
}

/** Zwycięzcy meczów, których głosowanie zamknęło się w podanej chwili crona (`doba` = fragment SQL z timestamptz). */
export async function zwyciezcyZamknietych(doba: PendingQuery<Row[]>) {
  return sql<{ id: string; razy: number }[]>`
    with z as (${zwyciezcy()})
    select z.player_id::text as id, (select count(*)::int from z z2 where z2.player_id = z.player_id) as razy
    from z join matches m on m.id = z.match_id where ${koniecGlosowania()} > ${doba} - interval '1 day' and ${koniecGlosowania()} <= ${doba}`
}

/** Oddaje albo zmienia głos. Rzuca BladZapisu, gdy głos jest niedozwolony. */
export async function oddajGlosMvp(idMeczu: string, idGracza: string, naKogo: string) {
  const m = await wczytajMecz(idMeczu)
  if (m.odwolany) throw new BladZapisu(409, "Mecz jest odwołany — nie ma głosowania.")
  if (!m.zakonczony) throw new BladZapisu(409, `Głosowanie ruszy po zakończeniu meczu (${m.koniec}).`)
  if (!(await czyMvpWlaczone())) throw new BladZapisu(409, "Głosowanie na MVP jest wyłączone.")
  if (m.zamkniete) throw new BladZapisu(409, `Głosowanie skończyło się ${m.do}.`)
  if (naKogo === idGracza) throw new BladZapisu(400, "Nie można głosować na siebie.")
  const sklad = await skladGlowny(idMeczu, m.pojemnosc)
  if (!sklad.some((z) => z.id === idGracza)) throw new BladZapisu(403, "Głosują tylko zawodnicy, którzy grali w tym meczu.")
  if (!sklad.some((z) => z.id === naKogo)) throw new BladZapisu(400, "Można głosować tylko na zawodnika ze składu meczu.")

  await sql`
    insert into match_mvp_votes (match_id, voter_id, voted_for_id)
    values (${idMeczu}, ${idGracza}, ${naKogo})
    on conflict (match_id, voter_id) do update set voted_for_id = excluded.voted_for_id, created_at = now()
  `
}
