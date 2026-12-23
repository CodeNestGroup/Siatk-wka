/**
 * Zawodnicy — logika serwerowa nowej wersji appki (zakładka „Zawodnicy”)
 *
 * Co to jest: lista aktywnych zawodników ze statystykami bieżącego sezonu (mecze, frekwencja,
 * tytuły MVP, rekord serii, obecność w ostatnich 10 meczach), liczona w SQL po stronie serwera.
 * Eksportuje: typy Zawodnik/ListaZawodnikow, pobierzZawodnikow(idGracza).
 * Używany przez: app/zawodnicy/page.tsx.
 * Uwagi:
 * - „Rozegrany mecz” = mecz aktywnego sezonu (seasons.closed_at IS NULL), nieodwołany, po godzinie
 *   końca (time_end, domyślnie 21:00, Europe/Warsaw). Brak aktywnego sezonu = wszystkie mecze.
 * - Zapytania po kolei, nie Promise.all: równoległe zapytania postgres.js przez pooler Supabase
 *   (tryb transakcyjny) potrafiły zawiesić połączenia i cały serwer.
 * - Obecność = miejsce w składzie głównym (pierwsze `capacity` zapisów wg created_at), tak samo
 *   jak w lib/mvp.ts i lib/finanse.ts — rezerwowy, który nie wszedł, nie ma meczu.
 * - MVP = liczba meczów, w których zawodnik dostał najwięcej głosów (remis: tytuł dla każdego
 *   z remisujących). To liczba „tytułów”, nie suma głosów jak w starym /stats.
 * - Rezerwy, kapitana i zdjęć z prototypu w bazie nie ma — ekran ich nie pokazuje.
 * - „Opłacone” (zapłacone z rozegranych) zwracamy tylko dla zalogowanego — cudze płatności
 *   nie są publiczne.
 */
import { sql } from "@/lib/db"
import { czyMvpWlaczone } from "@/lib/ustawienia-grupy"
import { meczeZMvp, tytulyMvp } from "@/lib/mvp"
import { podsumujObecnosc, type WynikiKarty } from "@/lib/odznaki"

export type Zawodnik = WynikiKarty & {
  id: string
  nazwa: string
  pozycja: number | null // core_order dla stałego składu, null = spoza składu
  mvpOstatniego: boolean
  oplacone: number | null // tylko dla zalogowanego
}

export type ListaZawodnikow = { sezon: string | null; rozegrane: number; zawodnicy: Zawodnik[]; ja: string; mvpWlaczone: boolean }

export async function pobierzZawodnikow(idGracza: string): Promise<ListaZawodnikow> {
  const gracze = await sql<{ id: string; nazwa: string; staly: boolean; pozycja: number | null }[]>`
      select id::text, coalesce(nullif(trim(full_name), ''), 'Zawodnik') as nazwa,
        coalesce(is_core_roster, false) as staly, core_order as pozycja
      from players
      where player_status_id = 1
      order by coalesce(is_core_roster, false) desc, core_order nulls last, full_name`
  const [sezon] = await sql<{ id: string; nazwa: string }[]>`
      select id::text, coalesce(nullif(trim(name), ''), to_char(started_at, 'YYYY')) as nazwa
      from seasons where closed_at is null order by started_at desc limit 1`
  const mecze = await sql<{ id: string }[]>`
      select m.id::text
      from matches m
      left join matches_status s on s.id = m.status_id
      where not coalesce(s.name ilike '%odwo%', false)
        and (m.date + coalesce(m.time_end, time '21:00')) <= (now() at time zone 'Europe/Warsaw')
        ${sezon ? sql`and m.season_id = ${sezon.id}` : sql``}
      order by m.date, m.time_start nulls last, m.id`
  const idMeczow = mecze.map((m) => m.id)
  const sklady = idMeczow.length
    ? await sql<{ match_id: string; player_id: string; zaplacone: boolean }[]>`
          with jedyne as (
            select distinct on (match_id, player_id) * from match_registrations
            where match_id = any(${idMeczow}::uuid[])
            order by match_id, player_id, created_at nulls last, id
          ), numerowane as (
            select j.*, row_number() over (partition by j.match_id order by j.created_at nulls last, j.id) as nr from jedyne j
          )
          select n.match_id::text, n.player_id::text, coalesce(n.is_paid, false) or coalesce(n.paid_from_credit, false) as zaplacone
          from numerowane n join matches m on m.id = n.match_id
          where n.nr <= coalesce(m.capacity, m.max_players, 12)`
    : []
  const mvpWlaczone = await czyMvpWlaczone()
  const glosy = idMeczow.length && mvpWlaczone
    ? await sql<{ match_id: string; player_id: string; glosy: number }[]>`
          select match_id::text, voted_for_id::text as player_id, count(*)::int as glosy
          from match_mvp_votes where match_id = any(${idMeczow}::uuid[]) and match_id in (${meczeZMvp()}) group by 1, 2`
    : []

  const tytuly = await tytulyMvp()

  const sklad = new Map<string, Map<string, boolean>>() // mecz → (gracz → zapłacone)
  for (const r of sklady) {
    if (!sklad.has(r.match_id)) sklad.set(r.match_id, new Map())
    sklad.get(r.match_id)!.set(r.player_id, r.zaplacone)
  }
  const zwyciezcy = new Map<string, Set<string>>() // mecz → MVP (remis = kilku)
  const najwiecej = new Map<string, number>()
  for (const g of glosy) najwiecej.set(g.match_id, Math.max(najwiecej.get(g.match_id) ?? 0, g.glosy))
  for (const g of glosy) {
    if (g.glosy !== najwiecej.get(g.match_id)) continue
    if (!zwyciezcy.has(g.match_id)) zwyciezcy.set(g.match_id, new Set())
    zwyciezcy.get(g.match_id)!.add(g.player_id)
  }
  // „Gwiazdka” — MVP ostatniego rozegranego meczu, w którym ktoś głosował.
  const ostatniZMvp = [...idMeczow].reverse().find((id) => zwyciezcy.has(id))

  const zawodnicy: Zawodnik[] = gracze.map((g) => {
    let liczba = 0, mvp = 0, oplacone = 0
    for (const id of idMeczow) {
      const s = sklad.get(id)
      if (!s?.has(g.id)) continue
      liczba += 1
      if (s.get(g.id)) oplacone += 1
      if (zwyciezcy.get(id)?.has(g.id)) mvp += 1
    }
    return {
      id: g.id, nazwa: g.nazwa, pozycja: g.staly ? g.pozycja : null, mecze: liczba, mvp, mvpRazem: tytuly.get(g.id) ?? 0,
      ...podsumujObecnosc(idMeczow.map((id) => !!sklad.get(id)?.has(g.id))),
      mvpOstatniego: !!ostatniZMvp && !!zwyciezcy.get(ostatniZMvp)?.has(g.id),
      oplacone: g.id === idGracza ? oplacone : null,
    }
  })
  return { sezon: sezon?.nazwa.replace(/^sezon\s+/i, "") ?? null, rozegrane: idMeczow.length, zawodnicy, ja: idGracza, mvpWlaczone }
}
