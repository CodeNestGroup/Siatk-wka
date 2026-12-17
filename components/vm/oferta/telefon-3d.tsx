/**
 * Co to jest: pokaz ekranów aplikacji zawodnika na telefonie 3D.
 * Eksportuje: Telefon3D.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Robi: zmienia ekran co 4,5 s. Telefon stoi w miejscu i porusza się tylko za kursorem.
 * Uwagi: do pierwszej klatki WebGL i w razie awarii pokazujemy telefon CSS.
 */
"use client"

import { useEffect, useRef, useState } from "react"
import { Telefon } from "@/components/vm/oferta/telefon"
import type { utworzScene } from "@/components/vm/oferta/telefon-3d-scena"

type Ekran = { plik: string; tytul: string; opis: string }
const OKRES = 4500

export function Telefon3D({ ekrany }: { ekrany: Ekran[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [akt, ustaw] = useState(0)
  const wybierz = useRef((i: number) => ustaw(i))
  const [gotowy, pokaz] = useState(false)

  useEffect(() => {
    const canvas = ref.current!
    const spokoj = matchMedia("(prefers-reduced-motion: reduce)")
    let scena: ReturnType<typeof utworzScene> | undefined
    let widac = false, koniec = false, rozpoczeto = false
    let pierwszaKlatka = true
    let klatka = 0, ostatnia = 0, odZmiany = 0
    let indeks = 0, cel = 0
    let x = 0, y = 0, doX = 0, doY = 0

    function zmien(i: number) {
      indeks = i
      ustaw(i)
    }

    function rysuj(teraz: number) {
      klatka = 0
      const dt = ostatnia ? Math.min(80, teraz - ostatnia) : 0
      ostatnia = teraz
      if (!spokoj.matches) {
        odZmiany += dt
        if (odZmiany >= OKRES) wybierz.current((indeks + 1) % ekrany.length)
        const k = 1 - Math.exp(-dt / 145)
        x += (doX - x) * k
        y += (doY - y) * k
        klatka = requestAnimationFrame(rysuj)
      }
      if (scena) {
        scena.rysuj(indeks, x, y)
        if (pierwszaKlatka) {
          pierwszaKlatka = false
          pokaz(true)
        }
      }
    }

    function wznow() {
      if (widac && !document.hidden && !koniec && !klatka) {
        ostatnia = 0
        klatka = requestAnimationFrame(rysuj)
      }
    }
    wybierz.current = i => {
      cel = i
      odZmiany = 0
      // Mateusz: telefon ma stać i pokazywać ekran — bez obrotu przy zmianie, ekran podmieniamy od razu.
      zmien(i)
      wznow()
    }
    function awaria() {
      scena?.zwolnij()
      scena = undefined
      zmien(cel)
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
      cancelAnimationFrame(klatka)
      klatka = 0
      if (!widac || document.hidden) return
      if (!rozpoczeto) void przygotuj()
      if (spokoj.matches) {
        x = y = 0
        zmien(cel)
      }
      wznow()
    }
    function nachyl(e: MouseEvent) {
      const r = canvas.getBoundingClientRect()
      doX = ((e.clientX - r.left) / r.width - .5) * .44
      doY = ((e.clientY - r.top) / r.height - .5) * .24
    }
    function wyprostuj() { doX = doY = 0 }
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
          <img src={`/img/oferta/${ekrany[akt].plik}.webp`} alt="" loading="lazy" className="os-zrzut jest" />
        </Telefon>}
      </div>
      <div className="os-model-info">
        <div className="os-model-opis">
          {ekrany.map((e, i) => (
            <p key={e.plik} aria-hidden={i !== akt}>
              <span>{e.tytul}</span>
              {e.opis.split("**").map((s, j) => j % 2 ? <strong key={j}>{s}</strong> : s)}
            </p>
          ))}
        </div>
        <div className="os-model-nav">
          {ekrany.map((e, i) => (
            <button type="button" key={e.plik} aria-label={`Pokaż ekran: ${e.tytul}`}
              aria-current={i === akt} onClick={() => wybierz.current(i)} />
          ))}
        </div>
      </div>
    </>
  )
}
