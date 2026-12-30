/**
 * useSwiezeDane — stan ekranu, który przyjmuje nowe dane z serwera
 *
 * Co to jest: useState dla danych z page.tsx. Ekran zmienia je sam po zapisie (odpowiedź API), ale po
 *   router.refresh() z components/vm/siec.tsx przychodzą nowe propsy i wtedy wygrywa serwer.
 * Eksportuje: useSwiezeDane(zSerwera) — [dane, setDane] jak useState.
 * Używany przez: ekrany z danymi w stanie (finanse, ogłoszenia, panel admina).
 * Uwagi: zwykły useState bierze propsy tylko przy pierwszym renderze, więc appka wyjęta z tła
 *   pokazywała odwołany mecz jako aktualny. Szkice formularzy trzymamy osobno, dlatego nie przepadają.
 */
import { useState } from "react"

export function useSwiezeDane<T>(zSerwera: T) {
  const [dane, setDane] = useState(zSerwera)
  const [ostatnie, setOstatnie] = useState(zSerwera)
  if (ostatnie !== zSerwera) {
    setOstatnie(zSerwera)
    setDane(zSerwera)
  }
  return [dane, setDane] as const
}
