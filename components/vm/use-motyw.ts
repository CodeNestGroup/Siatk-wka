"use client"

/**
 * useMotyw — odczyt i zmiana motywu nowego wyglądu
 *
 * Co to jest: hook do przełącznika „Jasny / Ciemny / Według systemu” i hook, który trzyma motyw w zgodzie z telefonem.
 * Eksportuje: typ WyborMotywu, hook useMotyw() → { wybor, ciemny, ustaw }, hook useMotywSystemu().
 * Używany przez: ustawienia wyglądu (app/ustawienia/ustawienia-ekran.tsx); useMotywSystemu na każdym ekranie
 * (app-shell.tsx, rama-goscia.tsx).
 * Uwagi: atrybut `data-motyw` na <html> ustawia najpierw skrypt z motyw-skrypt.ts (przed
 * Reactem); hooki tylko go zmieniają. Przy wyborze „system” appka przełącza się razem z telefonem
 * (np. tryb nocny o zmroku). Kiedyś działało to tylko na ekranie Ustawień, a gdzie indziej dopiero po odświeżeniu.
 */
import { useCallback, useEffect, useState } from "react"
import { KLUCZ_MOTYWU } from "./motyw-skrypt"

export type WyborMotywu = "light" | "dark" | "system"

function systemCiemny() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
}

/** Bez zapisu i bez dostępu do localStorage (tryb prywatny) obowiązuje motyw systemu. */
function zapisanyWybor(): WyborMotywu {
  try {
    const v = localStorage.getItem(KLUCZ_MOTYWU)
    if (v === "dark" || v === "system" || v === "light") return v
  } catch {}
  return "system"
}

function zastosuj(wybor: WyborMotywu) {
  const ciemny = wybor === "dark" || (wybor === "system" && systemCiemny())
  document.documentElement.setAttribute("data-motyw", ciemny ? "dark" : "light")
  return ciemny
}

/** Appka z ekranu głównego bywa otwarta cały dzień, a skrypt z <head> działa tylko przy wczytaniu strony. */
export function useMotywSystemu() {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const zmiana = () => void zastosuj(zapisanyWybor())
    mq.addEventListener("change", zmiana)
    return () => mq.removeEventListener("change", zmiana)
  }, [])
}

export function useMotyw() {
  const [wybor, setWybor] = useState<WyborMotywu>("light")
  const [ciemny, setCiemny] = useState(false)

  useEffect(() => {
    const zapisany = zapisanyWybor()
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
