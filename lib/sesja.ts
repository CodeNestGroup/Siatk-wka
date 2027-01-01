/**
 * Sesja zalogowanego zawodnika (nowa wersja appki) — podpisane ciasteczko httpOnly
 *
 * Co to jest: tworzenie, sprawdzanie i kasowanie sesji po stronie serwera. Ciasteczko `vm_sesja`
 * zawiera tylko id zawodnika i datę wygaśnięcia, podpisane HMAC-SHA256 kluczem SESSION_SECRET.
 * JavaScript w przeglądarce go nie odczyta (httpOnly), a bez klucza nie da się go podrobić.
 * Podpis obejmuje też odcisk hasha hasła z bazy (md5 z players.password, liczony w SQL; sam hash
 * nie opuszcza bazy ani nie trafia do ciasteczka). Zmiana lub reset hasła zmienia odcisk, więc
 * wszystkie wcześniejsze sesje tego konta przestają działać. Wcześniej skradzione ciasteczko
 * działało do 30 dni nawet po zmianie hasła.
 * 30 dni liczy się od ostatniego użycia appki: raz na dobę GET /api/auth/ja?przedluz wydaje świeże ciasteczko. Wcześniej
 * liczyło się od logowania, więc grupa, która zaczęła tego samego dnia, traciła dostęp wszyscy naraz.
 * Eksportuje: NAZWA_CIASTECZKA, utworzTokenSesji, poprawnyPodpis, ustawSesje, usunSesje,
 * pobierzZalogowanego (zawodnik z bazy albo null), pobierzIPrzedluz, czyAdminRola, klucz.
 * Używany przez: app/api/auth/* i kolejne endpointy nowego API.
 * Uwagi:
 * - Dane zawodnika (rola, imię) zawsze czytamy świeżo z bazy, nie z ciasteczka — zmiana roli
 *   albo zablokowanie konta (role_id = 3) działa od razu, bez wylogowania.
 * - Konto nieaktywne (player_status_id = 2, „Dezaktywuj” w panelu admina) też traci dostęp od razu —
 *   wcześniej dezaktywowany zawodnik dalej korzystał z appki do końca 30-dniowej sesji.
 * - Admin to wyłącznie role_id = 1. Stary ekran logowania dawał admina każdemu, kto miał
 *   „mateusz” w adresie e-mail — tego celowo nie przenosimy.
 * - SESSION_SECRET musi być w .env.local i na Vercelu; bez niego logowanie zwraca błąd.
 */
