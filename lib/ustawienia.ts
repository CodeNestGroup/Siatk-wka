/**
 * Ustawienia — logika serwerowa nowej wersji appki (profil, hasło, powiadomienia, depozyt)
 *
 * Co to jest: odczyt i zapis ustawień zalogowanego zawodnika w tabeli `players`.
 * Eksportuje: typy Ustawienia/MeczCsv, pobierzUstawienia(id), zapiszProfil(id, dane),
 * zapiszPowiadomienia(id, dane), zmienHaslo(id, haslo), sprawdzObecneHaslo(id, haslo). Reguły hasła: lib/reguly-hasla.ts.
 * Używany przez: app/ustawienia/page.tsx, app/api/ustawienia/route.ts,
 * app/api/ustawienia/haslo/route.ts.
 * Uwagi:
 * - Bez select * z players — kolumna password nie może opuścić bazy.
 * - E-mail musi być unikalny (bez względu na wielkość liter), bo po nim się logujemy;
 *   stara rejestracja też odrzuca duplikaty. Zapisujemy go małymi literami: verify_login szuka adresu
 *   małymi literami, więc „Jan@…” zapisany dosłownie blokował właścicielowi kolejne logowanie.
 * - Hasło zapisujemy funkcją `set_player_password` — hash liczy trigger w bazie
 *   (supabase/password-hashing-migration.sql), tak samo jak stare /settings.
 * - Powiadomienia: w bazie są tylko notif_announcements i notif_match_reminders — dwóch
 *   pozostałych przełączników z prototypu (nowy mecz, wpłaty) świadomie nie ma.
 * - Zdjęcia profilowego nie ma (brak kolumny) — ekran pokazuje inicjały.
 * - Zapytania po kolei, nie Promise.all: równoległe zapytania postgres.js przez pooler Supabase
 *   (tryb transakcyjny) potrafiły zawiesić połączenia i cały serwer.
 */
import { sql } from "@/lib/db"
import { BladZapisu } from "@/lib/mecze"
import { zajeteNaBlad } from "@/lib/zajete"
import { BLAD_MAILA, BLAD_TELEFONU, MAIL, REGULY_HASLA, TELEFON } from "@/lib/reguly-hasla"

export type MeczCsv = { data: string; tytul: string | null; miejsce: string | null; skladka: number; zaplacone: boolean; zDepozytu: boolean }
export type Ustawienia = {
  nazwa: string
  email: string
  telefon: string
  odKiedy: string | null // YYYY-MM-DD (players.created_at)
  pozycja: number | null // core_order, gdy w stałym składzie
  admin: boolean
  ogloszenia: boolean
  przypomnienia: boolean
  hasloTymczasowe: boolean // hasło od admina, jeszcze nie zmienione na własne
  depozyt: number
  mecze: MeczCsv[] // rozegrane mecze, w których grał (skład główny) — do CSV
}

