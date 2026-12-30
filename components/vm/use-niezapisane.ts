/**
 * useNiezapisane — pytanie przed przejściem na inną zakładkę z niezapisanym formularzem
 *
 * Co to jest: przechwytuje kliknięcia linków appki (dolny pasek, menu, wyszukiwarka), gdy formularz ma zmiany.
 * Eksportuje: useNiezapisane(saZmiany, pytaj) → przejdz(adres). pytaj(adres) ma pokazać okno, a przejdz(adres)
 *   otwiera wybrany ekran po zgodzie.
 * Używany przez: app/admin/ogloszenia, app/admin/mecze.
 * Uwagi: słuchamy na window w fazie capture, bo Link Nexta reaguje dopiero w Reakcie. Bez tego jedno stuknięcie
 *   w zakładkę kasowało napisane ogłoszenie. Nowa karta i linki poza appkę przechodzą bez pytania.
 */
import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { poZamknieciuOkien } from "./use-wstecz"

export function useNiezapisane(saZmiany: boolean, pytaj: (adres: string) => void) {
  const router = useRouter()
  const teraz = useRef(pytaj)
  useEffect(() => { teraz.current = pytaj })
  useEffect(() => {
    if (!saZmiany) return
    const klik = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== window.location.origin) return
      e.preventDefault()
      e.stopPropagation()
      teraz.current(a.pathname + a.search + a.hash)
    }
    window.addEventListener("click", klik, true)
    return () => window.removeEventListener("click", klik, true)
  }, [saZmiany])
  return (adres: string) => poZamknieciuOkien(() => router.push(adres))
}
