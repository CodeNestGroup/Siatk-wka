"use client"

/**
 * Co to jest: obserwacja sekcji strony /o-aplikacji przy natywnym przewijaniu.
 * Eksportuje: AktywnaSekcja. Używany przez: app/o-aplikacji/page.tsx.
 * Robi: oznacza aktywny link, przełącza tło i kolor napisów nagłówka oraz pokazuje elementy [data-wejdz], gdy wjadą na ekran.
 * Uwagi: na czas pokazu wymusza jasny motyw, bo bilet korzysta ze stylów aplikacji.
 */
import { useEffect } from "react"

export function AktywnaSekcja() {
  useEffect(() => {
    const naglowek = document.querySelector<HTMLElement>(".os-head")
    const hero = document.querySelector(".os-hero")
    if (!naglowek || !hero || typeof IntersectionObserver !== "function") return

    const html = document.documentElement
    const motyw = html.dataset.motyw
    html.dataset.motyw = "light"
    const sekcje = [...document.querySelectorAll<HTMLElement>(".os [data-sekcja]")]
    const linki = naglowek.querySelectorAll<HTMLAnchorElement>("nav a")

    // Przy kotwicy #zawodnik hero dokładnie dotyka nagłówka. Sam styk ma już dać szkło.
    const tlo = new IntersectionObserver(
      ([wpis]) => naglowek.setAttribute("data-po-hero", String(wpis.intersectionRatio === 0)),
      { rootMargin: `-${naglowek.offsetHeight}px 0px 0px`, threshold: Number.EPSILON },
    )
    // Kończymy na haśle, nie na całym hero: pod nim jest białe okno, na którym białe linki by zniknęły.
    tlo.observe(hero.querySelector(".os-hero-napis") ?? hero)

    // Nad granatowym niebem napisy w nagłówku są białe. Linia pomiaru biegnie środkiem nagłówka.
    const naCiemnym = new Set<Element>()
    let ciemne: IntersectionObserver
    function obserwujCiemne() {
      ciemne?.disconnect()
      naCiemnym.clear()
      const y = Math.round(naglowek!.offsetHeight / 2)
      ciemne = new IntersectionObserver((wpisy) => {
        for (const w of wpisy) {
          if (w.isIntersecting) naCiemnym.add(w.target)
          else naCiemnym.delete(w.target)
        }
        naglowek!.toggleAttribute("data-ciemno", naCiemnym.size > 0)
      }, { rootMargin: `-${y}px 0px ${y + 1 - document.documentElement.clientHeight}px 0px` })
      for (const el of document.querySelectorAll("#kreator, #proba, .os-stopka")) ciemne.observe(el)
    }
    obserwujCiemne()
    window.addEventListener("resize", obserwujCiemne)

    const stopka = document.querySelector(".os-stopka")
    const pytania = document.getElementById("pytania")
    let naDole = false
    let idNaLinii: string | undefined
    function oznaczLink() {
      // Na wysokim ekranie przy końcu strony linia może nadal przecinać FAQ.
      // Obie kotwice mogą też prowadzić do tej samej pozycji przewijania.
      const przyFaq = location.hash === "#pytania" && pytania &&
        pytania.getBoundingClientRect().top >= (naglowek?.offsetHeight ?? 0) - 1
      const id = naDole ? (przyFaq ? "pytania" : "proba") : idNaLinii
      const cel = id === "kreator" ? "organizator" : id
      for (const link of linki) {
        if (link.hash === `#${cel}`) link.setAttribute("aria-current", "true")
        else link.removeAttribute("aria-current")
      }
    }
    // Ostatni wpis: przy szybkim przewijaniu przychodzi ich kilka naraz, a pierwszy bywa już nieaktualny.
    const koniec = new IntersectionObserver((wpisy) => {
      naDole = wpisy[wpisy.length - 1].intersectionRatio === 1
      oznaczLink()
    }, { threshold: 1, rootMargin: "0px 0px 1px" })
    if (stopka) koniec.observe(stopka)
    window.addEventListener("hashchange", oznaczLink)

    let aktywna: IntersectionObserver
    function obserwujLinie() {
      aktywna?.disconnect()
      // Marginesy w pikselach utrzymują linię na 38% wysokości także w szerokim oknie.
      const wysokosc = document.documentElement.clientHeight
      const linia = Math.round(wysokosc * 0.38)
      const naLinii = new Set<Element>()
      aktywna = new IntersectionObserver((wpisy) => {
        for (const wpis of wpisy) {
          if (wpis.isIntersecting) naLinii.add(wpis.target)
          else naLinii.delete(wpis.target)
        }
        // Na wspólnej granicy obu sekcji wybieramy tę, która się zaczyna.
        idNaLinii = sekcje.filter(s => naLinii.has(s)).pop()?.id
        oznaczLink()
      }, { rootMargin: `-${linia}px 0px ${linia - wysokosc}px 0px` })
      for (const sekcja of sekcje) aktywna.observe(sekcja)
    }
    obserwujLinie()
    window.addEventListener("resize", obserwujLinie)

    // Treść chowamy dopiero tutaj (data-os-ruch na html), więc bez JS i przy „ogranicz ruch” jest od razu widoczna.
    const wejscia = new IntersectionObserver((wpisy) => {
      for (const wpis of wpisy) {
        if (!wpis.isIntersecting) continue
        wpis.target.setAttribute("data-widac", "")
        wejscia.unobserve(wpis.target)
      }
    }, { rootMargin: "0px 0px -9% 0px" })
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const el of document.querySelectorAll(".os [data-wejdz]:not([data-widac])")) {
        // To, co już widać albo jest wyżej (np. po odświeżeniu w połowie strony), zostaje bez animacji.
        if (el.getBoundingClientRect().top < window.innerHeight) el.setAttribute("data-widac", "juz")
        else wejscia.observe(el)
      }
      html.dataset.osRuch = ""
    }

    return () => {
      window.removeEventListener("resize", obserwujLinie)
      window.removeEventListener("resize", obserwujCiemne)
      ciemne.disconnect()
      naglowek.removeAttribute("data-ciemno")
      window.removeEventListener("hashchange", oznaczLink)
      koniec.disconnect()
      aktywna.disconnect()
      tlo.disconnect()
      wejscia.disconnect()
      naglowek.removeAttribute("data-po-hero")
      delete html.dataset.osRuch
      if (motyw === undefined) delete html.dataset.motyw
      else html.dataset.motyw = motyw
    }
  }, [])

  return null
}
