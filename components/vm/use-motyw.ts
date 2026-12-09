"use client"

/**
 * useMotyw — odczyt i zmiana motywu nowego wyglądu
 *
 * Co to jest: hook do przełącznika „Jasny / Ciemny / Według systemu”.
 * Eksportuje: typ WyborMotywu, hook useMotyw() → { wybor, ciemny, ustaw }.
 * Używany przez: ustawienia wyglądu (app/ustawienia/ustawienia-ekran.tsx).
 * Uwagi: atrybut `data-motyw` na <html> ustawia najpierw skrypt z motyw-skrypt.ts (przed
 * Reactem); hook tylko go zmienia i przy wyborze „system” nasłuchuje zmiany motywu
 * w systemie, żeby appka przełączała się razem z telefonem (np. tryb nocny o zmroku).
 */
import { useCallback, useEffect, useState } from "react"
import { KLUCZ_MOTYWU } from "./motyw-skrypt"

export type WyborMotywu = "light" | "dark" | "system"

function systemCiemny() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
}

function zastosuj(wybor: WyborMotywu) {
  const ciemny = wybor === "dark" || (wybor === "system" && systemCiemny())
  document.documentElement.setAttribute("data-motyw", ciemny ? "dark" : "light")
  return ciemny
}

export function useMotyw() {
  const [wybor, setWybor] = useState<WyborMotywu>("light")
  const [ciemny, setCiemny] = useState(false)

  useEffect(() => {
    let zapisany: WyborMotywu = "system"
    try {
      const v = localStorage.getItem(KLUCZ_MOTYWU)
      if (v === "dark" || v === "system" || v === "light") zapisany = v
    } catch {
      // brak dostępu do localStorage (tryb prywatny) — zostaje motyw systemu
    }
    setWybor(zapisany)
    setCiemny(zastosuj(zapisany))
  }, [])

  useEffect(() => {
    if (wybor !== "system") return
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const zmiana = () => setCiemny(zastosuj("system"))
    mq.addEventListener("change", zmiana)
    return () => mq.removeEventListener("change", zmiana)
  }, [wybor])

  const ustaw = useCallback((nowy: WyborMotywu) => {
    try {
      localStorage.setItem(KLUCZ_MOTYWU, nowy)
    } catch {
      // nie da się zapamiętać — motyw zmieni się tylko do odświeżenia strony
    }
    setWybor(nowy)
    setCiemny(zastosuj(nowy))
  }, [])

  return { wybor, ciemny, ustaw }
}
