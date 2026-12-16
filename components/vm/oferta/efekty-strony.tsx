"use client"

/**
 * Drobne efekty strony /o-aplikacji: płynne przewijanie, jasny motyw, ugięcie przycisku finału
 *
 * Co to jest: niewidoczny komponent, który:
 *   - włącza Lenis (płynne przewijanie kółkiem, kotwice z zapasem na pasek) — bez „ogranicz ruch”,
 *   - na czas pobytu na stronie wymusza jasny motyw (html[data-motyw="light"]): wstawiony prawdziwy
 *     bilet z appki (.vm) ma tokeny zależne od motywu i u kogoś z ciemnym motywem zrobiłby się ciemny
 *     na jasnej stronie; przy wyjściu przywraca poprzednią wartość,
 *   - na zdarzenie „pilka:odbicie” z PilkaLot ugina przycisk finału (.of-cta-final).
 * Eksportuje: EfektyStrony().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi: wejść sekcji (wjeżdżanie, rozsuwanie tytułów) celowo nie ma — jedynym ruchem
 *   bez kliknięcia jest lot piłki. Wcześniejsza wersja z GSAP wyglądała jak generowany szablon.
 */
import { useEffect } from "react"

export function EfektyStrony() {
  useEffect(() => {
    const html = document.documentElement
    const motyw = html.dataset.motyw
    html.dataset.motyw = "light"

    function odbicie(e: Event) {
      const b = document.querySelector<HTMLElement>(".of-cta-final")
      if (!b) return
      const sila = (e as CustomEvent<{ sila?: number }>).detail?.sila ?? 1
      b.style.setProperty("--sila", String(Math.max(0.25, Math.min(1, sila))))
      b.classList.remove("of-odbite")
      void b.offsetWidth
      b.classList.add("of-odbite")
    }
    window.addEventListener("pilka:odbicie", odbicie)

    let anulowano = false
    let lenis: import("lenis").default | undefined
    let klatka = 0
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      import("lenis").then(({ default: Lenis }) => {
        if (anulowano) return
        lenis = new Lenis({ lerp: 0.12, anchors: { offset: -72 } })
        const krok = (t: number) => {
          lenis?.raf(t)
          klatka = requestAnimationFrame(krok)
        }
        klatka = requestAnimationFrame(krok)
      })
    }

    return () => {
      anulowano = true
      cancelAnimationFrame(klatka)
      lenis?.destroy()
      window.removeEventListener("pilka:odbicie", odbicie)
      if (motyw === undefined) delete html.dataset.motyw
      else html.dataset.motyw = motyw
    }
  }, [])

  return null
}
