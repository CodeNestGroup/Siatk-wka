/**
 * Zawodnicy w panelu admina — logika serwerowa nowej wersji appki (/admin/zawodnicy)
 *
 * Co to jest: lista wszystkich kont (aktywne, nieaktywne, do akceptacji) ze statystykami
 * bieżącego sezonu i depozytem oraz akcje admina na kontach.
 * Eksportuje: typy ZawodnikAdmina/DaneZawodnikowAdmina/WpisHistorii, pobierzDaneZawodnikowAdmina,
 * pobierzHistorie, zatwierdzKonto, odrzucKonto, ustawAktywnosc, doladujDepozyt, resetujHaslo,
 * zapiszKarte, ulozKolejke, dodajZawodnika, sprawdzKarte, sprawdzNowego, usunZawodnika.
 * Używany przez: app/admin/zawodnicy/page.tsx, app/api/admin/zawodnicy/**.
 * Uwagi:
 * - Wywołujący musi wcześniej sprawdzić, że zalogowany jest adminem (guard / obsluzAdmina).
 * - Statusy: player_status_id 1 = aktywny, 2 = nieaktywny, 3 = oczekujący (też role_id = 3).
 *   Zatwierdzenie = role_id 2 + status 1 (jak stary /players); odrzucenie usuwa wiersz.
 * - Kolejka powołań = aktywni z is_core_roster wg core_order: miejsca 1–12 to stały skład, dalej
 *   rezerwa (R1, R2…). Każda zmiana kolejki numeruje core_order od nowa (1..n), żeby nie było dziur.
 *   Dezaktywacja zdejmuje z kolejki (jak w prototypie) i wypisuje z nadchodzących meczów, przywrócenie wraca
 *   do „pozostałych”. Bez wypisu nieaktywny zajmował miejsce w składzie, a rezerwa o tym nie wiedziała.
 *   ulozKolejke zapisuje całą kolejność naraz (przeciąganie na liście) i odmawia, gdy w międzyczasie
 *   zmienił ją ktoś inny — inaczej drugi admin cofnąłby cudzą zmianę, nie wiedząc o tym.
 * - Statystyki jak w lib/zawodnicy.ts: rozegrany mecz = aktywny sezon, nieodwołany, po godzinie
 *   końca; obecność = miejsce w składzie głównym; MVP = mecze z największą liczbą głosów.
 * - Doładowanie depozytu: +kwota w player_credit_ledger i wpływ w transactions (kategoria
 *   „depozyt”) — gotówka trafia do kasy teraz, a mecz opłacony z depozytu nie liczy się drugi raz.
 * - Po utracie odpowiedzi ponowienie doładowania w ciągu minuty nie może zdublować wpływu.
 * - Hasło startowe/reset: zapisujemy jawne hasło w players.password, trigger w bazie je hashuje.
 *   Hasło wraca do admina tylko raz, w odpowiedzi API.
 * - Zapytania po kolei (bez Promise.all) — równoległe przez pooler zawieszały serwer.
 * - Bez select * z players — kolumna password nie może opuścić bazy.
 * - „Usuń zawodnika” to anonimizacja, nie DELETE: wszystkie powiązania z players mają ON DELETE
 *   CASCADE, więc DELETE skasowałby zapisy, opłaty starych meczów, depozyt i głosy MVP. Wiersz
 *   zostaje jako „Usunięty zawodnik 4f2a” (początek id, bo baza wymaga różnych nazwisk) bez e-maila, telefonu i hasła (password = null → logowanie
 *   niemożliwe) i znika z listy admina (password is null to znacznik usuniętego konta).
 */
import { randomInt } from "node:crypto"
import type postgres from "postgres"
import { sql } from "@/lib/db"
import { czyMvpWlaczone } from "@/lib/ustawienia-grupy"
import { meczeZMvp } from "@/lib/mvp"
import { BladZapisu, czyUuid, powiadomOAwansie, wypiszZNadchodzacych, zablokujDepozyty } from "@/lib/mecze"
import { BLAD_TELEFONU, MAIL, TELEFON } from "@/lib/reguly-hasla"
import { zajeteNaBlad } from "@/lib/zajete"

