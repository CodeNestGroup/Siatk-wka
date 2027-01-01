"use client"

/**
 * useSesja — zalogowany zawodnik w nowym wyglądzie
 *
 * Co to jest: hook, który pyta serwer (GET /api/auth/ja), kto jest zalogowany. Sesja siedzi
 * w ciasteczku httpOnly (lib/sesja.ts), więc przeglądarka nie ma do niej dostępu z JavaScriptu
 * i nie da się jej podmienić w localStorage, jak w starej wersji.
 * Eksportuje: typ SesjaGracza, useSesja() → { gracz, wczytano, wyloguj, odswiez }, nazwaGracza,
 * inicjaly, czyAdmin.
 * Używany przez: components/vm/app-shell.tsx (menu konta), nowe ekrany.
 * Uwagi: dane sesji są pamiętane w module między stronami (patrz pamiecSesji). `wczytano` odróżnia
 * „jeszcze nie sprawdzono” od „brak sesji”,
 * żeby nie przekierowywać na logowanie przy pierwszym renderze. Wylogowanie wyłącza też powiadomienia
 * na tym urządzeniu (lib/push.ts); po ponownym zalogowaniu włącza się je w Ustawieniach.
 */
import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { odnowPush, wylaczPushPrzyWylogowaniu } from "@/lib/push"

export type SesjaGracza = {
  id: string
  full_name?: string | null
  name?: string | null
  email?: string | null
  phone?: string | null
  role?: string | null
  role_id?: number | null
  admin?: boolean
  /** Hasło tymczasowe od admina — AppShell pokazuje WymusZmianeHasla. */
  zmien_haslo?: boolean
}

export function nazwaGracza(g: SesjaGracza | null | undefined): string {
  return g?.full_name?.trim() || g?.name?.trim() || g?.email || "Zawodnik"
}

export function inicjaly(nazwa: string): string {
  return (
    nazwa
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  )
}

// Tylko do decyzji, co pokazać w interfejsie. Prawdziwe sprawdzenie robi serwer w każdym endpoincie.
export function czyAdmin(g: SesjaGracza | null | undefined): boolean {
  return !!g && (g.admin === true || g.role === "admin" || g.role_id === 1)
}

/** Zdarzenie okna: „dane zalogowanego się zmieniły” — wysyła je ekran Ustawień po zapisie profilu. */
export const ZDARZENIE_SESJI = "vm-sesja"

// Pamięć sesji w module: AppShell montuje się od nowa na każdej stronie, więc bez niej nagłówek
// przez chwilę był pusty (czekał na /api/auth/ja). Teraz od razu pokazuje ostatnie dane,
// a /api/auth/ja odświeża je w tle. undefined = jeszcze nic nie wczytano w tej karcie.
let pamiecSesji: SesjaGracza | null | undefined
// Komu przypisaliśmy już powiadomienia tego urządzenia (raz na otwarcie appki, patrz odnowPush).
let pushDla: string | null = null
// Odpowiedź na pytanie z ?przedluz może przynieść świeże ciasteczko. Wylogowanie przerywa takie pytania
// i nie wpuszcza nowych, dopóki trwa, bo spóźniona odpowiedź zalogowałaby z powrotem.
let pytania = new AbortController()

export function useSesja() {
  const router = useRouter()
  const [gracz, setGraczStan] = useState<SesjaGracza | null>(pamiecSesji ?? null)
  const [wczytano, setWczytano] = useState(pamiecSesji !== undefined)
  const setGracz = useCallback((g: SesjaGracza | null) => {
    pamiecSesji = g
    setGraczStan(g)
  }, [])

  const odswiez = useCallback(async () => {
    try {
      const r = await fetch("/api/auth/ja?przedluz=1", { cache: "no-store", credentials: "same-origin", signal: pytania.signal })
      const dane = (await r.json().catch(() => null)) as { zawodnik?: SesjaGracza | null } | null
      // Tylko 401 znaczy „brak sesji”. Przy błędzie serwera albo braku zasięgu zostaje to, co wiemy,
      // bo nagłówek pokazywał zalogowanemu „Zaloguj się”.
      if (r.ok) {
        const z = dane?.zawodnik ?? null
        setGracz(z)
        setWczytano(true)
        if (z && pushDla !== z.id) {
          pushDla = z.id
          void odnowPush().catch(() => {})
        }
      }
      else if (r.status === 401) {
        setGracz(null)
        setWczytano(true)
      }
    } catch {
      // Brak sieci — jak wyżej. „Wczytano” też zostaje, bo appka otwarta bez zasięgu proponowała zalogowanemu
      // „Zaloguj się”, a to i tak nie mogło się udać.
    }
  }, [setGracz])

  useEffect(() => {
    void odswiez()
    // Po zmianie profilu w Ustawieniach nagłówek (imię, inicjały) ma się odświeżyć bez przeładowania.
    const naZmiane = () => void odswiez()
    window.addEventListener(ZDARZENIE_SESJI, naZmiane)
    window.addEventListener("online", naZmiane)
    return () => {
      window.removeEventListener(ZDARZENIE_SESJI, naZmiane)
      window.removeEventListener("online", naZmiane)
    }
  }, [odswiez])

  // false = nie udało się i konto jest dalej zalogowane. Ciasteczko httpOnly może skasować tylko serwer,
  // a przejście do logowania mimo błędu udawało wylogowanie.
  const wyloguj = useCallback(async (): Promise<boolean> => {
    if (!navigator.onLine) return false
    await wylaczPushPrzyWylogowaniu()
    pytania.abort()
    const r = await fetch("/api/auth/wyloguj", { method: "POST", credentials: "same-origin" }).catch(() => null)
    pytania = new AbortController()
    if (!r?.ok) return false
    pushDla = null
    // Zapisane kopie stron (public/sw.js) zawierają dane tego konta, a telefon może trafić do kogoś innego.
    // „-shell-” to same obrazy i ekran bez internetu, więc zostaje.
    if ("caches" in window) await caches.keys().then((k) => Promise.all(k.filter((n) => !n.includes("-shell-")).map((n) => caches.delete(n)))).catch(() => {})
    setGracz(null)
    router.push("/logowanie")
    router.refresh()
    return true
  }, [router, setGracz])

  return { gracz, wczytano, wyloguj, odswiez }
}
