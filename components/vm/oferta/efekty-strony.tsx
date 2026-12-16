"use client"

/**
 * Drobne efekty strony /o-aplikacji: płynne przewijanie, jasny motyw, ugięcie przycisku finału
 *
 * Co to jest: niewidoczny komponent, który:
 *   - włącza Lenis (płynne przewijanie kółkiem, kotwice z zapasem na pasek) — bez „ogranicz ruch”,
 *   - na czas pobytu na stronie wymusza jasny motyw (html[data-motyw="light"]): wstawiony prawdziwy
 *     bilet z appki (.vm) ma tokeny zależne od motywu i u kogoś z ciemnym motywem zrobiłby się ciemny
 *     na jasnej stronie; przy wyjściu przywraca poprzednią wartość,
 *   - w otwarciu z 3D (html[data-otw3d]) ustawia --otw i data-krok na [data-otwarcie] oraz licznik
 *     zapisanych — napisy i telefon w CSS reagują na te wartości, zsynchronizowane ze sceną boiska,
 *   - na zdarzenie „pilka:odbicie” z PilkaLot ugina przycisk finału (.of-cta-final).
 * Eksportuje: EfektyStrony().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi: wejść sekcji (wjeżdżanie, rozsuwanie tytułów) celowo nie ma — ruch bez kliknięcia
 *   to tylko otwarcie z boiskiem i lot piłki. Wcześniejsza wersja z GSAP wyglądała jak generowany szablon.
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

    // Otwarcie z 3D: postęp p (0…1) przyklejonej sekcji jako --otw, licznik koszulek i krok napisów.
    // Progi takie same jak w scenie boiska (components/vm/oferta/): koszulka k ląduje przy
    // 0,20 + (k-1)·0,036 + 0,03, rezerwa przy 0,69. Scena liczy p z tej samej geometrii sama.
    const otw = document.querySelector<HTMLElement>("[data-otwarcie]")
    const licznik = otw?.querySelector<HTMLElement>("[data-otw-licznik]")
    const podpis = otw?.querySelector<HTMLElement>("[data-otw-podpis]")
    let ramka = 0
    let stan = ""
    function otwarcie() {
      ramka = 0
      if (!otw || html.dataset.otw3d !== "1") return
      const r = otw.getBoundingClientRect()
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)))
      otw.style.setProperty("--otw", p.toFixed(4))
      let n = 0
      for (let k = 1; k <= 12; k++) if (p >= 0.2 + (k - 1) * 0.036 + 0.03) n++
      const komplet = p >= 0.69
      const krok = p < 0.18 ? "a" : p < 0.8 ? "b" : "c"
      const nowy = `${n}|${komplet}|${krok}`
      if (nowy === stan) return
      stan = nowy
      if (licznik) licznik.textContent = String(n)
      if (podpis) podpis.textContent = komplet ? "Komplet. Kolejni trafiają na rezerwę." : "Zawodnicy zapisują się sami."
      otw.dataset.krok = krok
    }
    const naPrzewiniecie = () => { if (!ramka) ramka = requestAnimationFrame(otwarcie) }
    window.addEventListener("scroll", naPrzewiniecie, { passive: true })
    window.addEventListener("resize", naPrzewiniecie)
    // PilkaLot ustawia data-otw3d po sprawdzeniu sprzętu, już po zamontowaniu tego komponentu.
    const obserwator = new MutationObserver(() => { stan = ""; naPrzewiniecie() })
    obserwator.observe(html, { attributes: true, attributeFilter: ["data-otw3d"] })
    naPrzewiniecie()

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
      cancelAnimationFrame(ramka)
      obserwator.disconnect()
      window.removeEventListener("scroll", naPrzewiniecie)
      window.removeEventListener("resize", naPrzewiniecie)
      window.removeEventListener("pilka:odbicie", odbicie)
      if (motyw === undefined) delete html.dataset.motyw
      else html.dataset.motyw = motyw
    }
  }, [])

  return null
}
