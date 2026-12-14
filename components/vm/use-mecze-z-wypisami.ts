"use client"

/**
 * useMeczeZWypisami — lista meczów na pulpicie i w ogłoszeniach.
 * Po przekroczeniu terminu z bazy zamyka wypisy także na otwartym ekranie.
 * Jeden zegar dla całej listy, bez odpytywania API. Ostatecznie decyduje serwer.
 */
import { useEffect, useState } from "react"
import type { MeczPulpitu } from "@/lib/mecze"

export function useMeczeZWypisami(poczatkowe: MeczPulpitu[], roznica: number) {
  const [mecze, setMecze] = useState(poczatkowe)

  useEffect(() => {
    let termin = Infinity
    for (const m of mecze) {
      if (!m.wypisZamkniety && !m.odwolany && !m.rozliczony) termin = Math.min(termin, m.wypisDoMs)
    }
    if (!Number.isFinite(termin)) return

    let zegar: number
    function sprawdz() {
      const teraz = Date.now() + roznica
      if (teraz <= termin) {
        // W samym momencie granicznym wypis jest dozwolony. setTimeout ma limit ok. 25 dni.
        zegar = window.setTimeout(sprawdz, Math.min(termin - teraz + 1, 2_147_483_647))
        return
      }
      setMecze((lista) => lista.map((m) =>
        !m.wypisZamkniety && teraz > m.wypisDoMs ? { ...m, wypisZamkniety: true } : m
      ))
    }
    sprawdz()
    return () => window.clearTimeout(zegar)
  }, [mecze, roznica])

  return [mecze, setMecze] as const
}
