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
 * Uwagi: stare ekrany dalej używają `volley_user` w localStorage — obie sesje są niezależne,
 * dopóki stare ekrany nie znikną. `wczytano` odróżnia „jeszcze nie sprawdzono” od „brak sesji”,
 * żeby nie przekierowywać na logowanie przy pierwszym renderze.
 */
import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"

export type SesjaGracza = {
  id: string
  full_name?: string | null
  name?: string | null
  email?: string | null
  phone?: string | null
  role?: string | null
  role_id?: number | null
  admin?: boolean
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

export function useSesja() {
  const router = useRouter()
  const [gracz, setGracz] = useState<SesjaGracza | null>(null)
  const [wczytano, setWczytano] = useState(false)

  const odswiez = useCallback(async () => {
    try {
      const r = await fetch("/api/auth/ja", { cache: "no-store", credentials: "same-origin" })
      const dane = (await r.json().catch(() => null)) as { zawodnik?: SesjaGracza | null } | null
      setGracz(r.ok ? dane?.zawodnik ?? null : null)
    } catch {
      setGracz(null)
    } finally {
      setWczytano(true)
    }
  }, [])

  useEffect(() => {
    void odswiez()
    // Po zmianie profilu w Ustawieniach nagłówek (imię, inicjały) ma się odświeżyć bez przeładowania.
    const naZmiane = () => void odswiez()
    window.addEventListener(ZDARZENIE_SESJI, naZmiane)
    return () => window.removeEventListener(ZDARZENIE_SESJI, naZmiane)
  }, [odswiez])

  const wyloguj = useCallback(async () => {
    try {
      await fetch("/api/auth/wyloguj", { method: "POST", credentials: "same-origin" })
    } catch {
      // brak sieci — ciasteczko zostanie, ale i tak przechodzimy do logowania
    }
    setGracz(null)
    router.push("/logowanie")
    router.refresh()
  }, [router])

  return { gracz, wczytano, wyloguj, odswiez }
}
