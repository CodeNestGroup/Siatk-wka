"use client"

/**
 * Co to jest: piłka w grze na boisku najbliższego meczu — zapisani podają ją sobie i przebijają przez siatkę.
 * Eksportuje: GraNaBoisku({ sklad }) — sama ozdoba, wstawiana do środka .bo-scena.
 * Używany przez: components/vm/sklad-boisko.tsx (pulpit zawodnika; bez pokazu na /o-aplikacji).
 * Uwagi:
 * - Tylko ruch: nie zmienia składu i nie blokuje przycisków (pointer-events: none).
 * - Po wejściu drużyny są trzy akcje, potem piłka odpoczywa, żeby ruch nie męczył. Wraca po zmianie składu
 *   (świeżo zapisany dostaje ją od razu) i po dotknięciu boiska albo najechaniu na nie.
 * - Stoi, gdy boiska nie widać. Przy ograniczonych animacjach w systemie w ogóle nie startuje.
 * - Loty robi Web Animations API, bez renderowania Reacta.
 */
import { useEffect, useRef } from "react"
import type { ZawodnikWSkladzie } from "@/lib/mecze"
import { PilkaSiatkowa } from "./pilka-siatkowa"

type Punkt = { x: number; y: number } // środek piłki przy ziemi/rękach, od lewego górnego rogu sceny
type Gracz = { el: HTMLElement; gora: boolean } // gora = połowa boiska nad siatką

const WEJSCIE_MS = 1000 // tyle trwa wbieganie koszulek (.bo-wejscie w nowy-wyglad.css)
const PRZERWA_MS = 2600
const losowy = <T,>(z: T[]) => z[Math.floor(Math.random() * z.length)]

