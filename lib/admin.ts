/**
 * Panel admina — logika serwerowa nowej wersji appki (pulpit admina)
 *
 * Co to jest: zapytania SQL do pulpitu admina: najbliższy mecz ze składem i widżety
 * (konta do akceptacji, najnowsze ogłoszenie, mecze do rozliczenia, zapisy, stan kasy, sezon).
 * Eksportuje: typ PulpitAdmina, pobierzPulpitAdmina(idAdmina), typ LicznikiAdmina, pobierzLicznikiAdmina().
 * Używany przez: app/admin/page.tsx (pulpit), liczniki — strony page.tsx w app/admin (pulpit, Mecze, Zawodnicy).
 * Uwagi:
 * - Wywołujący musi wcześniej sprawdzić, że zalogowany jest adminem (guard w page.tsx).
 * - Mecze bierzemy z pobierzMeczePulpitu, żeby skład/rezerwa liczyły się tak samo jak u zawodnika.
 * - „Do rozliczenia” = mecz już się zaczął, nie jest odwołany i nie ma matches.is_settled.
 * - Stan kasy = suma tabeli transactions (income − expense), jak w starym /finances.
 * - Bez select * z players — kolumna password nie może opuścić bazy.
 */
import { sql } from "@/lib/db"
import { pobierzMeczePulpitu, type MeczPulpitu } from "@/lib/mecze"
import { zakresMeczow } from "@/lib/admin-mecze"
import { czyJestZgloszenie } from "@/lib/zgloszenia"

export type PulpitAdmina = {
  nadchodzace: MeczPulpitu[] // od najbliższego
  doRozliczenia: { id: string; data: string; zalegle: number }[] // od najstarszego; zalegle = nieopłaceni w składzie
  zalegleSkladki: number // nieopłacone i niezgłoszone miejsca w składzie już rozliczonych meczów (Finanse → Do załatwienia)
  zgloszoneWplaty: number // wpłaty oznaczone przez zawodników jako wysłane, czekają na potwierdzenie admina
  oczekujacy: { nazwa: string; od: string /* ISO */ }[]
  ogloszenie: { id: string; tytul: string; od: string; komentarze: number; ostatni: { autor: string; tresc: string; od: string } | null } | null
  kasa: { saldo: number; wplywy: number; wydatki: number; miesiac: number /* 0–11 */ }
  sezon: { nazwa: string; od: string | null; rozegrane: number } | null
}

// Zapytania po kolei, a nie Promise.all: równoległe zapytania przez pooler Supabase (6543) potrafiły
// zawiesić połączenia i cały serwer — tak samo było na ekranie Mecze (lib/admin-mecze.ts).
async function poKolei<T extends readonly (() => Promise<unknown>)[]>(
  zadania: [...T],
): Promise<{ [K in keyof T]: Awaited<ReturnType<T[K]>> }> {
  const wyniki: unknown[] = []
  for (const z of zadania) wyniki.push(await z())
  return wyniki as { [K in keyof T]: Awaited<ReturnType<T[K]>> }
}

