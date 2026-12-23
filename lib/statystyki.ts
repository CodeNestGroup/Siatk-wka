/**
 * Statystyki — logika serwerowa nowej wersji appki (zakładka „Statystyki”)
 *
 * Co to jest: dane do kart zawodników, rankingu frekwencji, „Moich statystyk” i listy sezonów — dla wszystkich
 * sezonów naraz (danych jest mało), żeby przełączanie sezonu na ekranie nie pytało serwera.
 * Eksportuje: typy SezonStat/WierszRankingu/MeczSezonu/Statystyki, pobierzStatystyki(idGracza).
 * Używany przez: app/statystyki/page.tsx.
 * Uwagi (reguły jak w lib/zawodnicy.ts, żeby obie zakładki pokazywały te same liczby):
 * - Rozegrany mecz = nieodwołany, po godzinie końca (time_end, domyślnie 21:00, Europe/Warsaw).
 * - Obecność = miejsce w składzie głównym (pierwsze `capacity` zapisów wg created_at).
 * - MVP = liczba meczów z największą liczbą głosów (remis: tytuł dla każdego), po zamknięciu głosowania (lib/mvp.ts).
 * - Ranking: kto zagrał w sezonie choć raz; w bieżącym sezonie także aktywni bez meczów (z zerem).
 * - „Składki” sezonu = suma składek opłaconych miejsc w składzie (gotówka lub z depozytu).
 * - Mecze bez season_id nie wchodzą do żadnego sezonu.
 * - Zapytania po kolei, nie Promise.all: równoległe zapytania postgres.js przez pooler Supabase
 *   (tryb transakcyjny) potrafiły zawiesić połączenia i cały serwer.
 */
import { sql } from "@/lib/db"
import { czyMvpWlaczone } from "@/lib/ustawienia-grupy"
import { meczeZMvp, tytulyMvp } from "@/lib/mvp"
import { podsumujObecnosc, type WynikiKarty } from "@/lib/odznaki"

type Wiersz = { id: string; nazwa: string; pozycja: number | null; mecze: number; mvp: number; oplacone: number }
export type WierszRankingu = Wiersz & WynikiKarty
export type MeczSezonu = { data: string; stan: "in" | "out" | "cx" | "fut" }
export type SezonStat = {
  id: string
  nazwa: string // np. „2026”, bez słowa „Sezon”
  od: string
  zamkniety: string | null
  biezacy: boolean
  rozegrane: number
  ranking: WierszRankingu[] // posortowany: mecze ↓, MVP ↓, nazwa
  mecze: MeczSezonu[] // moje: każdy mecz sezonu w kolejności dat
  skladki: number
}
export type Statystyki = { sezony: SezonStat[]; ja: string; mvpWlaczone: boolean }

