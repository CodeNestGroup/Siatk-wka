"use client"
/**
 * Co to jest: zmieniające się hasło (karuzela napisów) w nakładce otwierającej /o-aplikacji.
 * Eksportuje: HasloKaruzela() — h1 nakładki.
 * Robi: co 5 s słowa bieżącego hasła płynnie gasną z rozmyciem, a następne wchodzi słowo po słowie
 *   (przejścia w strona.css, .os-karuzela*). Pierwsze hasło wchodzi przy wczytaniu strony animacją.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Wszystkie hasła leżą w jednej komórce siatki, więc napis nie skacze w pionie, gdy następne
 *   hasło ma inną liczbę linii.
 * - Zmiana staje, gdy nakładki nie widać (przewinięta) albo karta jest w tle; przy „ogranicz ruch”
 *   zostaje samo pierwsze hasło.
 * - Czytnik ekranu dostaje tylko pierwsze hasło (stały h1, bez aria-live), żeby nie ogłaszał każdej zmiany.
 */
import { useEffect, useRef, useState } from "react"
import type { CSSProperties, ReactNode } from "react"

// [początek, wyróżniony koniec z żółtą kreską]
const HASLA: [string, string][] = [
  ["Aplikacja do prowadzenia", "grupy siatkarskiej."],
  ["Wszystkie Twoje mecze", "w jednym miejscu."],
  ["Skład na piątek", "zbiera się sam."],
  ["Rezerwa sama wskakuje", "na zwolnione miejsce."],
  ["Składki rozliczone", "bez zeszytu."],
  // Kreator dodaje od razu cały miesiąc meczów z szablonu (KreatorPokaz) — stąd „nie martw się”.
  ["Nie martw się o tworzenie", "kolejnych meczów."],
  ["Wszystko w aplikacji,", "nic w Twojej głowie."],
]
// 5 s, nie 3 — przy 3 s Mateusz uznał, że zmienia się za szybko.
const CO_ILE_MS = 5000

function slowa(tekst: string, od: number): ReactNode[] {
  return tekst.split(" ").flatMap((s, k) => [
    k > 0 ? " " : null,
    <span key={k} className="os-karuzela-slowo" style={{ "--i": od + k } as CSSProperties}>
      {s}
    </span>,
  ])
}

export function HasloKaruzela() {
  const [aktywne, setAktywne] = useState(0)
  const ref = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let widac = true
    let licznik: number | undefined
    const planuj = () => {
      window.clearTimeout(licznik)
      if (!widac || document.hidden) return
      licznik = window.setTimeout(() => {
        setAktywne((i) => (i + 1) % HASLA.length)
        planuj()
      }, CO_ILE_MS)
    }
    const obserwator = new IntersectionObserver(([w]) => {
      widac = w.isIntersecting
      planuj()
    }, { threshold: 0.5 })
    obserwator.observe(el)
    document.addEventListener("visibilitychange", planuj)
    return () => {
      window.clearTimeout(licznik)
      obserwator.disconnect()
      document.removeEventListener("visibilitychange", planuj)
    }
  }, [])

  return (
    <h1 id="h-start" ref={ref} className="os-hero-napis os-karuzela">
      <span className="of-sr">{HASLA[0].join(" ")}</span>
      {HASLA.map(([poczatek, koniec], k) => {
        const n = poczatek.split(" ").length
        return (
          <span
            key={k}
            aria-hidden="true"
            className={k === 0 ? "os-karuzela-haslo os-karuzela-pierwsze" : "os-karuzela-haslo"}
            data-aktywne={k === aktywne ? "" : undefined}
            style={{ "--n": n + koniec.split(" ").length } as CSSProperties}
          >
            {slowa(poczatek, 0)} <span className="os-hero-sam">{slowa(koniec, n)}</span>
          </span>
        )
      })}
    </h1>
  )
}
