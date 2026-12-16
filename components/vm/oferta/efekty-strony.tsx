"use client"

/**
 * Efekty przewijania strony /o-aplikacji: płynne przewijanie, wejścia sekcji, odbicie przycisku
 *
 * Co to jest: niewidoczny komponent, który po załadowaniu strony dociąga GSAP (ScrollTrigger,
 *   SplitText) i Lenis, i podpina:
 *   - Lenis: płynne przewijanie kółkiem i kotwice z zapasem na przyklejony pasek,
 *   - tytuły sekcji [data-tytul]: wiersze wysuwają się spod maski,
 *   - elementy [data-odkryj]: łagodne wejście z dołu, partiami,
 *   - sceny [data-scena]: dostają klasę „jest”, od której startują animacje CSS (np. powiadomienie, daty serii),
 *   - scena biletu w otwarciu: lekka paralaksa,
 *   - pasek: cień po zjechaniu z góry,
 *   - zdarzenie „pilka:odbicie” z PilkaLot: ugięcie przycisku finału (.of-cta-final).
 * Eksportuje: EfektyStrony().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Wszystko przez dynamiczny import, więc biblioteki nie spowalniają pierwszego malowania.
 * - Animujemy tylko to, co jest poniżej ekranu w chwili startu — to, co już widać, zostaje
 *   (inaczej tekst mignąłby i zniknął na moment).
 * - „Ogranicz ruch” w systemie: bez Lenisa i bez wejść, sceny od razu w stanie końcowym.
 * - Treść bez JS jest w pełni widoczna: ukrywa ją dopiero gsap.set tuż przed animacją.
 */
import { useEffect } from "react"

export function EfektyStrony() {
  useEffect(() => {
    let sprzataj: (() => void) | undefined
    let anulowano = false
    const malyRuch = window.matchMedia("(prefers-reduced-motion: reduce)").matches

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

    const sceny = Array.from(document.querySelectorAll<HTMLElement>("[data-scena]"))
    if (malyRuch) {
      sceny.forEach((s) => s.classList.add("jest"))
    }

    ;(async () => {
      const [{ gsap }, { ScrollTrigger }, { SplitText }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
        import("gsap/SplitText"),
      ])
      if (anulowano) return
      gsap.registerPlugin(ScrollTrigger, SplitText)

      let lenis: import("lenis").default | undefined
      let tik: ((t: number) => void) | undefined
      if (!malyRuch) {
        const { default: Lenis } = await import("lenis")
        if (anulowano) return
        lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95, anchors: { offset: -84 } })
        lenis.on("scroll", ScrollTrigger.update)
        tik = (t: number) => lenis!.raf(t * 1000)
        gsap.ticker.add(tik)
        gsap.ticker.lagSmoothing(0)
      }

      const pasek = document.querySelector(".of-pasek")
      const ponizej = (el: Element) => el.getBoundingClientRect().top > window.innerHeight * 0.92

      const ctx = gsap.context(() => {
        ScrollTrigger.create({
          start: 24,
          end: "max",
          onToggle: (s) => pasek?.classList.toggle("of-pasek-cien", s.isActive),
        })

        if (malyRuch) return

        // Paralaksa na całej scenie, nie na bilecie: bilet ma wejście w CSS (ofBilet), a GSAP
        // zapamiętałby jego transform z połowy animacji i bilet zostałby przesunięty i przekrzywiony.
        gsap.to(".of-hero-scena", {
          yPercent: -6,
          ease: "none",
          scrollTrigger: { trigger: ".of-hero", start: "top top", end: "bottom top", scrub: true },
        })

        document.querySelectorAll<HTMLElement>("[data-tytul]").forEach((el) => {
          if (!ponizej(el)) return
          SplitText.create(el, {
            type: "lines",
            mask: "lines",
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.lines, {
                yPercent: 115,
                duration: 1,
                ease: "power4.out",
                stagger: 0.09,
                scrollTrigger: { trigger: el, start: "top 86%", once: true },
              }),
          })
        })

        const odkryj = gsap.utils.toArray<HTMLElement>("[data-odkryj]").filter(ponizej)
        gsap.set(odkryj, { opacity: 0, y: 32 })
        ScrollTrigger.batch(odkryj, {
          start: "top 90%",
          once: true,
          onEnter: (els) =>
            gsap.to(els, { opacity: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.09, overwrite: true }),
        })

        sceny.forEach((s) => {
          ScrollTrigger.create({ trigger: s, start: "top 75%", once: true, onEnter: () => s.classList.add("jest") })
        })
      })

      // Czcionki zmieniają wysokość tekstu — po ich wczytaniu przeliczamy punkty startu.
      document.fonts?.ready.then(() => !anulowano && ScrollTrigger.refresh())

      sprzataj = () => {
        ctx.revert()
        if (tik) gsap.ticker.remove(tik)
        lenis?.destroy()
      }
    })()

    return () => {
      anulowano = true
      window.removeEventListener("pilka:odbicie", odbicie)
      sprzataj?.()
    }
  }, [])

  return null
}
