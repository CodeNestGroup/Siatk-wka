"use client"

/**
 * „Wstecz” zamyka okno zamiast opuszczać ekran
 *
 * Co to jest: na telefonie okna na cały ekran wyglądają jak osobne strony, więc gest „wstecz” (na iPhonie
 * przesunięcie od krawędzi) ma je zamknąć. Wcześniej wyrzucał z ekranu i kasował np. dane wpisane w kreatorze meczu.
 * Eksportuje: useWstecz(otwarte, zamknij, { ekran?, adres? }).
 *   ekran = media query, gdy okno zajmuje cały ekran tylko na telefonie;
 *   adres = parametr otwartego okna, np. ["mecz", id]: jest w adresie, dopóki okno jest otwarte.
 * Używany przez: app/pulpit/pulpit-ekran.tsx, app/admin/mecze/mecze-admina-ekran.tsx, components/vm/karta-zawodnika.tsx.
 * Uwagi:
 * - Każde otwarte okno ma jeden wpis w historii. „Wstecz” zamyka to na wierzchu.
 * - Wpisy wyrównujemy chwilę po zmianie, a nie od razu: gdy jedno okno zastępuje drugie (kreator → szczegóły nowego
 *   meczu), historia się nie zmienia. Cofnięcie od razu zamykało to drugie okno.
 * - `zamknij` może tylko zapytać („Przerwać dodawanie meczu?”): okno zostaje, więc jego wpis wraca.
 * - Liczby wpisów nie trzymamy w history.state, bo router.refresh() kasuje stamtąd obce pola.
 * - Ogłoszenia zawodnika obsługują „wstecz” same (app/ogloszenia/ogloszenia-ekran.tsx).
 */
import { useEffect, useRef } from "react"

type Adres = readonly [parametr: string, wartosc: string]
type OknoNaStosie = { zamknij: () => void; adres?: Adres }

const stos: OknoNaStosie[] = []
let wpisy = 0
let sciezka = ""
let naszeCofniecie = false
let czeka: number | undefined

const zParametrem = (adres: Adres, wlacz: boolean) => {
  const url = new URL(window.location.href)
  if (wlacz) url.searchParams.set(...adres)
  else url.searchParams.delete(adres[0])
  return url.pathname + url.search + url.hash
}

function wyrownaj() {
  czeka = undefined
  // Przejście na inny ekran: tamte wpisy zostały za nami.
  if (window.location.pathname !== sciezka) { wpisy = 0; naszeCofniecie = false; sciezka = window.location.pathname }
  if (naszeCofniecie) return // dokończy popstate
  if (wpisy > stos.length) {
    naszeCofniecie = true
    const ile = wpisy - stos.length
    wpisy = stos.length
    window.history.go(-ile)
    return
  }
  while (wpisy < stos.length) {
    const { adres } = stos[wpisy]
    // history.state w środku: bez pól Nexta jego router przeładowałby stronę.
    if (adres) window.history.replaceState(window.history.state, "", zParametrem(adres, false))
    window.history.pushState(window.history.state, "", adres ? zParametrem(adres, true) : undefined)
    wpisy++
  }
}
const wyrownajZaChwile = () => { czeka ??= window.setTimeout(wyrownaj) }

function naWstecz() {
  if (naszeCofniecie) naszeCofniecie = false
  else if (wpisy > 0 && window.location.pathname === sciezka) {
    wpisy--
    stos.at(-1)?.zamknij()
  }
  wyrownajZaChwile()
}

export function useWstecz(otwarte: boolean, zamknij: () => void, { ekran, adres }: { ekran?: string; adres?: Adres } = {}) {
  const teraz = useRef({ zamknij, adres })
  useEffect(() => { teraz.current = { zamknij, adres } })
  useEffect(() => {
    if (!otwarte || (ekran && !window.matchMedia(ekran).matches)) return
    const okno: OknoNaStosie = { zamknij: () => teraz.current.zamknij(), adres: teraz.current.adres }
    window.addEventListener("popstate", naWstecz) // ta sama funkcja, więc się nie dubluje
    stos.push(okno)
    wyrownajZaChwile()
    return () => {
      stos.splice(stos.indexOf(okno), 1)
      wyrownajZaChwile()
    }
  }, [otwarte, ekran])
}
