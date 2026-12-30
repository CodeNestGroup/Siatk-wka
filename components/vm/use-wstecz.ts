"use client"

/**
 * „Wstecz” zamyka okno zamiast opuszczać ekran
 *
 * Co to jest: na telefonie okna na cały ekran wyglądają jak osobne strony, więc gest „wstecz” (na iPhonie
 * przesunięcie od krawędzi) ma je zamknąć. Wcześniej wyrzucał z ekranu i kasował np. dane wpisane w kreatorze meczu.
 * Eksportuje: useWstecz(otwarte, zamknij, { ekran?, adres? }), poZamknieciuOkien(przejdz).
 *   ekran = media query, gdy okno zajmuje cały ekran tylko na telefonie;
 *   adres = parametr otwartego okna, np. ["mecz", id]: jest w adresie, dopóki okno jest otwarte.
 * Używany przez: Okno (components/vm/ui.tsx) i wszystkie okna z własnym wyglądem, m.in. OknoPotwierdzenia.
 * Uwagi:
 * - Każde otwarte okno ma jeden wpis w historii. „Wstecz” zamyka to na wierzchu.
 * - Wpisy wyrównujemy chwilę po zmianie, a nie od razu: gdy jedno okno zastępuje drugie (kreator → szczegóły nowego
 *   meczu), historia się nie zmienia. Cofnięcie od razu zamykało to drugie okno.
 * - Nowe okno, które niczego nie zastępuje, dostaje wpis od razu, zanim ekran przewinie się na górę. Przeglądarka
 *   pamięta przewinięcie z chwili dodania wpisu, więc powrót ze szczegółów trafiał na początek listy.
 * - `zamknij` może tylko zapytać („Przerwać dodawanie meczu?”): okno zostaje, więc jego wpis wraca.
 * - Wpis pamięta w history.state swój numer (vmOkno): po nim poznajemy przycisk „Dalej” oraz powrót z innego ekranu
 *   na wpis z otwartym oknem. router.refresh() potrafi go skasować, więc jego brak oznacza zwykłe „wstecz”.
 * - Przejście na inny ekran zaraz po zamknięciu okna idzie przez poZamknieciuOkien(). Zamknięcie cofa historię chwilę
 *   później, a cofnięcie w trakcie przejścia by je anulowało: „Odrzuć zmiany” zostawiałoby na starym ekranie.
 * - Ogłoszenia zawodnika obsługują „wstecz” same (app/ogloszenia/ogloszenia-ekran.tsx).
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react"

type Adres = readonly [parametr: string, wartosc: string]
type OknoNaStosie = { zamknij: () => void; adres?: Adres }

const stos: OknoNaStosie[] = []
let wpisy = 0
let sciezka = ""
let naszeCofniecie = false
let czeka: number | undefined
let doPrzejscia: (() => void)[] = []

const numerWpisu = () => Number(window.history.state?.vmOkno) || 0

const zParametrem = (adres: Adres, wlacz: boolean) => {
  const url = new URL(window.location.href)
  if (wlacz) url.searchParams.set(...adres)
  else url.searchParams.delete(adres[0])
  return url.pathname + url.search + url.hash
}

function wyrownaj() {
  czeka = undefined
  // Przejście na inny ekran: tamte wpisy zostały za nami. Powrót na wpis okna (mecz → Zapłać → wstecz): jeśli okno
  // znów jest otwarte, nie dokładamy drugiego wpisu, a jeśli nie, schodzimy z tego wpisu, żeby „wstecz” nie było puste.
  if (window.location.pathname !== sciezka) {
    wpisy = numerWpisu()
    naszeCofniecie = false
    sciezka = window.location.pathname
  }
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
    wpisy++
    window.history.pushState({ ...window.history.state, vmOkno: wpisy }, "", adres ? zParametrem(adres, true) : undefined)
  }
  const przejscia = doPrzejscia
  doPrzejscia = []
  przejscia.forEach((przejdz) => przejdz())
}
const wyrownajZaChwile = () => { czeka ??= window.setTimeout(wyrownaj) }

export function poZamknieciuOkien(przejdz: () => void) {
  doPrzejscia.push(przejdz)
  wyrownajZaChwile()
}

function naWstecz() {
  if (naszeCofniecie) naszeCofniecie = false
  else if (window.location.pathname === sciezka) {
    // „Dalej” wraca na wpis już zamkniętego okna: wyrownaj() po cichu z niego zejdzie.
    if (numerWpisu() > wpisy) wpisy = numerWpisu()
    else if (wpisy > 0) {
      wpisy--
      stos.at(-1)?.zamknij()
    }
  }
  wyrownajZaChwile()
}

export function useWstecz(otwarte: boolean, zamknij: () => void, { ekran, adres }: { ekran?: string; adres?: Adres } = {}) {
  const teraz = useRef({ zamknij, adres })
  const [pasuje, setPasuje] = useState(true)
  useEffect(() => {
    if (!ekran) return
    const m = window.matchMedia(ekran), sprawdz = () => setPasuje(m.matches)
    sprawdz()
    m.addEventListener("change", sprawdz)
    return () => m.removeEventListener("change", sprawdz)
  }, [ekran])
  useLayoutEffect(() => { teraz.current = { zamknij, adres } })
  useLayoutEffect(() => {
    if (!otwarte || !pasuje || (ekran && !window.matchMedia(ekran).matches)) return
    const okno: OknoNaStosie = { zamknij: () => teraz.current.zamknij(), adres: teraz.current.adres }
    window.addEventListener("popstate", naWstecz) // ta sama funkcja, więc się nie dubluje
    stos.push(okno)
    if (czeka === undefined) wyrownaj()
    return () => {
      stos.splice(stos.indexOf(okno), 1)
      wyrownajZaChwile()
    }
  }, [otwarte, ekran, pasuje])
}
