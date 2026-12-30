/**
 * Co to jest: pokaz ekranów aplikacji zawodnika na telefonie 3D.
 * Eksportuje: Telefon3D.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Robi: pokazuje wybraną funkcję, wygładza nachylenie i przenika między ekranami na żądanie.
 *   Przy przewijaniu telefon odwraca się przodem, zanim dojedzie do środka okna, i dalej stoi nieruchomo.
 * Uwagi: przy ograniczonym ruchu, przed pierwszą klatką i bez WebGL działa statyczny telefon CSS.
 */
"use client"

import { useEffect, useRef, useState } from "react"
import { WERSJA_ZRZUTOW } from "@/components/vm/oferta/ekrany-oferty"
import { Telefon } from "@/components/vm/oferta/telefon"
import type { utworzScene } from "@/components/vm/oferta/telefon-3d-scena"

type Ekran = { plik: string; tytul: string; opis: string }
const PRZENIKANIE = 200
const PROG = .0002
const SKRET = -.7 // rad, o tyle telefon jest odwrócony, gdy dopiero wyłania się z dołu

function Oblok({ nr, odbity }: { nr: 1 | 2; odbity?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- gotowe WebP z przezroczystością
  return <img src={`/img/oferta/niebo/oblok-${nr}.webp`} width={nr === 1 ? 750 : 677} height={nr === 1 ? 355 : 267} alt=""
    loading="lazy" decoding="async" draggable={false} className={odbity ? "os-odbita" : undefined} />
}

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
    let x = 0, y = 0, doX = 0, doY = 0, skret = SKRET, doSkretu = SKRET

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
      skret += (doSkretu - skret) * k
      if (Math.abs(doX - x) < PROG) x = doX
      if (Math.abs(doY - y) < PROG) y = doY
      if (Math.abs(doSkretu - skret) < PROG) skret = doSkretu

      // Przy szybkich kliknięciach kończymy bieżące przejście i bierzemy ostatni wybór.
      if (od !== doEkranu && teraz - start >= PRZENIKANIE) od = doEkranu
      if (od === doEkranu && od !== cel) {
        doEkranu = cel
        start = teraz
      }
      scena.rysuj(od, doEkranu, od === doEkranu ? 0 : (teraz - start) / PRZENIKANIE, x + skret, y)
      if (process.env.NODE_ENV !== "production") canvas.dataset.klatki = String(++licznik)
      if (pierwszaKlatka) {
        pierwszaKlatka = false
        pokaz(true)
      }
      const ruch = x !== doX || y !== doY || skret !== doSkretu || od !== doEkranu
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
    // Budowa sceny na chwilę zajmuje kartę graficzną, więc czekamy na przerwę w przewijaniu,
    // chyba że telefon jest już na ekranie.
    const przerwa = () => new Promise<void>(gotowe => {
      let czas = 0
      const koniecCzekania = () => {
        window.removeEventListener("scroll", odnow)
        gotowe()
      }
      const odnow = () => {
        clearTimeout(czas)
        if (widac) koniecCzekania()
        else czas = window.setTimeout(koniecCzekania, 140)
      }
      window.addEventListener("scroll", odnow, { passive: true })
      odnow()
    })
    async function przygotuj() {
      rozpoczeto = true
      try {
        if (!canvas.getContext("webgl2", { alpha: true, antialias: true })) return
        const [{ utworzScene }, obrazy] = await Promise.all([
          import("@/components/vm/oferta/telefon-3d-scena"),
          Promise.all(ekrany.map(async e => {
            const obraz = new Image()
            obraz.src = `/img/oferta/${e.plik}.webp${WERSJA_ZRZUTOW}`
            await obraz.decode()
            return obraz
          })),
        ])
        await przerwa()
        if (koniec) return
        const nowa = utworzScene(canvas, obrazy)
        await nowa.skompiluj()
        if (koniec) return nowa.zwolnij()
        scena = nowa
        rozmiar()
        // Pierwsza klatka jest najdroższa (tekstury, shadery), więc rysujemy ją jeszcze poza ekranem.
        if (!klatka && !spokoj.matches) klatka = requestAnimationFrame(rysuj)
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
    function przewin() {
      const r = canvas.parentElement!.getBoundingClientRect()
      const droga = (window.innerHeight - r.top - r.height / 2) / (window.innerHeight * .46)
      doSkretu = SKRET * (1 - Math.min(1, Math.max(0, droga)))
      if (skret !== doSkretu) wznow()
    }
    function wyprostuj() {
      doX = doY = 0
      if (x || y) wznow()
    }
    // Ostatni wpis: przy szybkim przewijaniu przychodzi ich kilka naraz, a pierwszy bywa już nieaktualny.
    const io = new IntersectionObserver((w) => {
      widac = w[w.length - 1].isIntersecting
      aktywnosc()
    })
    io.observe(canvas)
    // Ponad ekran wcześniej, żeby telefon wjechał od razu jako gotowy model, bez podmiany na oczach.
    const zawczasu = new IntersectionObserver((w) => {
      if (!w[w.length - 1].isIntersecting || spokoj.matches) return
      zawczasu.disconnect()
      if (!rozpoczeto) void przygotuj()
    }, { rootMargin: "130% 0px" })
    zawczasu.observe(canvas)
    const ro = new ResizeObserver(rozmiar)
    ro.observe(canvas)
    document.addEventListener("visibilitychange", aktywnosc)
    spokoj.addEventListener("change", aktywnosc)
    przewin()
    window.addEventListener("scroll", przewin, { passive: true })
    canvas.addEventListener("mousemove", nachyl)
    canvas.addEventListener("mouseleave", wyprostuj)
    canvas.addEventListener("webglcontextlost", awaria)
    return () => {
      koniec = true
      cancelAnimationFrame(klatka)
      io.disconnect()
      zawczasu.disconnect()
      ro.disconnect()
      document.removeEventListener("visibilitychange", aktywnosc)
      spokoj.removeEventListener("change", aktywnosc)
      window.removeEventListener("scroll", przewin)
      canvas.removeEventListener("mousemove", nachyl)
      canvas.removeEventListener("mouseleave", wyprostuj)
      canvas.removeEventListener("webglcontextlost", awaria)
      scena?.zwolnij()
    }
  }, [ekrany])

  return (
    <>
      <div className="os-model" role="img" aria-label={`Aplikacja zawodnika: ${ekrany[akt].tytul}`}>
        {/* Rozmiar jest tutaj, a nie w CSS. Gdyby arkusz się nie wczytał, płótno mierzyłoby samo siebie i rosło bez końca. */}
        <canvas ref={ref} aria-hidden="true"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: gotowy ? 1 : 0 }} />
        {!gotowy && <Telefon>
          <img src={`/img/oferta/${ekrany[akt].plik}.webp${WERSJA_ZRZUTOW}`} alt="" width={1080} height={2196}
            loading="lazy" decoding="async" className="os-model-zrzut" />
        </Telefon>}
        <span className="os-model-obloki os-tyl"><Oblok nr={1} /></span>
        <span className="os-model-obloki os-przod"><Oblok nr={2} /><Oblok nr={1} odbity /></span>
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