export async function pobierzUstawienia(id: string): Promise<Ustawienia> {
  const [g] = await sql<{ nazwa: string; email: string; telefon: string; od_kiedy: string | null; pozycja: number | null; role_id: number | null; ogloszenia: boolean; przypomnienia: boolean; tymczasowe: boolean }[]>`
      select coalesce(full_name, '') as nazwa, coalesce(email, '') as email, coalesce(phone, '') as telefon,
        to_char(created_at at time zone 'Europe/Warsaw', 'YYYY-MM-DD') as od_kiedy,
        case when coalesce(is_core_roster, false) then core_order end as pozycja, role_id,
        coalesce(notif_announcements, true) as ogloszenia, coalesce(notif_match_reminders, true) as przypomnienia,
        coalesce(must_change_password, false) as tymczasowe
      from players where id = ${id}`
  if (!g) throw new BladZapisu(404, "Nie znaleziono zawodnika.")
  const [saldo] = await sql<{ balance: number }[]>`select coalesce(balance, 0)::float8 as balance from player_balances where id = ${id}`
  // Do ustalenia miejsca zawodnika w jego meczach potrzebujemy całej kolejki każdego z nich.
  const mecze = await sql<{ data: string; tytul: string | null; miejsce: string | null; skladka: number; zaplacone: boolean; z_depozytu: boolean }[]>`
      with jedyne as (
        select distinct on (match_id, player_id) * from match_registrations
        where match_id in (select match_id from match_registrations where player_id = ${id})
        order by match_id, player_id, created_at nulls last, id
      ), numerowane as (
        select j.*, row_number() over (partition by j.match_id order by j.created_at nulls last, j.id) as nr from jedyne j
      )
      select to_char(m.date, 'YYYY-MM-DD') as data, m.title as tytul, m.location as miejsce,
        coalesce(m.price_per_player, 0)::float8 as skladka,
        coalesce(m.price_per_player, 0) <= 0 or coalesce(n.is_paid, false) or coalesce(n.paid_from_credit, false) as zaplacone,
        coalesce(n.paid_from_credit, false) as z_depozytu
      from numerowane n
      join matches m on m.id = n.match_id
      left join matches_status s on s.id = m.status_id
      where n.player_id = ${id} and n.nr <= coalesce(m.capacity, m.max_players, 12)
        and not coalesce(s.name ilike '%odwo%', false)
        and (m.date + coalesce(m.time_end, time '21:00')) <= (now() at time zone 'Europe/Warsaw')
      order by m.date desc`
  return {
    nazwa: g.nazwa, email: g.email, telefon: g.telefon, odKiedy: g.od_kiedy, pozycja: g.pozycja, admin: g.role_id === 1,
    ogloszenia: g.ogloszenia, przypomnienia: g.przypomnienia, hasloTymczasowe: g.tymczasowe, depozyt: saldo?.balance ?? 0,
    mecze: mecze.map((m) => ({ data: m.data, tytul: m.tytul, miejsce: m.miejsce, skladka: m.skladka, zaplacone: m.zaplacone, zDepozytu: m.z_depozytu })),
  }
}

export async function zapiszProfil(id: string, dane: { nazwa: unknown; email: unknown; telefon: unknown }) {
  const nazwa = typeof dane.nazwa === "string" ? dane.nazwa.trim().replace(/\s+/g, " ") : ""
  const email = typeof dane.email === "string" ? dane.email.trim().toLowerCase() : ""
  const telefon = typeof dane.telefon === "string" ? dane.telefon.trim() : ""
  if (nazwa.length < 2 || nazwa.length > 80) throw new BladZapisu(400, "Podaj imię i nazwisko (2–80 znaków).")
  if (!MAIL.test(email) || email.length > 120) throw new BladZapisu(400, BLAD_MAILA)
  if (telefon && !TELEFON.test(telefon)) throw new BladZapisu(400, BLAD_TELEFONU)
  const [zajety] = await sql`select 1 from players where lower(email) = lower(${email}) and id <> ${id} limit 1`
  if (zajety) throw new BladZapisu(409, "Ten adres e-mail ma już inne konto.")
  await sql`update players set full_name = ${nazwa}, email = ${email}, phone = ${telefon || null} where id = ${id}`.catch(zajeteNaBlad)
  return { nazwa, email, telefon }
}

export async function zapiszPowiadomienia(id: string, dane: { ogloszenia?: unknown; przypomnienia?: unknown }) {
  const og = typeof dane.ogloszenia === "boolean" ? dane.ogloszenia : null
  const pr = typeof dane.przypomnienia === "boolean" ? dane.przypomnienia : null
  if (og === null && pr === null) throw new BladZapisu(400, "Brak zmian do zapisania.")
  await sql`
    update players set
      notif_announcements = coalesce(${og}::boolean, notif_announcements),
      notif_match_reminders = coalesce(${pr}::boolean, notif_match_reminders)
    where id = ${id}`
}

/** Czy to jest obecne hasło konta. Porównuje baza (bcrypt), hash z niej nie wychodzi. */
export async function sprawdzObecneHaslo(id: string, haslo: string): Promise<boolean> {
  const [w] = await sql<{ ok: boolean }[]>`
    select coalesce(password = extensions.crypt(${haslo}::text, password::text), false) as ok from players where id = ${id}`
  return !!w?.ok
}

export async function zmienHaslo(id: string, haslo: unknown) {
  if (typeof haslo !== "string" || haslo.length > 200 || !REGULY_HASLA.every((r) => r.test(haslo))) {
    throw new BladZapisu(400, "Hasło nie spełnia wymagań.")
  }
  await sql`select set_player_password(${id}::uuid, ${haslo})`
  // Własne hasło ustawione — znika pełnoekranowe „Ustaw własne hasło” (supabase/wymus-zmiane-hasla.sql).
  await sql`update players set must_change_password = false where id = ${id}`
}