export function GraNaBoisku({ sklad }: { sklad: ZawodnikWSkladzie[] }) {
  const pilkaRef = useRef<HTMLSpanElement>(null)
  const cienRef = useRef<HTMLSpanElement>(null)
  const bylemWSkladzie = useRef<boolean | null>(null)
  // Odświeżenie pulpitu daje nową tablicę z tymi samymi ludźmi — to nie powód, żeby przerywać akcję.
  const klucz = sklad.map((z) => z.id).join()
  const ja = sklad.find((z) => z.ja)?.id

  useEffect(() => {
    const pilka = pilkaRef.current, cien = cienRef.current
    const scena = pilka?.closest<HTMLElement>(".bo-scena")
    if (!pilka || !cien || !scena || !pilka.animate || !window.IntersectionObserver) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const pierwszy = bylemWSkladzie.current === null
    const swiezoZapisany = !pierwszy && !bylemWSkladzie.current && !!ja
    bylemWSkladzie.current = !!ja

    let zyje = true, widac = false, gramy = false
    const loty = new Set<Animation>()
    const czekaj = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))

    const gracze = (): Gracz[] => [...scena.querySelectorAll<HTMLElement>(".bo-rzad")].flatMap((rzad, r) =>
      [...rzad.querySelectorAll<HTMLElement>(".bo-miejsce[data-id]")].map((el) => ({ el, gora: r < 2 })))
    // Mierzymy przycisk, nie koszulkę: koszulka podskakuje i pomiar by pływał.
    const nad = (el: HTMLElement): Punkt => {
      const s = scena.getBoundingClientRect(), r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2 - s.left, y: r.top - s.top - 2 }
    }
    const animuj = async (el: Element, klatki: Keyframe[], opcje: KeyframeAnimationOptions) => {
      const a = el.animate(klatki, opcje)
      loty.add(a)
      try { await a.finished } catch { /* przerwane przy zmianie składu */ }
      loty.delete(a)
    }
    const odbij = (el: HTMLElement) => {
      const koszulka = el.querySelector(".bo-koszulka")
      if (koszulka) void animuj(koszulka, [
        { transform: "none" }, { transform: "scale(1.06,.92)", offset: .2 }, { transform: "translateY(-7px)", offset: .55 }, { transform: "none" },
      ], { duration: 340, easing: "ease-out" })
    }
    const pokaz = (widoczna: boolean) => { pilka.style.opacity = cien.style.opacity = widoczna ? "1" : "0" }

    let obrot = 0
    async function lot(a: Punkt, b: Punkt, czas: number, wysokosc: number) {
      // Piłka nie wylatuje ponad pole składu — na telefonie tuż nad nim jest przycisk zapisu.
      const pole = scena!.closest(".bo-sklad") ?? scena!
      const zapas = scena!.getBoundingClientRect().top - pole.getBoundingClientRect().top
      let h = wysokosc
      for (let i = 1; i < 14; i++) {
        const u = i / 14
        h = Math.min(h, (a.y + (b.y - a.y) * u + zapas - pilka!.offsetHeight) / (4 * u * (1 - u)))
      }
      h = Math.max(10, h)
      const kierunek = b.x < a.x ? -1 : 1, start = obrot
      obrot += kierunek * 260
      const ruch: Keyframe[] = [], ziemia: Keyframe[] = []
      for (let i = 0; i <= 14; i++) {
        const u = i / 14, x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, w = 4 * h * u * (1 - u)
        ruch.push({ transform: `translate(${x}px,${y - w}px) rotate(${start + (obrot - start) * u}deg) scale(${1 + w / 260})` })
        ziemia.push({ transform: `translate(${x}px,${y + 30}px) scale(${1 - w / 200})`, opacity: 1 - w / 130 })
      }
      // Stan po locie w stylu, więc piłka nie znika ani nie przeskakuje między lotami.
      pilka!.style.transform = String(ruch[14].transform)
      cien!.style.transform = String(ziemia[14].transform)
      await Promise.all([animuj(pilka!, ruch, { duration: czas }), animuj(cien!, ziemia, { duration: czas })])
    }

    async function akcja(pierwszyOdbiera?: string) {
      const druzyna = gracze()
      if (druzyna.length < 2) return
      const moj = pierwszyOdbiera ? druzyna.find((g) => g.el.dataset.id === pierwszyOdbiera) : undefined
      let teraz = losowy(druzyna.filter((g) => g !== moj))
      let odbicia = 1 // po swojej stronie; najwyżej trzy, jak w siatkówce
      pokaz(true)
      for (let i = 0; i < 7; i++) {
        const swoi = druzyna.filter((g) => g.gora === teraz.gora && g !== teraz)
        const oni = druzyna.filter((g) => g.gora !== teraz.gora)
        const przebij = oni.length > 0 && (!swoi.length || odbicia >= 3 || Math.random() < .3)
        const cel = i === 0 && moj ? moj : losowy(przebij ? oni : swoi)
        const przezSiatke = cel.gora !== teraz.gora
        odbij(teraz.el)
        await lot(nad(teraz.el), nad(cel.el), przezSiatke ? 860 : 680, przezSiatke ? 92 : 58)
        if (!zyje) return
        odbicia = przezSiatke ? 1 : odbicia + 1
        teraz = cel
      }
      // Koniec akcji: piłka spada na parkiet obok i dwa razy się odbija.
      odbij(teraz.el)
      const z = nad(teraz.el), szer = scena!.clientWidth
      const strona = z.x > szer / 2 ? -1 : 1
      const p1 = { x: z.x + strona * szer * .12, y: z.y + 34 }
      const p2 = { x: p1.x + strona * szer * .06, y: p1.y + 3 }, p3 = { x: p2.x + strona * szer * .03, y: p2.y + 1 }
      await lot(z, p1, 620, 44)
      if (zyje) await lot(p1, p2, 320, 16)
      if (zyje) await lot(p2, p3, 240, 14)
      if (zyje) pokaz(false)
    }

    async function graj(ile: number, odbiera?: string) {
      if (gramy) return
      gramy = true
      for (let i = 0; i < ile && zyje; i++) {
        while (zyje && (!widac || document.hidden)) await czekaj(400)
        if (zyje) await akcja(i === 0 ? odbiera : undefined)
        if (zyje && i < ile - 1) await czekaj(PRZERWA_MS)
      }
      gramy = false
    }

    // Ostatni wpis: przy szybkim przewijaniu przychodzi ich kilka naraz, a pierwszy bywa już nieaktualny.
    const obserwator = new IntersectionObserver((w) => { widac = w[w.length - 1].isIntersecting }, { threshold: .25 })
    obserwator.observe(scena)
    let gotowe = false
    const start = setTimeout(() => {
      gotowe = true
      // Bez tego koniec animacji zapisu (.bo-zapis) uruchamiałby wbieganie od nowa.
      scena.classList.remove("bo-wejscie")
      void graj(pierwszy ? 3 : 2, swiezoZapisany ? ja : undefined)
    }, pierwszy ? WEJSCIE_MS : 650)
    const wroc = () => { if (gotowe) void graj(1) }
    scena.addEventListener("pointerenter", wroc)

    return () => {
      zyje = false
      clearTimeout(start)
      obserwator.disconnect()
      scena.removeEventListener("pointerenter", wroc)
      loty.forEach((a) => a.cancel())
      pokaz(false)
    }
  }, [klucz, ja])

  return (
    <>
      <span ref={cienRef} className="bo-pcien" aria-hidden="true" />
      <span ref={pilkaRef} className="bo-pilka" aria-hidden="true"><PilkaSiatkowa /></span>
    </>
  )
}