type Tx = postgres.TransactionSql<{}>

export type StatusKonta = "on" | "off" | "pend"
export type Kolejka = "core" | "res" | "none"
export type ZawodnikAdmina = {
  id: string
  nazwa: string
  email: string
  telefon: string
  od: string // ISO, data założenia konta
  status: StatusKonta
  admin: boolean
  miejsce: number | null // 1.. w kolejce powołań (1–12 stały skład, 13+ rezerwa), null = poza
  mecze: number
  mvp: number
  depozyt: number
  ostatni: string | null // YYYY-MM-DD ostatniego meczu w sezonie
}
export type DaneZawodnikowAdmina = { zawodnicy: ZawodnikAdmina[]; rozegrane: number; ja: string; mvpWlaczone: boolean }
export type WpisHistorii = { data: string; tytul: string; st: string; w: boolean }

export const STALY_SKLAD = 12

// Rozegrane mecze bieżącego sezonu — ten sam warunek co w lib/zawodnicy.ts.
const graneSql = () => sql`
  select m.id, m.date, m.time_start, m.title, coalesce(m.capacity, m.max_players, 12) as poj
  from matches m left join matches_status s on s.id = m.status_id
  where not coalesce(s.name ilike '%odwo%', false)
    and (m.date + coalesce(m.time_end, time '21:00')) <= (now() at time zone 'Europe/Warsaw')
    and (m.season_id = (select id from seasons where closed_at is null order by started_at desc limit 1)
         or not exists (select 1 from seasons where closed_at is null))`

export async function pobierzDaneZawodnikowAdmina(idAdmina: string): Promise<DaneZawodnikowAdmina> {
  const wiersze = await sql<(Omit<ZawodnikAdmina, "status" | "miejsce" | "admin"> & { status_id: number | null; role_id: number | null; staly: boolean; rozegrane: number })[]>`
    with grane as (${graneSql()}),
    jedyne as (
      select distinct on (r.match_id, r.player_id) r.match_id, r.player_id, r.created_at, r.id
      from match_registrations r where r.match_id in (select id from grane)
      order by r.match_id, r.player_id, r.created_at nulls last, r.id
    ), num as (
      select j.*, row_number() over (partition by j.match_id order by j.created_at nulls last, j.id) as nr from jedyne j
    ), sklad as (
      select n.player_id, g.date from num n join grane g on g.id = n.match_id where n.nr <= g.poj
    ), glosy as (
      select match_id, voted_for_id, count(*) as c from match_mvp_votes where match_id in (select id from grane) and match_id in (${meczeZMvp()}) group by 1, 2
    ), mvp as (
      select voted_for_id as player_id, count(*)::int as n from glosy g
      where g.c = (select max(c) from glosy g2 where g2.match_id = g.match_id) group by 1
    )
    select p.id::text, coalesce(nullif(trim(p.full_name), ''), p.email, 'Bez nazwy') as nazwa,
      coalesce(p.email, '') as email, coalesce(p.phone, '') as telefon, p.created_at as od,
      p.player_status_id as status_id, p.role_id, coalesce(p.is_core_roster, false) as staly,
      (select count(*)::int from sklad s where s.player_id = p.id) as mecze,
      (select to_char(max(s.date), 'YYYY-MM-DD') from sklad s where s.player_id = p.id) as ostatni,
      coalesce(mv.n, 0) as mvp, coalesce(b.balance, 0)::float8 as depozyt,
      (select count(*)::int from grane) as rozegrane
    from players p
    left join mvp mv on mv.player_id = p.id
    left join player_balances b on b.id = p.id
    where p.password is not null -- usunięte (zanonimizowane) konta nie wracają na listę
    order by p.core_order nulls last, p.core_added_at nulls last, p.full_name`

  let miejsce = 0
  const zawodnicy: ZawodnikAdmina[] = wiersze.map((w) => {
    const status: StatusKonta = w.status_id === 3 || w.role_id === 3 ? "pend" : w.status_id === 2 ? "off" : "on"
    return {
      id: w.id, nazwa: w.nazwa, email: w.email, telefon: w.telefon, od: new Date(w.od).toISOString(),
      status, admin: w.role_id === 1,
      miejsce: status === "on" && w.staly ? ++miejsce : null,
      mecze: w.mecze, mvp: w.mvp, depozyt: w.depozyt, ostatni: w.ostatni,
    }
  })
  return { zawodnicy, rozegrane: wiersze[0]?.rozegrane ?? 0, ja: idAdmina, mvpWlaczone: await czyMvpWlaczone() }
}

