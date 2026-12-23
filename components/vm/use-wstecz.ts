"use client"

/**
 * „Wstecz” zamyka okno zamiast opuszczać ekran
 *
 * Co to jest: na telefonie okna na cały ekran wyglądają jak osobne strony, więc gest „wstecz” (na iPhonie
 * przesunięcie od krawędzi) ma je zamknąć. Wcześniej wyrzucał z ekranu i kasował np. dane wpisane w kreatorze meczu.
 * Eksportuje: useWstecz(otwarte, zamknij, ekran?). `ekran` = media query, gdy okno zajmuje cały ekran tylko na telefonie.
 * Używany przez: app/admin/mecze/mecze-admina-ekran.tsx, components/vm/karta-zawodnika.tsx.
 * Uwagi:
 * - Otwarcie dokłada wpis do historii z tym samym adresem, zamknięcie przyciskiem go zdejmuje.
 * - `zamknij` może tylko zapytać („Przerwać dodawanie meczu?”): okno zostaje, więc wpis wraca i pilnuje dalej.
 * - Nie używać w dwóch otwartych naraz oknach: „wstecz” zamknęłoby oba.
 * - Mecze i ogłoszenia zawodnika mają otwartą pozycję w adresie i obsługują „wstecz” same.
 */
import { useEffect, useRef } from "react"

export function useWstecz(otwarte: boolean, zamknij: () => void, ekran?: string) {
  const zamknijRef = useRef(zamknij)
  useEffect(() => { zamknijRef.current = zamknij })
  useEffect(() => {
    if (!otwarte || (ekran && !window.matchMedia(ekran).matches)) return
    let wpis = false
    const dodaj = () => {
      // history.state w środku: bez pól Nexta jego router przeładowałby stronę.
      window.history.pushState({ ...window.history.state, vmOkno: true }, "")
      wpis = true
    }
    // Po chwili, bo w trybie dev React uruchamia efekt przy montowaniu dwa razy.
    let czeka = window.setTimeout(dodaj)
    const naWstecz = () => {
      wpis = false
      zamknijRef.current()
      czeka = window.setTimeout(dodaj)
    }
    window.addEventListener("popstate", naWstecz)
    return () => {
      window.clearTimeout(czeka)
      window.removeEventListener("popstate", naWstecz)
      // Przejście na inny ekran ma już własny wpis bez vmOkno, wtedy nie cofamy.
      if (wpis && window.history.state?.vmOkno) window.history.back()
    }
  }, [otwarte, ekran])
}
