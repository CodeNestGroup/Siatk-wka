/**
 * Mecze w kalendarzu telefonu — link do subskrypcji i treść kalendarza (.ics)
 *
 * Co to jest: osobisty kalendarz zawodnika z meczami, na które jest zapisany (przyszłe i z ostatnich 30 dni).
 * Telefon sam pobiera go co jakiś czas, więc zmiana godziny czy odwołanie trafia tam bez udziału zawodnika.
 * Eksportuje: pobierzKalendarz(idGracza), przelaczKalendarz(idGracza, wlaczony), kalendarzZTokenu(token, adres),
 * typ StanKalendarza.
 * Używany przez: app/ustawienia/page.tsx, app/api/kalendarz/subskrypcja/route.ts, app/api/kalendarz/mecze/[token]/route.ts.
 * Uwagi:
 * - Aplikacja kalendarza nie umie się zalogować, więc dostęp daje sam link: id zawodnika + podpis HMAC (SESSION_SECRET).
 *   Dlatego w treści są tylko daty, godziny, hala i tytuł — bez nazwisk, składu i kwot.
 * - Linku nie trzymamy w bazie. Włącza i wyłącza go players.calendar_sync_enabled; po ponownym włączeniu jest ten sam.
 *   Zmiana SESSION_SECRET unieważnia wszystkie linki. Zmiana hasła celowo nie — kalendarz ucichłby bez ostrzeżenia.
 * - Wyłączony link i nieaktywne konto dostają PUSTY kalendarz, nie błąd: przy błędzie telefon zostawia stare mecze.
 * - Odwołany mecz zostaje z dopiskiem w tytule. STATUS:CANCELLED ukryłby go w Google bez słowa.
 * - Zapytania po kolei (pooler Supabase, patrz lib/db.ts).
 */
import { createHmac, timingSafeEqual } from "node:crypto"
import { ADJ, dzienTyg } from "@/components/vm/mecz-format"
import { sql } from "@/lib/db"
import { czyUuid } from "@/lib/mecze"
import { klucz } from "@/lib/sesja"

/** `sciezka` = adres kalendarza bez domeny; null, gdy wyłączony. */
export type StanKalendarza = { wlaczony: boolean; sciezka: string | null }

// Przedrostek oddziela ten podpis od podpisu sesji, który używa tego samego klucza.
const podpis = (id: string) => createHmac("sha256", klucz()).update("kalendarz-meczow:v1:" + id).digest()
const stan = (id: string, wlaczony: boolean): StanKalendarza => ({
  wlaczony,
  sciezka: wlaczony ? `/api/kalendarz/mecze/${id}.${podpis(id).toString("base64url")}.ics` : null,
})

export async function pobierzKalendarz(idGracza: string): Promise<StanKalendarza> {
  const [g] = await sql<{ wlaczony: boolean }[]>`select coalesce(calendar_sync_enabled, false) as wlaczony from players where id = ${idGracza}`
  return stan(idGracza, !!g?.wlaczony)
}

export async function przelaczKalendarz(idGracza: string, wlaczony: boolean): Promise<StanKalendarza> {
  await sql`update players set calendar_sync_enabled = ${wlaczony} where id = ${idGracza}`
  return stan(idGracza, wlaczony)
}

/** Id zawodnika z linku albo null, gdy podpis się nie zgadza (wtedy nie pytamy bazy). */
function idZTokenu(token: string): string | null {
  const [id, sig, ...reszta] = token.replace(/\.ics$/, "").split(".")
  if (!id || !sig || reszta.length || !czyUuid(id)) return null
  const podany = Buffer.from(sig, "base64url"), oczekiwany = podpis(id)
  return podany.length === oczekiwany.length && timingSafeEqual(podany, oczekiwany) ? id : null
}

type Wiersz = { id: string; data: string; dzienPo: string; tytul: string | null; miejsce: string; od: string | null; do: string | null; odwolany: boolean; rezerwa: boolean }