import { createHmac, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { sql } from "@/lib/db"

export const NAZWA_CIASTECZKA = "vm_sesja"
const DOBA_S = 60 * 60 * 24
const WAZNOSC_S = DOBA_S * 30

export type Zalogowany = {
  id: string
  full_name: string | null
  email: string | null
  phone: string | null
  role_id: number | null
  admin: boolean
  /** Hasło tymczasowe od admina — AppShell zasłania ekran, dopóki zawodnik go nie zmieni. */
  zmien_haslo: boolean
}

export function czyAdminRola(roleId: number | null | undefined) {
  return roleId === 1
}

/** Klucz podpisów. Używa go też link kalendarza (lib/kalendarz-meczow.ts), z własnym przedrostkiem. */
export function klucz(): string {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 32) throw new Error("Brak SESSION_SECRET (min. 32 znaki) w zmiennych środowiskowych.")
  return s
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url")
const podpis = (dane: string, odcisk: string) => createHmac("sha256", klucz()).update(`${dane}.${odcisk}`).digest()

export function utworzTokenSesji(idGracza: string, odcisk: string, teraz = Date.now()): string {
  const dane = b64(JSON.stringify({ id: idGracza, exp: Math.floor(teraz / 1000) + WAZNOSC_S }))
  return `${dane}.${b64(podpis(dane, odcisk))}`
}

/** Treść niewygasłego tokenu, jeszcze BEZ sprawdzenia podpisu (do tego potrzebny odcisk z bazy). */
function odczytajToken(token: string | undefined | null, teraz = Date.now()): { id: string; exp: number } | null {
  const dane = token?.split(".")[0]
  if (!dane) return null
  try {
    const { id, exp } = JSON.parse(Buffer.from(dane, "base64url").toString("utf8")) as { id?: unknown; exp?: unknown }
    if (typeof id !== "string" || typeof exp !== "number" || exp * 1000 < teraz) return null
    return { id, exp }
  } catch {
    return null
  }
}

/** Czy podpis tokenu zgadza się z kluczem i aktualnym odciskiem hasła konta. */
export function poprawnyPodpis(token: string, odcisk: string): boolean {
  const [dane, sig] = token.split(".")
  if (!dane || !sig) return false
  const oczekiwany = podpis(dane, odcisk)
  const podany = Buffer.from(sig, "base64url")
  // Porównanie w stałym czasie — zwykłe === zdradzałoby po czasie odpowiedzi, ile bajtów się zgadza.
  return podany.length === oczekiwany.length && timingSafeEqual(podany, oczekiwany)
}

/** Ustawia świeże ciasteczko sesji. Wołać po zalogowaniu i po zmianie własnego hasła (stare sesje gasną). */
export async function ustawSesje(idGracza: string, odcisk?: string) {
  // `odcisk` podaje logowanie: pobrany przed sprawdzeniem hasła. Gdy admin zresetuje je w tej samej chwili,
  // sesja od razu nie pasuje, zamiast działać dalej po zalogowaniu starym hasłem.
  const [o] = odcisk !== undefined ? [{ odcisk }] : await sql<{ odcisk: string }[]>`select md5(coalesce(password, '')) as odcisk from players where id = ${idGracza}`
  if (!o) throw new Error("Brak konta dla sesji.")
  const c = await cookies()
  c.set(NAZWA_CIASTECZKA, utworzTokenSesji(idGracza, o.odcisk), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: WAZNOSC_S,
  })
}

export async function usunSesje() {
  const c = await cookies()
  c.delete(NAZWA_CIASTECZKA)
}

async function sprawdzSesje(): Promise<{ gracz: Zalogowany; odcisk: string; exp: number } | null> {
  const c = await cookies()
  const token = c.get(NAZWA_CIASTECZKA)?.value
  const tresc = odczytajToken(token)
  if (!token || !tresc) return null
  // Bez select * — kolumna password ma nigdy nie opuszczać bazy; wychodzi tylko jej md5 do podpisu.
  const [w] = await sql<(Omit<Zalogowany, "admin"> & { status: number | null; odcisk: string })[]>`
    select id, full_name, email, phone, role_id, must_change_password as zmien_haslo,
      player_status_id as status, md5(coalesce(password, '')) as odcisk
    from players where id = ${tresc.id}
  `
  if (!w || !poprawnyPodpis(token, w.odcisk) || w.role_id === 3 || w.status === 2 || w.status === 3) return null
  const { status: _status, odcisk, ...g } = w
  return { gracz: { ...g, admin: czyAdminRola(g.role_id) }, odcisk, exp: tresc.exp }
}

/** Zalogowany zawodnik (świeżo z bazy) albo null, gdy brak sesji, wygasła albo konto nieaktywne. */
export async function pobierzZalogowanego(): Promise<Zalogowany | null> {
  return (await sprawdzSesje())?.gracz ?? null
}

/** Jak wyżej, a ciasteczko starsze niż doba wymienia na świeże. Tylko w route handlerze, bo strona nie może ustawić ciasteczka. */
export async function pobierzIPrzedluz(): Promise<Zalogowany | null> {
  const s = await sprawdzSesje()
  if (s && s.exp - Date.now() / 1000 < WAZNOSC_S - DOBA_S) await ustawSesje(s.gracz.id, s.odcisk)
  return s?.gracz ?? null
}
