"use client"

/**
 * Wejście do hali w hero (/o-aplikacji, #start) — film sterowany przewijaniem
 *
 * Co to jest: okno z widokiem na halę obok piłki-menu. Przewijanie przypiętego hero rozciąga je na cały
 *   ekran i odtwarza lot kamery przez drzwi do siatki (120 klatek WebP rysowanych na canvasie).
 * Eksportuje: HalaWejscie().
 * Używany przez: app/o-aplikacji/page.tsx (w [data-hero]).
 * Uwagi:
 * - Film wygenerował Mateusz w Gemini (2026-12-16, 1280×720, 10 s). Klatki co druga, WebP q70:
 *   public/img/oferta/hala/001–120.webp (ok. 3,2 MB razem). Nowy film = nowe klatki pod tymi nazwami.
 * - Na sekcji ustawia --hr (0–1, rozciąganie okna) i data-hr="1", gdy okno zasłania już tekst;
 *   resztę robi CSS (oferta.css, „Hero: piłka-menu”).
 * - Klatki dociągamy po załadowaniu strony, po 4 naraz; brakującą zastępuje najbliższa wcześniejsza.
 * - Telefon i „ogranicz ruch”: bez przewijania filmu, sama pierwsza klatka (albo nic na telefonie — CSS).
 */
import { useEffect, useRef } from "react"

const KLATKI = 120
const adres = (i: number) => `/img/oferta/hala/${String(i + 1).padStart(3, "0")}.webp`
const okno = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))

export function HalaWejscie() {
  const okienko = useRef<HTMLDivElement>(null)
  const plotno = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = okienko.current
    const cv = plotno.current
    const sekcja = el?.closest<HTMLElement>("[data-hero]")
    const ctx = cv?.getContext("2d")
    if (!el || !cv || !sekcja || !ctx) return
    if (!window.matchMedia("(min-width: 961px) and (prefers-reduced-motion: no-preference)").matches) return

    const obrazy: (HTMLImageElement | null)[] = Array(KLATKI).fill(null)
    let narysowana = -1
    let raf = 0
    let zyje = true

    function rysuj(cel: number) {
      let i = cel
      while (i > 0 && !obrazy[i]) i--
      const img = obrazy[i]
      if (!img || !cv || !ctx || i === narysowana) return
      narysowana = i
      const s = Math.max(cv.width / img.naturalWidth, cv.height / img.naturalHeight)
      const w = img.naturalWidth * s
      const h = img.naturalHeight * s
      ctx.drawImage(img, (cv.width - w) / 2, (cv.height - h) / 2, w, h)
      cv.dataset.gotowe = "1"
    }

    function licz() {
      raf = 0
      if (!sekcja) return
      const r = sekcja.getBoundingClientRect()
      const zakres = r.height - window.innerHeight
      const q = zakres > 0 ? Math.min(1, Math.max(0, -r.top / zakres)) : 0
      const e = okno(q, 0.04, 0.42)
      const hr = e * e * (3 - 2 * e)
      sekcja.style.setProperty("--hr", hr.toFixed(4))
      sekcja.dataset.hr = hr > 0.3 ? "1" : "0"
      sekcja.dataset.koniec = q > 0.8 ? "1" : "0"
      rysuj(Math.round(okno(q, 0.03, 0.97) * (KLATKI - 1)))
    }
    const zlec = () => {
      if (!raf) raf = requestAnimationFrame(licz)
    }

    function rozmiar() {
      if (!el || !cv) return
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      cv.width = Math.round(el.clientWidth * dpr)
      cv.height = Math.round(el.clientHeight * dpr)
      narysowana = -1
      zlec()
    }

    function wczytaj(i: number) {
      return new Promise<void>((gotowe) => {
        const img = new Image()
        img.decoding = "async"
        img.onload = () => {
          if (zyje) {
            obrazy[i] = img
            if (narysowana < i) zlec()
          }
          gotowe()
        }
        img.onerror = () => gotowe()
        img.src = adres(i)
      })
    }
    async function dociagnij() {
      await wczytaj(0)
      let nastepna = 1
      const watek = async () => {
        while (zyje && nastepna < KLATKI) await wczytaj(nastepna++)
      }
      await Promise.all([watek(), watek(), watek(), watek()])
    }
    const start = () => void dociagnij()
    if (document.readyState === "complete") start()
    else window.addEventListener("load", start, { once: true })

    const ro = new ResizeObserver(rozmiar)
    ro.observe(el)
    window.addEventListener("scroll", zlec, { passive: true })
    return () => {
      zyje = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener("scroll", zlec)
      window.removeEventListener("load", start)
    }
  }, [])

  return (
    <div className="of-hala" ref={okienko} aria-hidden="true">
      <div className="of-hala-media">
        {/* eslint-disable-next-line @next/next/no-img-element -- pierwsza klatka filmu, gotowy WebP */}
        <img src={adres(0)} alt="" width={1280} height={720} fetchPriority="high" />
        <canvas ref={plotno} />
      </div>
    </div>
  )
}