export async function pobierzStatystyki(idGracza: string): Promise<Statystyki> {
  const sezony = await sql<{ id: string; nazwa: string; od: string; zamkniety: string | null }[]>`
      select id::text, coalesce(nullif(trim(name), ''), to_char(started_at, 'YYYY')) as nazwa,
        to_char(started_at, 'YYYY-MM-DD') as od, to_char(closed_at at time zone 'Europe/Warsaw', 'YYYY-MM-DD') as zamkniety
      from seasons order by started_at desc`
  const mecze = await sql<{ id: string; sezon: string; data: string; odwolany: boolean; rozegrany: boolean; skladka: number }[]>`
      select m.id::text, m.season_id::text as sezon, to_char(m.date, 'YYYY-MM-DD') as data,
        coalesce(s.name ilike '%odwo%', false) as odwolany,
        (m.date + coalesce(m.time_end, time '21:00')) <= (now() at time zone 'Europe/Warsaw') as rozegrany,
        coalesce(m.price_per_player, 0)::float8 as skladka
      from matches m left join matches_status s on s.id = m.status_id
      where m.season_id is not null
      order by m.date, m.time_start nulls last, m.id`
  const gracze = await sql<{ id: string; nazwa: string; aktywny: boolean; pozycja: number | null }[]>`
      select id::text, coalesce(nullif(trim(full_name), ''), 'Zawodnik') as nazwa, player_status_id = 1 as aktywny,
        case when coalesce(is_core_roster, false) then core_order end as pozycja
      from players`
  const rozegrane = mecze.filter((m) => m.rozegrany && !m.odwolany)
  const ids = rozegrane.map((m) => m.id)
  const sklady = ids.length
    ? await sql<{ match_id: string; player_id: string; zaplacone: boolean }[]>`
          with jedyne as (
            select distinct on (match_id, player_id) * from match_registrations
            where match_id = any(${ids}::uuid[])
            order by match_id, player_id, created_at nulls last, id
          ), numerowane as (
            select j.*, row_number() over (partition by j.match_id order by j.created_at nulls last, j.id) as nr from jedyne j
          )
          select n.match_id::text, n.player_id::text, coalesce(n.is_paid, false) or coalesce(n.paid_from_credit, false) as zaplacone
          from numerowane n join matches m on m.id = n.match_id
          where n.nr <= coalesce(m.capacity, m.max_players, 12)`
    : []
  // Po wyłączeniu MVP liczby są zerami, żeby nie wpływały na kolejność, a ekran ich nie pokazuje.
  const mvpWlaczone = await czyMvpWlaczone()
  const glosy = ids.length && mvpWlaczone
    ? await sql<{ match_id: string; player_id: string; glosy: number }[]>`
          select match_id::text, voted_for_id::text as player_id, count(*)::int as glosy
          from match_mvp_votes where match_id = any(${ids}::uuid[]) and match_id in (${meczeZMvp()}) group by 1, 2`
    : []

  const tytuly = await tytulyMvp()

  const sklad = new Map<string, Map<string, boolean>>()
  for (const r of sklady) {
    if (!sklad.has(r.match_id)) sklad.set(r.match_id, new Map())
    sklad.get(r.match_id)!.set(r.player_id, r.zaplacone)
  }
  const max = new Map<string, number>()
  for (const g of glosy) max.set(g.match_id, Math.max(max.get(g.match_id) ?? 0, g.glosy))
  const mvpMeczu = new Map<string, Set<string>>()
  for (const g of glosy) {
    if (g.glosy !== max.get(g.match_id)) continue
    if (!mvpMeczu.has(g.match_id)) mvpMeczu.set(g.match_id, new Set())
    mvpMeczu.get(g.match_id)!.add(g.player_id)
  }
  const graczWgId = new Map(gracze.map((g) => [g.id, g]))

  const wynik: SezonStat[] = sezony.map((z) => {
    const biezacy = z.zamkniety == null
    const wSezonie = mecze.filter((m) => m.sezon === z.id)
    const grane = wSezonie.filter((m) => m.rozegrany && !m.odwolany)
    const wiersze = new Map<string, Wiersz>()
    const wiersz = (id: string) => {
      let w = wiersze.get(id)
      if (!w) {
        const g = graczWgId.get(id)
        w = { id, nazwa: g?.nazwa ?? "Zawodnik", pozycja: g?.pozycja ?? null, mecze: 0, mvp: 0, oplacone: 0 }
        wiersze.set(id, w)
      }
      return w
    }
    if (biezacy) for (const g of gracze) if (g.aktywny) wiersz(g.id)
    let skladki = 0
    for (const m of grane) {
      for (const [idG, zapl] of sklad.get(m.id) ?? []) {
        const w = wiersz(idG)
        w.mecze += 1
        // Bezpłatny mecz nie tworzy zaległości ani wpłaty do kasy.
        if (zapl || m.skladka <= 0) w.oplacone += 1
        if (zapl) skladki += m.skladka
      }
      for (const idG of mvpMeczu.get(m.id) ?? []) wiersz(idG).mvp += 1
    }
    const ranking = [...wiersze.values()]
      .map((w) => ({ ...w, mvpRazem: tytuly.get(w.id) ?? 0, ...podsumujObecnosc(grane.map((m) => !!sklad.get(m.id)?.has(w.id))) }))
      .sort((a, b) => b.mecze - a.mecze || b.mvp - a.mvp || a.nazwa.localeCompare(b.nazwa, "pl"))
    const moje: MeczSezonu[] = wSezonie.map((m) => ({
      data: m.data,
      stan: m.odwolany ? "cx" : !m.rozegrany ? "fut" : sklad.get(m.id)?.has(idGracza) ? "in" : "out",
    }))
    return {
      id: z.id, nazwa: z.nazwa.replace(/^sezon\s+/i, ""), od: z.od, zamkniety: z.zamkniety, biezacy,
      rozegrane: grane.length, ranking, mecze: moje, skladki,
    }
  })
  return { sezony: wynik, ja: idGracza, mvpWlaczone }
}
