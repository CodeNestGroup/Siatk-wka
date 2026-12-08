"use client"

/**
 * Piłka 3D z kropek (scena obok formularza logowania)
 *
 * Co to jest: piłka siatkarska zbudowana z ~600 świecących punktów na Canvasie, obracająca się
 * w 3D nad granatową sceną. Po wejściu na stronę kropki zlatują się z rozproszenia i składają
 * w piłkę, potem piłka lekko podskakuje (cień pod nią rośnie i maleje) i reaguje na ruch
 * kursora / palca (pochylenie i obrót).
 * Eksportuje: KulaZKropek().
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi:
 * - Czysto dekoracyjna (aria-hidden). Bez bibliotek: rzut perspektywiczny liczony ręcznie.
 * - Wzór piłki: 6 grup po 3 pasy (jak prawdziwa piłka do siatkówki), żółto-niebieskie,
 *   bez logo marki. Szwy to przerwy w kropkach.
 * - Wydajność na telefonie: animacja staje, gdy scena jest poza ekranem albo karta jest
 *   w tle; rozdzielczość Canvasu ograniczona do 2× (dpr).
 * - „Ogranicz ruch” w systemie: rysujemy jedną nieruchomą klatkę z gotową piłką.
 */
import { useEffect, useRef } from "react"

const ZOLTY = "#FFD12A"
const NIEBIESKI = "#B9C7FF" // jaśniejszy niż #2442D6, bo na granatowym tle ciemne kropki znikały

type Kropka = { x: number; y: number; z: number; kolor: string; sx: number; sy: number; sz: number; opozn: number }

// Punkty równo rozłożone na kuli (spirala Fibonacciego), pokolorowane w pasy piłki siatkarskiej.
function zbudujKropki(n: number): Kropka[] {
  const wynik: Kropka[] = []
  const zloty = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2
    const r = Math.sqrt(1 - y * y)
    const x = Math.cos(i * zloty) * r
    const z = Math.sin(i * zloty) * r
    const ax = Math.abs(x)
    const ay = Math.abs(y)
    const az = Math.abs(z)
    // Grupa pasów = dominująca oś (6 „ścian” jak w sześcianie); pasy w kolejnych grupach
    // biegną w różnych kierunkach — tak jest uszyta prawdziwa piłka.
    let os: number, u: number, m: number, drugi: number
    if (ax >= ay && ax >= az) [os, u, m, drugi] = [0, y, ax, Math.max(ay, az)]
    else if (ay >= az) [os, u, m, drugi] = [1, z, ay, Math.max(ax, az)]
    else [os, u, m, drugi] = [2, x, az, Math.max(ax, ay)]
    if (m - drugi < 0.05) continue // szew między grupami
    const t = (u / m + 1) * 1.5
    const pas = Math.min(2, Math.floor(t))
    const frac = t - pas
    if ((frac < 0.1 && pas > 0) || (frac > 0.9 && pas < 2)) continue // szew między pasami
    const srodkowy = pas === 1
    const kolor = os === 1 ? (srodkowy ? NIEBIESKI : ZOLTY) : srodkowy ? ZOLTY : NIEBIESKI
    // Punkt startowy wejścia: losowo daleko od kuli.
    const k = 1.8 + Math.random() * 1.6
    const th = Math.random() * Math.PI * 2
    const ph = Math.acos(Math.random() * 2 - 1)
    wynik.push({
      x, y, z, kolor,
      sx: Math.sin(ph) * Math.cos(th) * k,
      sy: Math.sin(ph) * Math.sin(th) * k,
      sz: Math.cos(ph) * k,
      opozn: Math.random() * 0.45,
    })
  }
  return wynik
}

