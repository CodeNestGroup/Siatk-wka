/**
 * Głosowanie na MVP meczu — logika serwerowa nowej wersji appki
 *
 * Co to jest: odczyt wyników i oddanie (albo zmiana) głosu w `match_mvp_votes`.
 * Eksportuje: typ StanMvp, pobierzStanMvp(idMeczu, idGracza), oddajGlosMvp(idMeczu, idGracza, naKogo),
 *   meczeZMoimGlosem(idGracza).
 * Używany przez: app/api/mecze/[id]/mvp/route.ts, app/pulpit/page.tsx (przypomnienie „Wymaga Twojej uwagi”).
 * Uwagi (reguły takie jak w starej appce, starej appki (usunięty components/dashboard/match-detail.tsx) — obie wersje
 * działają na tej samej bazie, więc muszą liczyć tak samo):
 * - Głosowanie rusza po godzinie KOŃCA meczu (time_end, domyślnie 21:00, czas Europe/Warsaw),
 *   niezależnie od rozliczenia (is_settled bywa klikane dzień później). Nie ma terminu końca.
 * - Głosują i są kandydatami tylko osoby ze składu głównego (pierwsze `capacity` zapisów wg
 *   created_at) — rezerwowy, który nie wszedł na boisko, nie ocenia meczu. Na siebie nie można.
 * - Jeden głos na osobę na mecz, można go zmienić: upsert po unikalnym (match_id, voter_id)
 *   z supabase/match-mvp-votes-migration.sql.
 * - Odwołany mecz: brak głosowania.
 */
import { sql } from "@/lib/db"
import { BladZapisu } from "@/lib/mecze"

export type StanMvp = {
  stan: "brak" | "przed" | "otwarte" // brak = mecz odwołany
  koniec: string | null // GG:MM — kiedy ruszy głosowanie (dla stanu „przed”)
  wyniki: { id: string; nazwa: string; glosy: number }[] // malejąco, tylko osoby z głosami
  glosow: number
  mojGlos: string | null
  moge: boolean // czy zalogowany może głosować (był w składzie głównym)
  kandydaci: { id: string; nazwa: string }[] // skład główny bez zalogowanego
}

type Mecz = { id: string; odwolany: boolean; zakonczony: boolean; koniec: string; pojemnosc: number }

async function wczytajMecz(idMeczu: string): Promise<Mecz> {
  const [m] = await sql<Mecz[]>`
    select m.id,
      coalesce(s.name ilike '%odwo%', false) as odwolany,
      (m.date + coalesce(m.time_end, time '21:00')) <= (now() at time zone 'Europe/Warsaw') as zakonczony,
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
  const pusty = { wyniki: [], glosow: 0, mojGlos: null, moge: false, kandydaci: [] }
  if (m.odwolany) return { stan: "brak", koniec: null, ...pusty }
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

  const moge = sklad.some((z) => z.id === idGracza)
  return {
    stan: "otwarte",
    koniec: m.koniec,
    wyniki,
    glosow: glosy.length,
    mojGlos: glosy.find((g) => g.voter_id === idGracza)?.voted_for_id ?? null,
    moge,
    kandydaci: moge ? sklad.filter((z) => z.id !== idGracza) : [],
  }
}

/** Id meczów, w których zalogowany już oddał głos — pulpit nie przypomina o nich drugi raz. */
export async function meczeZMoimGlosem(idGracza: string): Promise<string[]> {
  const wiersze = await sql<{ match_id: string }[]>`select match_id from match_mvp_votes where voter_id = ${idGracza}`
  return wiersze.map((w) => w.match_id)
}

/** Oddaje albo zmienia głos. Rzuca BladZapisu, gdy głos jest niedozwolony. */
export async function oddajGlosMvp(idMeczu: string, idGracza: string, naKogo: string) {
  const m = await wczytajMecz(idMeczu)
  if (m.odwolany) throw new BladZapisu(409, "Mecz jest odwołany — nie ma głosowania.")
  if (!m.zakonczony) throw new BladZapisu(409, `Głosowanie ruszy po zakończeniu meczu (${m.koniec}).`)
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
