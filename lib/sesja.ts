/**
 * Sesja zalogowanego zawodnika (nowa wersja appki) — podpisane ciasteczko httpOnly
 *
 * Co to jest: tworzenie, sprawdzanie i kasowanie sesji po stronie serwera. Ciasteczko `vm_sesja`
 * zawiera tylko id zawodnika i datę wygaśnięcia, podpisane HMAC-SHA256 kluczem SESSION_SECRET.
 * JavaScript w przeglądarce go nie odczyta (httpOnly), a bez klucza nie da się go podrobić.
 * Eksportuje: NAZWA_CIASTECZKA, utworzTokenSesji, odczytajTokenSesji, ustawSesje, usunSesje,
 * pobierzZalogowanego (zawodnik z bazy albo null), czyAdminRola.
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
const WAZNOSC_S = 60 * 60 * 24 * 30 // 30 dni

export type Zalogowany = {
  id: string
  full_name: string | null
  email: string | null
  phone: string | null
  role_id: number | null
  admin: boolean
}

export function czyAdminRola(roleId: number | null | undefined) {
  return roleId === 1
}

function klucz(): string {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 32) throw new Error("Brak SESSION_SECRET (min. 32 znaki) w zmiennych środowiskowych.")
  return s
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url")
const podpis = (dane: string) => createHmac("sha256", klucz()).update(dane).digest()

export function utworzTokenSesji(idGracza: string, teraz = Date.now()): string {
  const dane = b64(JSON.stringify({ id: idGracza, exp: Math.floor(teraz / 1000) + WAZNOSC_S }))
  return `${dane}.${b64(podpis(dane))}`
}

/** Zwraca id zawodnika z poprawnego, niewygasłego tokenu — albo null. */
export function odczytajTokenSesji(token: string | undefined | null, teraz = Date.now()): string | null {
  if (!token) return null
  const [dane, sig] = token.split(".")
  if (!dane || !sig) return null
  const oczekiwany = podpis(dane)
  const podany = Buffer.from(sig, "base64url")
  // Porównanie w stałym czasie — zwykłe === zdradzałoby po czasie odpowiedzi, ile bajtów się zgadza.
  if (podany.length !== oczekiwany.length || !timingSafeEqual(podany, oczekiwany)) return null
  try {
    const { id, exp } = JSON.parse(Buffer.from(dane, "base64url").toString("utf8")) as { id?: unknown; exp?: unknown }
    if (typeof id !== "string" || typeof exp !== "number" || exp * 1000 < teraz) return null
    return id
  } catch {
    return null
  }
}

export async function ustawSesje(idGracza: string) {
  const c = await cookies()
  c.set(NAZWA_CIASTECZKA, utworzTokenSesji(idGracza), {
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

/** Zalogowany zawodnik (świeżo z bazy) albo null, gdy brak sesji, wygasła albo konto nieaktywne. */
export async function pobierzZalogowanego(): Promise<Zalogowany | null> {
  const c = await cookies()
  const id = odczytajTokenSesji(c.get(NAZWA_CIASTECZKA)?.value)
  if (!id) return null
  // Bez select * — kolumna password ma nigdy nie opuszczać bazy.
  const [w] = await sql<(Omit<Zalogowany, "admin"> & { status: number | null })[]>`
    select id, full_name, email, phone, role_id, player_status_id as status from players where id = ${id}
  `
  if (!w || w.role_id === 3 || w.status === 2) return null
  const { status: _status, ...g } = w
  return { ...g, admin: czyAdminRola(g.role_id) }
}
