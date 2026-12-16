"use client"

/**
 * Ruch strony /o-aplikacji: przechodzenie sekcja po sekcji, wejścia sekcji i szyna z kropkami
 *
 * Co to jest: niewidoczny komponent, który na czas pobytu na stronie:
 *   - wymusza jasny motyw (html[data-motyw="light"]) — wstawiony prawdziwy bilet z appki (.vm) ma tokeny
 *     zależne od motywu i u kogoś z ciemnym motywem zrobiłby się ciemny; przy wyjściu przywraca poprzedni,
 *   - włącza Lenis + Snap w trybie „lock”: jeden ruch kółkiem/trackpadem = płynny przejazd do następnej
 *     sekcji [data-sekcja]. Klawiatura, pasek przewijania i Ctrl+F działają normalnie (to nie przechwytuje
 *     przewijania na stałe, tylko dociąga po zakończonym geście),
 *   - oznacza obserwowane sekcje [data-czeka], a gdy wejdą na ekran, zamienia to na [data-widac]
 *     (CSS chowa treść tylko przy [data-czeka] — sekcja, której skrypt nie zna, np. dodana później przy
 *     odświeżaniu na żywo, nigdy nie zostaje pusta; tak „zniknęła” połowa strony z kreatorem),
 *   - ustawia aria-current na linku szyny [data-szyna] przy sekcji, która jest na środku ekranu.
 * Eksportuje: RuchStrony().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Przy „ogranicz ruch” nie ma Lenisa ani wejść (html bez data-os-ruch), zostaje natywne przewijanie
 *   z łagodnym scroll-snap w CSS.
 * - Na dotyku Snap sam ignoruje touchmove — telefon na razie poza zakresem tej strony.
 * - Każda sekcja ma min. 100svh i nie jest wyższa od ekranu, inaczej „lock” przeskoczyłby jej dół.
 *   Wyjątek to sekcja [data-kroki] (kreator meczu): przyciągają jej znaczniki [data-krok], co ekran.
 * - Wejście sekcji: górna krawędź mija 70% wysokości ekranu (rootMargin, nie threshold — wysoka sekcja
 *   kreatora nigdy nie byłaby widoczna w 30%).
 */
import { useEffect } from "react"

export function RuchStrony() {
  useEffect(() => {
    const html = document.documentElement
    const motyw = html.dataset.motyw
    html.dataset.motyw = "light"

    const sekcje = [...document.querySelectorAll<HTMLElement>("[data-sekcja]")]
    const linki = [...document.querySelectorAll<HTMLAnchorElement>("[data-szyna] a")]
    const ogranicz = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!ogranicz) html.dataset.osRuch = "1"

    const wejscia = new IntersectionObserver(
      (wpisy) => {
        for (const w of wpisy) {
          if (!w.isIntersecting) continue
          w.target.removeAttribute("data-czeka")
          w.target.setAttribute("data-widac", "")
          wejscia.unobserve(w.target)
        }
      },
      { rootMargin: "0px 0px -30% 0px" },
    )
    // Pasek w połowie wysokości ekranu: aktywna jest sekcja, która go przecina.
    const aktywna = new IntersectionObserver(
      (wpisy) => {
        for (const w of wpisy) {
          if (!w.isIntersecting) continue
          const cel = "#" + w.target.id
          for (const a of linki) {
            if (a.getAttribute("href") === cel) a.setAttribute("aria-current", "true")
            else a.removeAttribute("aria-current")
          }
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    )
    for (const s of sekcje) {
      if (!ogranicz && !s.hasAttribute("data-widac")) {
        s.setAttribute("data-czeka", "")
        wejscia.observe(s)
      }
      aktywna.observe(s)
    }

    let anulowano = false
    let klatka = 0
    let sprzatnij = () => {}
    if (!ogranicz) {
      Promise.all([import("lenis"), import("lenis/snap")]).then(([{ default: Lenis }, { default: Snap }]) => {
        if (anulowano) return
        const lenis = new Lenis({ lerp: 0.1, anchors: true })
        const snap = new Snap(lenis, {
          type: "lock",
          // Domyślnie Snap dociąga tylko w zasięgu 50% ekranu — krótki ruch kółkiem (100–200 px)
          // nie przenosiłby wtedy do następnej sekcji. Cały ekran = zawsze do sąsiedniej.
          distanceThreshold: "100%",
          duration: 0.95,
          easing: (t) => 1 - Math.pow(1 - t, 4),
          debounce: 120,
        })
        const cele = [...document.querySelectorAll<HTMLElement>("[data-sekcja]:not([data-kroki]), [data-krok]")]
        snap.addElements(cele, { align: "start" })
        const krok = (t: number) => {
          lenis.raf(t)
          klatka = requestAnimationFrame(krok)
        }
        klatka = requestAnimationFrame(krok)
        sprzatnij = () => {
          snap.destroy()
          lenis.destroy()
        }
      })
    }

    return () => {
      anulowano = true
      cancelAnimationFrame(klatka)
      sprzatnij()
      wejscia.disconnect()
      for (const s of sekcje) s.removeAttribute("data-czeka")
      aktywna.disconnect()
      delete html.dataset.osRuch
      if (motyw === undefined) delete html.dataset.motyw
      else html.dataset.motyw = motyw
    }
  }, [])

  return null
}