export function KulaZKropek() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext("2d")
    if (!cv || !ctx) return
    const spokojnie = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
    const kropki = zbudujKropki(760)

    let w = 0
    let h = 0
    let dpr = 1
    let yaw = 0.6
    let tilt = -0.35
    let celTilt = -0.35
    let yawDod = 0
    let celYawDod = 0
    // Przy „ogranicz ruch” udajemy, że wejście już się skończyło.
    const start = performance.now() - (spokojnie ? 10_000 : 0)
    let ost = performance.now()
    let klatka = 0
    let naEkranie = true

    const rysuj = (teraz: number) => {
      const dt = Math.min(0.05, (teraz - ost) / 1000)
      ost = teraz
      const czas = (teraz - start) / 1000
      if (!spokojnie) {
        yaw += dt * 0.45
        const f = Math.min(1, dt * 3)
        tilt += (celTilt - tilt) * f
        yawDod += (celYawDod - yawDod) * f
      }
      ctx.clearRect(0, 0, w, h)
      const R = Math.min(w, h) * 0.32
      const skok = spokojnie ? 0 : Math.abs(Math.sin(czas * 1.6))
      const cx = w / 2
      const cy = h * 0.46 - skok * R * 0.14

      // Cień na „podłodze” i delikatna żółta poświata za piłką.
      const podloga = h * 0.46 + R * 1.25
      ctx.globalAlpha = 0.3 - skok * 0.12
      ctx.fillStyle = "#000"
      ctx.beginPath()
      ctx.ellipse(cx, podloga, R * (0.8 - skok * 0.2), R * 0.13, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 1
      const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.7)
      g.addColorStop(0, "rgba(255,209,42,0.16)")
      g.addColorStop(1, "rgba(255,209,42,0)")
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)

      const a = yaw + yawDod
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      const ct = Math.cos(tilt)
      const st = Math.sin(tilt)
      const skala = R / 170
      // Dwa przebiegi: najpierw tył kuli, potem przód — przód zawsze na wierzchu.
      for (let przod = 0; przod < 2; przod++) {
        for (const k of kropki) {
          const e0 = Math.min(1, Math.max(0, (czas - k.opozn) / 1.4))
          const e = 1 - Math.pow(1 - e0, 3)
          if (e <= 0) continue
          const x = k.sx + (k.x - k.sx) * e
          const y = k.sy + (k.y - k.sy) * e
          const z = k.sz + (k.z - k.sz) * e
          const x1 = x * ca + z * sa
          const z1 = -x * sa + z * ca
          const y2 = y * ct - z1 * st
          const z2 = y * st + z1 * ct
          if ((z2 >= 0) !== (przod === 1)) continue
          const persp = 1 / Math.max(0.35, 1 - z2 * 0.18)
          const d = (Math.max(-1, Math.min(1, z2)) + 1) / 2
          ctx.globalAlpha = (0.1 + 0.9 * d * d) * e
          ctx.fillStyle = k.kolor
          ctx.beginPath()
          ctx.arc(cx + x1 * R * persp, cy + y2 * R * persp, (1 + d * 2.2) * skala * persp, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.globalAlpha = 1
    }

    const petla = (t: number) => {
      rysuj(t)
      klatka = requestAnimationFrame(petla)
    }
    const wznow = () => {
      cancelAnimationFrame(klatka)
      klatka = 0
      if (spokojnie) return rysuj(performance.now())
      if (naEkranie && !document.hidden) {
        ost = performance.now()
        klatka = requestAnimationFrame(petla)
      }
    }
    const rozmiar = () => {
      const b = cv.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = b.width
      h = b.height
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (spokojnie || !klatka) rysuj(performance.now())
    }
    const ruch = (ev: PointerEvent) => {
      const b = cv.getBoundingClientRect()
      const nx = Math.max(-1, Math.min(1, ((ev.clientX - b.left) / b.width - 0.5) * 2))
      const ny = Math.max(-1, Math.min(1, ((ev.clientY - b.top) / b.height - 0.5) * 2))
      celTilt = -0.35 + ny * 0.45
      celYawDod = nx * 0.9
    }

    rozmiar()
    const ro = new ResizeObserver(rozmiar)
    ro.observe(cv)
    const io = new IntersectionObserver(([wpis]) => {
      naEkranie = wpis.isIntersecting
      wznow()
    })
    io.observe(cv)
    document.addEventListener("visibilitychange", wznow)
    if (!spokojnie) window.addEventListener("pointermove", ruch, { passive: true })
    wznow()

    return () => {
      cancelAnimationFrame(klatka)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener("visibilitychange", wznow)
      window.removeEventListener("pointermove", ruch)
    }
  }, [])

  return (
    <div className="stage gst" aria-hidden="true">
      <canvas ref={ref} className="kula-kropek" />
    </div>
  )
}
