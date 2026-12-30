/**
 * Sezon w panelu admina — logika serwerowa nowej wersji appki (/admin/sezon)
 *
 * Co to jest: zapytania SQL do ekranu Sezon admina: aktywny sezon (mecz po meczu, frekwencja,
 * MVP, wpływy ze składek), archiwum zakończonych sezonów oraz zmiana nazwy i zakończenie sezonu.
 * Eksportuje: typy StatusMeczuSezonu/MeczSezonuAdmina/DaneSezonuAdmina, pobierzDaneSezonuAdmina(),
 * zmienNazweSezonu(nazwa), zakonczSezon(nazwa, od).
 * Używany przez: app/admin/sezon/page.tsx, app/api/admin/sezon/**.
 * Uwagi:
 * - Wywołujący musi wcześniej sprawdzić, że zalogowany jest adminem (guard w page.tsx / wspolne.ts).
 * - Aktywny sezon = seasons.closed_at IS NULL. Status meczu jak na ekranie Mecze admina:
 *   odwołany → cancel, rozpoczęty i rozliczony → done, rozpoczęty bez rozliczenia → due, reszta → up.
 *   Rozegrane = done + due.
 * - Frekwencja = obecność w składzie (pierwsze `capacity` zapisów wg created_at, bez duplikatów).
 *   W rankingu aktywnego sezonu są wszyscy aktywni (też z 0 meczów) i każdy, kto zagrał (decyzja Mateusza).
 * - MVP meczu = osoby z największą liczbą głosów (remis → każda dostaje wyróżnienie), jak w Statystykach.
 * - Wpływy ze składek = operacje kasy (transactions) z kategorią „mecz” od początku sezonu
 *   do dnia przed początkiem następnego (decyzja Mateusza: liczymy z kasy, nie z zapisów).
 * - Zakończenie sezonu: zamyka aktywny, zakłada nowy od podanej daty i przenosi do niego mecze
 *   aktywnego sezonu od tej daty; potem push do wszystkich (decyzja Mateusza).
 * - Bez select * z players — kolumna password nie może opuścić bazy. Zapytania po kolei (bez Promise.all).
 */
import { after } from "next/server"
import { sql } from "@/lib/db"
import { czyMvpWlaczone } from "@/lib/ustawienia-grupy"
import { meczeZMvp } from "@/lib/mvp"
import { BladZapisu, czyData, zaRok } from "@/lib/mecze"
import { zablokujSezon } from "@/lib/sezon-blokada"
import { sendPushToAll } from "@/lib/push-server"

export type StatusMeczuSezonu = "up" | "due" | "done" | "cancel"
export type MeczSezonuAdmina = { id: string; data: string; status: StatusMeczuSezonu; osob: number }
export type OsobaRankingu = { id: string; nazwa: string; n: number }
export type SezonArchiwalny = {
  id: string; nazwa: string; od: string; do: string
  rozegrane: number; odwolane: number; lider: OsobaRankingu | null; mvp: OsobaRankingu | null; skladki: number
}
export type DaneSezonuAdmina = {
  dzis: string
  mvpWlaczone: boolean
  aktywny: {
    id: string; nazwa: string; od: string; skladki: number
    mecze: MeczSezonuAdmina[] // po dacie
    ranking: OsobaRankingu[] // n = rozegrane mecze, od najwyższej frekwencji
    mvp: OsobaRankingu[] // n = wyróżnienia, maks. 3
  } | null
  poprzednie: SezonArchiwalny[] // od najnowszego
}

const sortuj = (a: OsobaRankingu, b: OsobaRankingu) => b.n - a.n || a.nazwa.localeCompare(b.nazwa, "pl")