export async function pobierzHistorie(id: string): Promise<WpisHistorii[]> {
  const w = await sql<{ data: string; tytul: string; nr: number | null; poj: number; zapl: boolean | null }[]>`
    with grane as (${graneSql()}),
    jedyne as (
      select distinct on (r.match_id, r.player_id) r.match_id, r.player_id, r.created_at, r.id,
        coalesce(r.is_paid, false) or coalesce(r.paid_from_credit, false) as zapl
      from match_registrations r where r.match_id in (select id from grane)
      order by r.match_id, r.player_id, r.created_at nulls last, r.id
    ), num as (
      select j.*, row_number() over (partition by j.match_id order by j.created_at nulls last, j.id) as nr from jedyne j
    )
    select to_char(g.date, 'YYYY-MM-DD') as data, case when g.title ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then '' else coalesce(g.title, '') end as tytul, n.nr::int, g.poj::int, n.zapl or exists (select 1 from matches m where m.id = g.id and coalesce(m.price_per_player, 0) <= 0) as zapl
    from grane g left join num n on n.match_id = g.id and n.player_id = ${id}
    order by g.date desc, g.time_start desc nulls last`
  return w.map((r) => {
    const wSkladzie = r.nr !== null && r.nr <= r.poj
    return {
      data: r.data, tytul: r.tytul, w: wSkladzie,
      st: wSkladzie ? "W składzie" + (r.zapl ? "" : ", składka niezapłacona") : r.nr !== null ? "Rezerwa R" + (r.nr - r.poj) : "Nieobecny",
    }
  })
}

// ───────── akcje ─────────

async function konto(tx: Tx, id: string) {
  // Zmiany kolejki powołań dotykają też wierszy innych osób. Bez wspólnej blokady dwa usunięcia naraz czekały na siebie w kółko.
  await tx`select pg_advisory_xact_lock(hashtext('kolejka-powolan'))`
  const [k] = await tx<{ id: string; nazwa: string; status_id: number | null; role_id: number | null; usuniety: boolean }[]>`
    select id::text, coalesce(nullif(trim(full_name), ''), 'zawodnik') as nazwa, player_status_id as status_id, role_id, password is null as usuniety
    from players where id = ${id} for update`
  if (!k) throw new BladZapisu(404, "Nie ma takiego zawodnika — odśwież stronę.")
  // Usunięte konto zostaje w bazie bez hasła i nie ma go na liście. Drugi admin ze starym ekranem mógł wpłacić na nie
  // depozyt albo wpisać e-mail, który potem był zajęty przez niewidoczne konto.
  if (k.usuniety) throw new BladZapisu(404, "Ten zawodnik jest już usunięty — odśwież stronę.")
  return k
}

/** Aktywni w kolejce powołań, po kolei. */
async function kolejka(tx: Tx) {
  const w = await tx<{ id: string }[]>`
    select id::text from players where player_status_id = 1 and coalesce(is_core_roster, false)
    order by core_order nulls last, core_added_at nulls last, full_name`
  return w.map((r) => r.id)
}

async function zapiszKolejke(tx: Tx, ids: string[]) {
  if (!ids.length) return
  await tx`
    update players p set core_order = x.nr, is_core_roster = true, core_added_at = coalesce(p.core_added_at, now())
    from unnest(${ids}::uuid[]) with ordinality as x(id, nr) where p.id = x.id`
}

