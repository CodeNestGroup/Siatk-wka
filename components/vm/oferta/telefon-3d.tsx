/**
 * Co to jest: pokaz ekranów aplikacji zawodnika na telefonie 3D.
 * Eksportuje: Telefon3D.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Robi: pokazuje wybraną funkcję, wygładza nachylenie i przenika między ekranami na żądanie.
 * Uwagi: przy ograniczonym ruchu, przed pierwszą klatką i bez WebGL działa statyczny telefon CSS.
 */
"use client"

import { useEffect, useRef, useState } from "react"
import { Telefon } from "@/components/vm/oferta/telefon"
import type { utworzScene } from "@/components/vm/oferta/telefon-3d-scena"

type Ekran = { plik: string; tytul: string; opis: string }
const PRZENIKANIE = 200
const PROG = .0002

export function Telefon3D({ ekrany }: { ekrany: Ekran[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [akt, ustaw] = useState(0)
  const wybierz = useRef((i: number) => ustaw(i))
  const [gotowy, pokaz] = useState(false)

  useEffect(() => {
    if (typeof IntersectionObserver !== "function" || typeof ResizeObserver !== "function") return
    const canvas = ref.current!
    const spokoj = matchMedia("(prefers-reduced-motion: reduce)")
    let scena: ReturnType<typeof utworzScene> | undefined
    let widac = false, koniec = false, rozpoczeto = false
    let klatka = 0, ostatnia = 0, licznik = 0
    let pierwszaKlatka = true
    let od = 0, doEkranu = 0, cel = 0, start = 0
    let x = 0, y = 0, doX = 0, doY = 0

    function wznow() {
      if (!scena || klatka || !widac || document.hidden || spokoj.matches || koniec) return
      klatka = requestAnimationFrame(rysuj)
    }

    function rysuj(teraz: number) {
      klatka = 0
      if (!scena) return
      const dt = ostatnia ? Math.min(80, teraz - ostatnia) : 0
      const k = 1 - Math.exp(-dt / 145)
      x += (doX - x) * k
      y += (doY - y) * k
      if (Math.abs(doX - x) < PROG) x = doX
      if (Math.abs(doY - y) < PROG) y = doY

      // Przy szybkich kliknięciach kończymy bieżące przejście i bierzemy ostatni wybór.
      if (od !== doEkranu && teraz - start >= PRZENIKANIE) od = doEkranu
      if (od === doEkranu && od !== cel) {
        doEkranu = cel
        start = teraz
      }
      scena.rysuj(od, doEkranu, od === doEkranu ? 0 : (teraz - start) / PRZENIKANIE, x, y)
      if (process.env.NODE_ENV !== "production") canvas.dataset.klatki = String(++licznik)
      if (pierwszaKlatka) {
        pierwszaKlatka = false
        pokaz(true)
      }
      const ruch = x !== doX || y !== doY || od !== doEkranu
      ostatnia = ruch ? teraz : 0
      if (ruch) wznow()
    }

    wybierz.current = i => {
      if (cel === i) return
      cel = i
      ustaw(i)
      if (!scena || spokoj.matches) od = doEkranu = cel
      else wznow()
    }
    function zatrzymaj() {
      cancelAnimationFrame(klatka)
      klatka = ostatnia = 0
      od = doEkranu = cel
      x = y = doX = doY = 0
    }
    function awaria() {
      zatrzymaj()
      scena?.zwolnij()
      scena = undefined
      pokaz(false)
    }
    async function przygotuj() {
      rozpoczeto = true
      try {
        if (!canvas.getContext("webgl2", { alpha: true, antialias: true })) return
        const [{ utworzScene }, obrazy] = await Promise.all([
          import("@/components/vm/oferta/telefon-3d-scena"),
          Promise.all(ekrany.map(async e => {
            const obraz = new Image()
            obraz.src = `/img/oferta/${e.plik}.webp`
            await obraz.decode()
            return obraz
          })),
        ])
        if (koniec) return
        scena = utworzScene(canvas, obrazy)
        rozmiar()
      } catch (blad) {
        // Bez tego błąd sceny ginął po cichu i zostawał tylko telefon CSS.
        console.warn("Telefon 3D: zostaje telefon CSS", blad)
        if (!koniec) awaria()
      }
    }
    function rozmiar() {
      scena?.rozmiar()
      wznow()
    }
    function aktywnosc() {
      zatrzymaj()
      if (spokoj.matches) {
        pierwszaKlatka = true
        pokaz(false)
      }
      if (!widac || document.hidden || spokoj.matches) return
      if (!rozpoczeto) void przygotuj()
      wznow()
    }
    function nachyl(e: MouseEvent) {
      if (!scena || spokoj.matches) return
      const r = canvas.getBoundingClientRect()
      doX = ((e.clientX - r.left) / r.width - .5) * .36
      doY = ((e.clientY - r.top) / r.height - .5) * .20
      if (x !== doX || y !== doY) wznow()
    }
    function wyprostuj() {
      doX = doY = 0
      if (x || y) wznow()
    }
    const io = new IntersectionObserver(([w]) => {
      widac = w.isIntersecting
      aktywnosc()
    })
    io.observe(canvas)
    const ro = new ResizeObserver(rozmiar)
    ro.observe(canvas)
    document.addEventListener("visibilitychange", aktywnosc)
    spokoj.addEventListener("change", aktywnosc)
    canvas.addEventListener("mousemove", nachyl)
    canvas.addEventListener("mouseleave", wyprostuj)
    canvas.addEventListener("webglcontextlost", awaria)
    return () => {
      koniec = true
      cancelAnimationFrame(klatka)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener("visibilitychange", aktywnosc)
      spokoj.removeEventListener("change", aktywnosc)
      canvas.removeEventListener("mousemove", nachyl)
      canvas.removeEventListener("mouseleave", wyprostuj)
      canvas.removeEventListener("webglcontextlost", awaria)
      scena?.zwolnij()
    }
  }, [ekrany])

  return (
    <>
      <div className="os-model" role="img" aria-label={`Aplikacja zawodnika: ${ekrany[akt].tytul}`}>
        <canvas ref={ref} aria-hidden="true" style={{ opacity: gotowy ? 1 : 0 }} />
        {!gotowy && <Telefon>
          <img src={`/img/oferta/${ekrany[akt].plik}.webp`} alt="" width={1080} height={2196}
            loading="lazy" decoding="async" className="os-model-zrzut" />
        </Telefon>}
      </div>
      <div className="os-model-info">
        <div className="os-model-nav" role="group" aria-label="Funkcje aplikacji zawodnika">
          {ekrany.map((e, i) => (
            <button type="button" key={e.plik} aria-pressed={i === akt} onClick={() => wybierz.current(i)}>
              {e.tytul}
            </button>
          ))}
        </div>
        <p className="os-model-opis" aria-live="polite" aria-atomic="true">
          {ekrany[akt].opis.split("**").map((s, j) => j % 2 ? <strong key={j}>{s}</strong> : s)}
        </p>
      </div>
    </>
  )
}