export async function pobierzDaneSezonuAdmina(): Promise<DaneSezonuAdmina> {
  const [{ dzis }] = await sql<{ dzis: string }[]>`select to_char((now() at time zone 'Europe/Warsaw')::date, 'YYYY-MM-DD') as dzis`
  const sezony = await sql<{ id: string; nazwa: string; od: string; zamkniety: string | null; nastepny: string | null; skladki: number }[]>`
    with s as (
      select id, coalesce(nullif(trim(name), ''), 'Sezon ' || to_char(started_at, 'YYYY')) as nazwa, started_at, closed_at,
        lead(started_at) over (order by started_at, created_at) as nastepny
      from seasons
    )
    select s.id::text, s.nazwa, to_char(s.started_at, 'YYYY-MM-DD') as od,
      to_char((s.closed_at at time zone 'Europe/Warsaw')::date, 'YYYY-MM-DD') as zamkniety,
      to_char(s.nastepny, 'YYYY-MM-DD') as nastepny,
      coalesce((select sum(case when t.type = 'expense' then -1 else 1 end * coalesce(t.amount, 0)) from transactions t
        where t.category = 'mecz' and t.date >= s.started_at and (s.nastepny is null or t.date < s.nastepny)), 0)::float8 as skladki
    from s order by s.started_at desc, s.id`
  const mecze = await sql<{ id: string; sezon: string; data: string; odwolany: boolean; rozliczony: boolean; rozpoczety: boolean }[]>`
    select m.id::text, m.season_id::text as sezon, to_char(m.date, 'YYYY-MM-DD') as data,
      coalesce(s.name ilike '%odwo%', false) as odwolany, coalesce(m.is_settled, false) as rozliczony,
      (m.date + coalesce(m.time_start, time '00:00')) <= (now() at time zone 'Europe/Warsaw') as rozpoczety
    from matches m left join matches_status s on s.id = m.status_id
    where m.season_id is not null
    order by m.date, m.time_start nulls last, m.id`
  const status = (m: (typeof mecze)[number]): StatusMeczuSezonu =>
    m.odwolany ? "cancel" : m.rozpoczety ? (m.rozliczony ? "done" : "due") : "up"
  const grane = mecze.filter((m) => !m.odwolany && m.rozpoczety).map((m) => m.id)
  const sklady = grane.length
    ? await sql<{ match_id: string; player_id: string }[]>`
        with jedyne as (
          select distinct on (match_id, player_id) * from match_registrations
          where match_id = any(${grane}::uuid[])
          order by match_id, player_id, created_at nulls last, id
        ), numerowane as (
          select j.*, row_number() over (partition by j.match_id order by j.created_at nulls last, j.id) as nr from jedyne j
        )
        select n.match_id::text, n.player_id::text from numerowane n join matches m on m.id = n.match_id
        where n.nr <= coalesce(m.capacity, m.max_players, 12)`
    : []
  const mvpWlaczone = await czyMvpWlaczone()
  const glosy = grane.length && mvpWlaczone
    ? await sql<{ match_id: string; player_id: string; glosy: number }[]>`
        select match_id::text, voted_for_id::text as player_id, count(*)::int as glosy
        from match_mvp_votes where match_id = any(${grane}::uuid[]) and match_id in (${meczeZMvp()}) group by 1, 2`
    : []
  const gracze = await sql<{ id: string; nazwa: string; aktywny: boolean }[]>`
    select id::text, coalesce(nullif(trim(full_name), ''), 'Zawodnik') as nazwa, player_status_id = 1 as aktywny from players`

  const sklad = new Map<string, string[]>()
  for (const r of sklady) sklad.set(r.match_id, [...(sklad.get(r.match_id) ?? []), r.player_id])
  const max = new Map<string, number>()
  for (const g of glosy) max.set(g.match_id, Math.max(max.get(g.match_id) ?? 0, g.glosy))
  const mvpMeczu = new Map<string, string[]>()
  for (const g of glosy) if (g.glosy === max.get(g.match_id)) mvpMeczu.set(g.match_id, [...(mvpMeczu.get(g.match_id) ?? []), g.player_id])
  const nazwa = new Map(gracze.map((g) => [g.id, g.nazwa]))

  const policz = (idSezonu: string, zAktywnymi: boolean) => {
    const wSezonie = mecze.filter((m) => m.sezon === idSezonu)
    const ob = new Map<string, number>(), mv = new Map<string, number>()
    if (zAktywnymi) for (const g of gracze) if (g.aktywny) ob.set(g.id, 0)
    for (const m of wSezonie) {
      for (const p of sklad.get(m.id) ?? []) ob.set(p, (ob.get(p) ?? 0) + 1)
      for (const p of mvpMeczu.get(m.id) ?? []) mv.set(p, (mv.get(p) ?? 0) + 1)
    }
    const lista = (mp: Map<string, number>) => [...mp].map(([id, n]) => ({ id, nazwa: nazwa.get(id) ?? "Zawodnik", n })).sort(sortuj)
    return { wSezonie, ranking: lista(ob), mvp: lista(mv).filter((x) => x.n > 0) }
  }

  const akt = sezony.find((s) => s.zamkniety == null)
  let aktywny: DaneSezonuAdmina["aktywny"] = null
  if (akt) {
    const p = policz(akt.id, true)
    aktywny = {
      id: akt.id, nazwa: akt.nazwa, od: akt.od, skladki: akt.skladki,
      mecze: p.wSezonie.map((m) => {
        const st = status(m)
        return { id: m.id, data: m.data, status: st, osob: st === "done" || st === "due" ? (sklad.get(m.id)?.length ?? 0) : 0 }
      }),
      ranking: p.ranking, mvp: p.mvp.slice(0, 3),
    }
  }
  const poprzednie = sezony.filter((s) => s.zamkniety != null).map((s): SezonArchiwalny => {
    const p = policz(s.id, false)
    const koniec = s.nastepny && s.nastepny > s.od
      ? new Date(Date.parse(s.nastepny + "T12:00:00Z") - 864e5).toISOString().slice(0, 10)
      : s.zamkniety!
    return {
      id: s.id, nazwa: s.nazwa, od: s.od, do: koniec < s.od ? s.od : koniec,
      rozegrane: p.wSezonie.filter((m) => !m.odwolany && m.rozpoczety).length,
      odwolane: p.wSezonie.filter((m) => m.odwolany).length,
      lider: p.ranking[0] ?? null, mvp: p.mvp[0] ?? null, skladki: s.skladki,
    }
  })
  return { dzis, mvpWlaczone, aktywny, poprzednie }
}