/** Treść .ics dla linku; null = zły link. `adres` = domena appki do linku „Szczegóły”. */
export async function kalendarzZTokenu(token: string, adres: string): Promise<string | null> {
  const id = idZTokenu(token)
  if (!id) return null
  const [g] = await sql<{ aktywny: boolean }[]>`
    select coalesce(calendar_sync_enabled, false) and coalesce(player_status_id, 1) not in (2, 3) and coalesce(role_id, 2) <> 3 as aktywny
    from players where id = ${id}`
  if (!g?.aktywny) return ics([], adres)
  // Skład = pierwsze `capacity` zapisów wg created_at, reszta to rezerwa — jak w całej appce.
  // Bez godziny końca (albo z końcem przed początkiem) przyjmujemy 2 godziny, jak przycisk „Do kalendarza”.
  const mecze = await sql<Wiersz[]>`
    with moje as (select match_id from match_registrations where player_id = ${id}),
    kolejnosc as (
      select r.match_id, r.player_id, row_number() over (partition by r.match_id order by r.created_at nulls last, r.id) as nr
      from match_registrations r where r.match_id in (select match_id from moje)
    )
    select m.id::text, to_char(m.date, 'YYYY-MM-DD') as data, to_char(m.date + 1, 'YYYYMMDD') as "dzienPo",
      nullif(trim(m.title), '') as tytul, coalesce(m.location, '') as miejsce,
      to_char((m.date + m.time_start) at time zone 'Europe/Warsaw' at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"') as od,
      to_char((m.date + case when m.time_end > m.time_start then m.time_end::interval else m.time_start::interval + interval '2 hours' end)
        at time zone 'Europe/Warsaw' at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"') as do,
      coalesce(s.name ilike '%odwo%', false) as odwolany,
      min(k.nr) > coalesce(m.capacity, m.max_players, 12) as rezerwa
    from kolejnosc k join matches m on m.id = k.match_id left join matches_status s on s.id = m.status_id
    where k.player_id = ${id} and m.date >= (now() at time zone 'Europe/Warsaw')::date - 30
    group by m.id, s.name order by m.date, m.time_start`
  return ics(mecze, adres)
}

/** Tekst w polu .ics: bez znaków sterujących, ze zmienionymi \\ ; , — inaczej tytuł meczu mógłby dopisać własne pola. */
const pole = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().replace(/[\\;,]/g, (c) => "\\" + c)

/** Linia .ics ma najwyżej 75 bajtów; dalszy ciąg zaczyna się od spacji. Liczymy bajty, bo „ś” to dwa. */
function zawin(linia: string) {
  const czesci: string[] = []
  let biezaca = "", bajty = 0
  for (const znak of linia) {
    const b = Buffer.byteLength(znak)
    if (bajty + b > 74) { czesci.push(biezaca); biezaca = ""; bajty = 0 }
    biezaca += znak
    bajty += b
  }
  return [...czesci, biezaca].join("\r\n ")
}

function ics(mecze: Wiersz[], adres: string) {
  const teraz = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ESCO VolleyManager//PL", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Siatkówka ESCO", "X-WR-TIMEZONE:Europe/Warsaw", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
    ...mecze.flatMap((m) => [
      "BEGIN:VEVENT", `UID:${m.id}-moje@volleymanager`, `DTSTAMP:${teraz}`,
      ...(m.od && m.do ? [`DTSTART:${m.od}`, `DTEND:${m.do}`] : [`DTSTART;VALUE=DATE:${m.data.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${m.dzienPo}`]),
      `SUMMARY:${m.odwolany ? "ODWOŁANY: " : ""}${pole(m.tytul ?? "Mecz " + ADJ[dzienTyg(m.data)])}${m.rezerwa && !m.odwolany ? " (rezerwa)" : ""}`,
      `LOCATION:${pole(m.miejsce)}`, `URL:${adres}/pulpit?mecz=${m.id}`,
      // Odwołany mecz i rezerwa nie blokują czasu w kalendarzu.
      `TRANSP:${m.odwolany || m.rezerwa ? "TRANSPARENT" : "OPAQUE"}`, "END:VEVENT",
    ]),
    "END:VCALENDAR", "",
  ].map(zawin).join("\r\n")
}
