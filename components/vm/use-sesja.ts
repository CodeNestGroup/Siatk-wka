"use client"

/**
 * useSesja — zalogowany zawodnik dla nowego wyglądu (wersja przejściowa)
 *
 * Co to jest: odczyt sesji z localStorage (`volley_user`), tak jak robią to dziś stare ekrany,
 * plus helpery do nazwy, inicjałów i sprawdzania admina.
 * Eksportuje: typ SesjaGracza, useSesja() → { gracz, wczytano, wyloguj }, nazwaGracza,
 * inicjaly, czyAdmin.
 * Używany przez: components/vm/app-shell.tsx (menu konta), nowe ekrany.
 * Uwagi: to tymczasowe — w kroku z logowaniem sesja przejdzie do ciasteczka httpOnly na
 * serwerze, a ten hook będzie pytał API zamiast localStorage. Reszta kodu korzysta tylko
 * z tego hooka, więc ta zmiana nie dotknie ekranów. `wczytano` odróżnia „jeszcze nie
 * sprawdzono” od „brak sesji”, żeby nie przekierowywać na logowanie przy pierwszym renderze.
 */
import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"

export type SesjaGracza = {
  id: string
  full_name?: string | null
  name?: string | null
  email?: string | null
  role?: string | null
  is_admin?: boolean | null
  role_id?: number | null
}

const KLUCZ_SESJI = "volley_user"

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

// Ta sama reguła co w starych ekranach (patrz CLAUDE.md) — dopóki admin nie jest sprawdzany
// na serwerze, to tylko decyzja, co pokazać w interfejsie, a nie zabezpieczenie.
export function czyAdmin(g: SesjaGracza | null | undefined): boolean {
  return !!g && (g.role === "admin" || !!g.is_admin || g.role_id === 1)
}

export function useSesja() {
  const router = useRouter()
  const [gracz, setGracz] = useState<SesjaGracza | null>(null)
  const [wczytano, setWczytano] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KLUCZ_SESJI)
      setGracz(raw ? (JSON.parse(raw) as SesjaGracza) : null)
    } catch {
      setGracz(null)
    }
    setWczytano(true)
  }, [])

  const wyloguj = useCallback(() => {
    try {
      localStorage.removeItem(KLUCZ_SESJI)
    } catch {
      // brak dostępu do localStorage — i tak przechodzimy do logowania
    }
    setGracz(null)
    router.push("/login")
  }, [router])

  return { gracz, wczytano, wyloguj }
}