export async function pobierzPulpitAdmina(idAdmina: string): Promise<PulpitAdmina> {
  const kolZgloszona = (await czyJestZgloszenie()) ? sql`r.payment_reported_at is not null` : sql`false`
  const [mecze, rozegrane, oczekujacy, [ogl], [kasa], [sezon]] = await poKolei([
    () => pobierzMeczePulpitu(idAdmina),
    // Kolejka „Do zrobienia”: ten sam zakres co lista Meczów i licznik przy zakładce (zakresMeczow) —
    // pobierzMeczePulpitu bierze tylko ostatni rok, więc gubił stare nierozliczone mecze.
    // Skład = pierwsze `capacity` zapisów wg created_at, jak w lib/admin-mecze.ts.
    () => sql<{ id: string; data: string; rozliczony: boolean; nie: number; zgl: number }[]>`
      with z as (select r.match_id, r.is_paid, ${kolZgloszona} as zgloszona, row_number() over (partition by r.match_id order by r.created_at nulls last, r.id) as poz from match_registrations r)
      select m.id::text, to_char(m.date, 'YYYY-MM-DD') as data, coalesce(m.is_settled, false) as rozliczony,
        (count(z.match_id) filter (where z.poz <= coalesce(m.capacity, m.max_players, 12) and not coalesce(z.is_paid, false)
          and coalesce(m.price_per_player, 0) > 0))::int as nie,
        (count(z.match_id) filter (where z.poz <= coalesce(m.capacity, m.max_players, 12) and not coalesce(z.is_paid, false)
          and z.zgloszona and coalesce(m.price_per_player, 0) > 0))::int as zgl
      from matches m left join matches_status s on s.id = m.status_id left join z on z.match_id = m.id
      where ${zakresMeczow()} and not coalesce(s.name ilike '%odwo%', false)
        and (m.date + coalesce(m.time_start, time '00:00')) <= (now() at time zone 'Europe/Warsaw')
      group by m.id order by m.date, m.time_start`,
    // Oczekujący jak w liczniku przy zakładce Zawodnicy (pobierzLicznikiAdmina): status 3 albo rola 3.
    () => sql<{ nazwa: string; od: string }[]>`
      select coalesce(nullif(trim(full_name), ''), email, 'Bez nazwy') as nazwa, created_at as od
      from players where player_status_id = 3 or role_id = 3 order by created_at desc`,
    () => sql<{ id: string; tytul: string; od: string; komentarze: number }[]>`
      select a.id, coalesce(a.title, '') as tytul, a.created_at as od,
        (select count(*)::int from announcement_comments c where c.announcement_id = a.id) as komentarze
      from announcements a order by a.created_at desc limit 1`,
    () => sql<{ saldo: number; wplywy: number; wydatki: number; miesiac: number }[]>`
      with t as (select type, coalesce(amount, 0)::float8 as kwota,
        date_trunc('month', date) = date_trunc('month', (now() at time zone 'Europe/Warsaw')::date) as biezacy from transactions)
      select coalesce(sum(case when type = 'income' then kwota else -kwota end), 0)::float8 as saldo,
        coalesce(sum(kwota) filter (where type = 'income' and biezacy), 0)::float8 as wplywy,
        coalesce(sum(kwota) filter (where type = 'expense' and biezacy), 0)::float8 as wydatki,
        (extract(month from (now() at time zone 'Europe/Warsaw')) - 1)::int as miesiac
      from t`,
    () => sql<{ nazwa: string; od: string | null; rozegrane: number }[]>`
      select s.name as nazwa, to_char(coalesce(s.started_at, s.created_at::date), 'YYYY-MM-DD') as od,
        (select count(*)::int from matches m left join matches_status st on st.id = m.status_id
          where m.season_id = s.id and m.date < (now() at time zone 'Europe/Warsaw')::date
            and not coalesce(st.name ilike '%odwo%', false)) as rozegrane
      from seasons s where s.closed_at is null order by s.created_at desc limit 1`,
  ])

  let ostatni: { autor: string; tresc: string; od: string } | null = null
  if (ogl && ogl.komentarze > 0) {
    const [k] = await sql<{ autor: string; tresc: string; od: string }[]>`
      select coalesce(nullif(trim(p.full_name), ''), 'Zawodnik') as autor, coalesce(c.content, '') as tresc, c.created_at as od
      from announcement_comments c left join players p on p.id = c.author_id
      where c.announcement_id = ${ogl.id} order by c.created_at desc limit 1`
    ostatni = k ? { ...k, od: new Date(k.od).toISOString() } : null
  }

  const aktywne = mecze.filter((m) => !m.odwolany)
  return {
    nadchodzace: aktywne.filter((m) => !m.rozpoczety),
    doRozliczenia: rozegrane.filter((m) => !m.rozliczony).map((m) => ({ id: m.id, data: m.data, zalegle: m.nie })),
    zalegleSkladki: rozegrane.filter((m) => m.rozliczony).reduce((s, m) => s + m.nie - m.zgl, 0),
    zgloszoneWplaty: rozegrane.reduce((s, m) => s + m.zgl, 0),
    oczekujacy: oczekujacy.map((o) => ({ nazwa: o.nazwa, od: new Date(o.od).toISOString() })),
    ogloszenie: ogl ? { id: ogl.id, tytul: ogl.tytul, od: new Date(ogl.od).toISOString(), komentarze: ogl.komentarze, ostatni } : null,
    kasa: kasa ?? { saldo: 0, wplywy: 0, wydatki: 0, miesiac: 0 },
    sezon: sezon ?? null,
  }
}

export type LicznikiAdmina = { rozliczenia: number; akceptacje: number }

/**
 * Liczniki przy zakładkach panelu admina (Mecze: do rozliczenia, Zawodnicy: konta do akceptacji),
 * jednym zapytaniem — każda strona admina przekazuje je do AppShell, żeby liczniki nie znikały
 * po przejściu na inną zakładkę. Warunki takie same jak na ekranach: „do rozliczenia” jak status
 * "due" w lib/admin-mecze.ts (ten sam zakres zakresMeczow — sam limit 366 dni gubił stare
 * nierozliczone mecze z zaległą składką, więc zakładka pokazywała mniej niż lista), „do akceptacji” jak w lib/admin-zawodnicy.ts.
 */
export async function pobierzLicznikiAdmina(): Promise<LicznikiAdmina> {
  const [w] = await sql<LicznikiAdmina[]>`
    select
      (select count(*)::int from matches m left join matches_status s on s.id = m.status_id
        where ${zakresMeczow()}
          and not coalesce(s.name ilike '%odwo%', false) and not coalesce(m.is_settled, false)
          and (m.date + coalesce(m.time_start, time '00:00')) <= (now() at time zone 'Europe/Warsaw')) as rozliczenia,
      (select count(*)::int from players where player_status_id = 3 or role_id = 3) as akceptacje`
  return w ?? { rozliczenia: 0, akceptacje: 0 }
}