async function ustawKolejke(tx: Tx, id: string, cel: Kolejka) {
  const ids = await kolejka(tx)
  const k = ids.indexOf(id)
  const teraz: Kolejka = k < 0 ? "none" : k < STALY_SKLAD ? "core" : "res"
  if (teraz === cel) return
  const nowe = ids.filter((x) => x !== id)
  if (cel === "core") nowe.splice(Math.min(STALY_SKLAD - 1, nowe.length), 0, id)
  else if (cel === "res") nowe.push(id)
  else await tx`update players set is_core_roster = false, core_order = null where id = ${id}`
  await zapiszKolejke(tx, nowe)
}

/** Cała kolejka po przestawieniu na liście. `przed` = kolejność, którą admin widział na ekranie. */
export async function ulozKolejke(b: Record<string, unknown>) {
  const lista = (v: unknown) => {
    if (!Array.isArray(v) || v.length > 500 || !v.every((x): x is string => typeof x === "string" && czyUuid(x)) || new Set(v).size !== v.length) {
      throw new BladZapisu(400, "Nieprawidłowa kolejność zawodników.")
    }
    return v
  }
  const nowe = lista(b.ids), przed = lista(b.przed)
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext('kolejka-powolan'))`
    // „Aktywny” dokładnie jak na ekranie (pobierzDaneZawodnikowAdmina), inaczej porównanie z `przed` nigdy by się nie zgadzało.
    const aktywni = await tx<{ id: string; staly: boolean }[]>`
      select id::text, coalesce(is_core_roster, false) as staly from players
      where password is not null and player_status_id is distinct from 2 and player_status_id is distinct from 3 and role_id is distinct from 3
      order by core_order nulls last, core_added_at nulls last, full_name`
    const teraz = aktywni.filter((z) => z.staly).map((z) => z.id)
    const znani = new Set(aktywni.map((z) => z.id))
    if (teraz.join() !== przed.join() || nowe.some((id) => !znani.has(id))) {
      throw new BladZapisu(409, "Ktoś zmienił skład w międzyczasie. Odśwież stronę i spróbuj ponownie.")
    }
    const zdjeci = teraz.filter((id) => !nowe.includes(id))
    if (zdjeci.length) await tx`update players set is_core_roster = false, core_order = null where id = any(${zdjeci}::uuid[])`
    await zapiszKolejke(tx, nowe)
  })
}

export async function zatwierdzKonto(id: string) {
  return sql.begin(async (tx) => {
    const k = await konto(tx, id)
    if (k.status_id !== 3 && k.role_id !== 3) throw new BladZapisu(409, "To konto jest już zatwierdzone.")
    await tx`update players set role_id = 2, player_status_id = 1, is_core_roster = false, core_order = null where id = ${id}`
    return k.nazwa
  })
}

export async function odrzucKonto(id: string) {
  return sql.begin(async (tx) => {
    const k = await konto(tx, id)
    if (k.status_id !== 3 && k.role_id !== 3) throw new BladZapisu(409, "Tego konta nie można już odrzucić — jest zatwierdzone.")
    // Powiązane wiersze (subskrypcje push, odczyty powiadomień) usuwa ON DELETE CASCADE.
    await tx`delete from players where id = ${id}`
    return k.nazwa
  })
}

export async function ustawAktywnosc(id: string, aktywny: boolean, idAdmina: string) {
  if (!aktywny && id === idAdmina) throw new BladZapisu(400, "Nie możesz dezaktywować własnego konta.")
  const { nazwa, awanse } = await sql.begin(async (tx) => {
    // Blokady meczów przed wierszem zawodnika, jak w usunZawodnika i przy zapisie.
    const awanse = aktywny ? [] : await wypiszZNadchodzacych(tx, id)
    const k = await konto(tx, id)
    if (k.status_id === 3 || k.role_id === 3) throw new BladZapisu(409, "To konto czeka na akceptację.")
    if (aktywny) {
      await tx`update players set player_status_id = 1, is_core_roster = false, core_order = null where id = ${id}`
    } else {
      await tx`update players set player_status_id = 2, is_core_roster = false, core_order = null where id = ${id}`
      await zapiszKolejke(tx, await kolejka(tx))
    }
    return { nazwa: k.nazwa, awanse }
  })
  awanse.forEach(powiadomOAwansie)
  return nazwa
}

export async function doladujDepozyt(id: string, kwotaWej: unknown, admin: { id: string; nazwa: string }) {
  const kwota = Math.round(Number(kwotaWej) * 100) / 100
  if (!(kwota > 0) || kwota > 10000) throw new BladZapisu(400, "Podaj kwotę od 0,01 do 10 000 zł.")
  return sql.begin(async (tx) => {
    await zablokujDepozyty(tx, [id])
    const k = await konto(tx, id)
    // Heurystyka zamiast klucza idempotencji, który wymagałby nowej kolumny w bazie.
    // Czas zapisu liczymy po uzyskaniu blokady, bo now() wskazuje początek transakcji.
    const [powtorka] = await tx`
      select 1 from player_credit_ledger
      where player_id = ${id} and amount = ${kwota} and created_by = ${admin.id}
        and reason = 'Doładowanie depozytu' and created_at >= statement_timestamp() - interval '60 seconds'
      limit 1`
    if (powtorka) throw new BladZapisu(409, "To doładowanie zostało już zapisane przed chwilą. Odśwież kartę zawodnika.")
    await tx`
      insert into player_credit_ledger (player_id, amount, reason, created_by, created_at)
      values (${id}, ${kwota}, 'Doładowanie depozytu', ${admin.id}, statement_timestamp())`
    await tx`
      insert into transactions (date, title, type, amount, collected_by, collected_by_player_id, category)
      values ((now() at time zone 'Europe/Warsaw')::date, ${"Doładowanie depozytu: " + k.nazwa}, 'income', ${kwota}, ${admin.nazwa}, ${admin.id}, 'depozyt')`
    return k.nazwa
  })
}

// Bez liter/cyfr łatwych do pomylenia przy przepisywaniu (0/O, 1/l/I).
const ZNAKI = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const noweHaslo = () => Array.from({ length: 10 }, () => ZNAKI[randomInt(ZNAKI.length)]).join("")

export async function usunZawodnika(id: string, idAdmina: string) {
  if (id === idAdmina) throw new BladZapisu(400, "Nie możesz usunąć własnego konta.")
  const { nazwa, awanse } = await sql.begin(async (tx) => {
    // Zwykły wypis z nadchodzących meczów (zwrot depozytu, awans z rezerwy), a potem saldo — inaczej depozyt za przyszły
    // mecz wracał na usunięte konto. Najpierw blokady meczów, potem wiersz zawodnika: ta sama kolejność co przy zapisie.
    const awanse = await wypiszZNadchodzacych(tx, id)
    const k = await konto(tx, id)
    const [nowy] = await tx`
      select 1 from match_registrations r join matches m on m.id = r.match_id left join matches_status s on s.id = m.status_id
      where r.player_id = ${id} and not coalesce(m.is_settled, false) and not coalesce(s.name ilike '%odwo%', false)
        and (m.date + coalesce(m.time_start, time '00:00')) > (now() at time zone 'Europe/Warsaw') limit 1`
    if (nowy) throw new BladZapisu(409, "Zawodnik właśnie zapisał się na mecz. Spróbuj ponownie.")
    if (k.status_id === 3 || k.role_id === 3) throw new BladZapisu(409, "To konto czeka na akceptację — użyj „Odrzuć”.")
    const [s] = await tx<{ saldo: number }[]>`select coalesce(balance, 0)::float8 as saldo from player_balances where id = ${id}`
    // Depozyt to pieniądze zawodnika (albo jego dług) — najpierw rozliczenie, potem usunięcie.
    if (s && Math.abs(s.saldo) >= 0.01) {
      throw new BladZapisu(409, `Najpierw rozlicz depozyt zawodnika (${s.saldo.toFixed(2).replace(".", ",")} zł, razem ze zwrotem za nadchodzące mecze).`)
    }
    await tx`delete from push_subscriptions where player_id = ${id}`
    await tx`delete from player_devices where player_id = ${id}`
    // Wiersz gracza zostaje (niżej tylko czyścimy dane), więc on delete cascade okresów nie skasuje.
    await tx`delete from player_absence_periods where player_id = ${id}`
    await tx`
      update players set full_name = 'Usunięty zawodnik ' || left(id::text, 4), email = null, phone = null, password = null,
        role_id = 2, player_status_id = 2, is_core_roster = false, core_order = null, core_added_at = null,
        notif_announcements = false, notif_match_reminders = false, calendar_sync_enabled = false
      where id = ${id}`
    await zapiszKolejke(tx, await kolejka(tx))
    return { nazwa: k.nazwa, awanse }
  })
  awanse.forEach(powiadomOAwansie)
  return nazwa
}

export async function resetujHaslo(id: string) {
  const haslo = noweHaslo()
  const w = await sql`update players set password = ${haslo}, must_change_password = true where id = ${id} and password is not null returning id`
  if (!w.length) throw new BladZapisu(404, "Nie ma takiego zawodnika — odśwież stronę.")
  return haslo
}

export type Karta = { nazwa: string; email: string; telefon: string; rola: "a" | "p"; kolejka: Kolejka }
export type NowyZawodnik = { nazwa: string; email: string; telefon: string }

const tekst = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max)

export function sprawdzNowego(b: Record<string, unknown>): NowyZawodnik {
  const n = { nazwa: tekst(b.nazwa, 80), email: tekst(b.email, 120).toLowerCase(), telefon: tekst(b.telefon, 30) }
  if (n.nazwa.split(/\s+/).length < 2) throw new BladZapisu(400, "Podaj imię i nazwisko.")
  if (!MAIL.test(n.email)) throw new BladZapisu(400, "Podaj poprawny e-mail.")
  if (n.telefon && !TELEFON.test(n.telefon)) throw new BladZapisu(400, BLAD_TELEFONU)
  return n
}

export function sprawdzKarte(b: Record<string, unknown>): Karta {
  const n = sprawdzNowego(b)
  const rola = b.rola === "a" ? "a" : "p"
  const kolejka: Kolejka = b.kolejka === "core" || b.kolejka === "res" ? b.kolejka : "none"
  return { ...n, rola, kolejka }
}

async function sprawdzMail(tx: Tx, email: string, pomin: string | null) {
  const [z] = await tx`select 1 from players where lower(email) = ${email} and id is distinct from ${pomin}::uuid limit 1`
  if (z) throw new BladZapisu(409, "Ten e-mail ma już inne konto.")
}

export async function zapiszKarte(id: string, k: Karta, idAdmina: string) {
  if (id === idAdmina && k.rola !== "a") throw new BladZapisu(400, "Nie możesz odebrać sobie roli administratora.")
  return sql.begin(async (tx) => {
    // Konto do akceptacji zostaje oczekujące: sama poprawka telefonu nadawała mu rolę zawodnika i wpuszczała do appki.
    const o = await konto(tx, id)
    await sprawdzMail(tx, k.email, id)
    await tx`
      update players set full_name = ${k.nazwa}, email = ${k.email}, phone = ${k.telefon || null},
        role_id = ${o.role_id === 3 || o.status_id === 3 ? o.role_id : k.rola === "a" ? 1 : 2}
      where id = ${id}`
    if (o.status_id === 1) await ustawKolejke(tx, id, k.kolejka)
    return k.nazwa
  }).catch(zajeteNaBlad)
}

export async function dodajZawodnika(n: NowyZawodnik) {
  const haslo = noweHaslo()
  const id = await sql.begin(async (tx) => {
    await sprawdzMail(tx, n.email, null)
    const [w] = await tx<{ id: string }[]>`
      insert into players (full_name, email, phone, password, role_id, player_status_id, is_core_roster, must_change_password)
      values (${n.nazwa}, ${n.email}, ${n.telefon || null}, ${haslo}, 2, 1, false, true) returning id::text`
    return w.id
  }).catch(zajeteNaBlad)
  return { id, haslo }
}