// ───────── Zapis ─────────

function sprawdzNazwe(v: unknown) {
  const n = String(v ?? "").trim().replace(/\s+/g, " ")
  if (!n) throw new BladZapisu(400, "Podaj nazwę sezonu.")
  if (n.length > 60) throw new BladZapisu(400, "Nazwa sezonu może mieć najwyżej 60 znaków.")
  return n
}

export async function zmienNazweSezonu(v: unknown) {
  const n = sprawdzNazwe(v)
  const r = await sql`update seasons set name = ${n} where closed_at is null returning id`
  if (!r.length) throw new BladZapisu(404, "Nie ma aktywnego sezonu.")
  return { nazwa: n }
}

export async function zakonczSezon(vNazwa: unknown, vOd: unknown) {
  const n = sprawdzNazwe(vNazwa)
  const od = String(vOd ?? "")
  if (!czyData(od)) throw new BladZapisu(400, "Podaj datę początku nowego sezonu.")
  if (od > zaRok()) throw new BladZapisu(400, "Nowy sezon może zacząć się najwyżej za rok. Sprawdź datę.")
  const przeniesione = await sql.begin(async (tx) => {
    await zablokujSezon(tx)
    const [stary] = await tx<{ id: string; od: string; nazwa: string }[]>`
      select id::text, to_char(started_at, 'YYYY-MM-DD') as od, coalesce(name, '') as nazwa
      from seasons where closed_at is null order by started_at desc limit 1 for update`
    if (stary && od <= stary.od) throw new BladZapisu(400, "Nowy sezon musi zaczynać się po początku obecnego (" + stary.od.split("-").reverse().join(".") + ").")
    if (stary && n.toLowerCase() === stary.nazwa.trim().toLowerCase()) throw new BladZapisu(400, "Nowy sezon musi mieć inną nazwę niż obecny.")
    // Najpierw zamykamy stary — gdyby w bazie był unikalny indeks „jeden aktywny sezon”, wstawienie
    // nowego przed zamknięciem by go naruszyło.
    if (stary) await tx`update seasons set closed_at = now() where id = ${stary.id}`
    const [nowy] = await tx<{ id: string }[]>`insert into seasons (name, started_at) values (${n}, ${od}) returning id::text`
    if (!stary) return 0
    const r = await tx`update matches set season_id = ${nowy.id} where season_id = ${stary.id} and date >= ${od} returning id`
    return r.length
  })
  // after(): niedoczekany promise mógł zginąć, gdy Vercel zamrażał funkcję po odpowiedzi.
  after(() =>
    sendPushToAll({ title: "Nowy sezon: " + n, body: "Ranking frekwencji zaczyna się od zera. Do zobaczenia na boisku!", url: "/statystyki" })
      .catch((e) => console.error("[admin-sezon/push]", e instanceof Error ? e.message : e)),
  )
  return { nazwa: n, przeniesione }
}
