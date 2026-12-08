"use client"

/**
 * Piłka 3D (scena obok formularza logowania)
 *
 * Co to jest: zwykła piłka do siatkówki — panele w pasy, szwy, cieniowanie z połyskiem —
 * płynnie obracająca się w 3D nad granatową sceną. Po wejściu na stronę piłka „wskakuje”
 * z szybkim obrotem, który zwalnia; potem lekko podskakuje (cień pod nią rośnie i maleje)
 * i pochyla się za kursorem / palcem.
 * Po kliknięciu „Załóż konto” (link do /rejestracja) piłka przyspiesza i „wlatuje” w ekran
 * (~0,45 s), dopiero potem przechodzimy na rejestrację; tam granatowa scena przechodzi płynnie
 * w scenę rejestracji (przejście między stronami: @view-transition w nowy-wyglad.css).
 * Eksportuje: Pilka3D().
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi:
 * - Bez bibliotek 3D: piłkę rysujemy piksel po pikselu na małym buforze (dla każdego piksela
 *   liczymy normalną kuli, obracamy ją do układu piłki, wybieramy kolor panelu i cieniujemy:
 *   rozproszenie + połysk + niebieska poświata krawędzi). Bufor ma maks. 360 px, więc
 *   klatka to ~100 tys. pikseli — płynnie także na telefonie.
 * - Wzór: piłka meczowa z falującymi panelami — w każdej z 6 grup żółte panele i wygięty
 *   w „S” niebieski pas (na 4 ścianach, razem jedna wstęga), lekka faktura w kropeczki; bez logo i napisów. Panele są lekko
 *   „wypukłe” — przyciemnione przy szwach.
 * - Animacja staje, gdy scena jest poza ekranem albo karta jest w tle; dpr ograniczone do 2.
 * - „Ogranicz ruch” w systemie: jedna nieruchoma klatka.
 * - Czysto dekoracyjna (aria-hidden).
 */
import { useEffect, useRef } from "react"

const ZOLTY = [255, 206, 24]
const NIEBIESKI = [30, 58, 196]
const POL_PASA = 0.36 // połowa szerokości niebieskiego pasa (w układzie ściany: -1..1)
const FALA = 0.32 // jak mocno pas się wygina
// Światło z lewej-góry-przodu (układ widoku: x w prawo, y w dół, z do patrzącego).
const L = (() => {
  const v = [-0.45, -0.6, 0.66]
  const d = Math.hypot(v[0], v[1], v[2])
  return v.map((c) => c / d)
})()
const H = (() => {
  const v = [L[0], L[1], L[2] + 1]
  const d = Math.hypot(v[0], v[1], v[2])
  return v.map((c) => c / d)
})()

export function Pilka3D() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext("2d")
    const bufor = document.createElement("canvas")
    const bctx = bufor.getContext("2d")
    if (!cv || !ctx || !bctx) return
    const spokojnie = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false

    let w = 0
    let h = 0
    let dpr = 1
    let S = 0
    let obraz: ImageData | null = null
    let yaw = 0.5
    let tilt = -0.42
    let celTilt = -0.42
    let yawDod = 0
    let celYawDod = 0
    const start = performance.now() - (spokojnie ? 10_000 : 0)
    let ost = performance.now()
    let klatka = 0
    let naEkranie = true
    let zoomOd = 0 // czas startu „wlotu” przed przejściem na rejestrację (0 = brak)

    // Rysuje samą piłkę do bufora S×S dla macierzy obrotu m (widok → piłka).
    const renderujPilke = (m: number[]) => {
      if (!obraz) return
      const px = obraz.data
      const pol = S / 2
      for (let j = 0; j < S; j++) {
        const y = (j + 0.5 - pol) / pol
        for (let i = 0; i < S; i++) {
          const o = (j * S + i) * 4
          const x = (i + 0.5 - pol) / pol
          const r2 = x * x + y * y
          const d = Math.sqrt(r2)
          const alfa = Math.min(1, Math.max(0, (1 - d) * pol + 0.5))
          if (alfa <= 0) {
            px[o + 3] = 0
            continue
          }
          const nz = Math.sqrt(Math.max(0, 1 - r2))
          // Normalna w układzie piłki.
          const bx = m[0] * x + m[1] * y + m[2] * nz
          const by = m[3] * x + m[4] * y + m[5] * nz
          const bz = m[6] * x + m[7] * y + m[8] * nz
          const ax = Math.abs(bx)
          const ay = Math.abs(by)
          const az = Math.abs(bz)
          // t = położenie w poprzek pasa, s = wzdłuż pasa (oba -1..1 w obrębie ściany).
          let t: number, s: number, mx: number, drugi: number, bok: boolean
          if (ax >= ay && ax >= az) [t, s, mx, drugi, bok] = [by / ax, bz / ax, ax, Math.max(ay, az), true]
          else if (ay >= az) [t, s, mx, drugi, bok] = [bz / ay, bx / ay, ay, Math.max(ax, az), false]
          else [t, s, mx, drugi, bok] = [bx / az, by / az, az, Math.max(ax, ay), true]
          const tf = t + FALA * Math.sin(Math.PI * s)
          const dSc = Math.min(Math.abs(Math.abs(tf) - POL_PASA), ((mx - drugi) / mx) * 0.9)
          // Niebieski pas tylko na 4 ścianach „równika” — razem tworzą jedną wijącą się
          // wstęgę na żółtej piłce; na biegunach same żółte panele.
          const baza = bok && Math.abs(tf) < POL_PASA ? NIEBIESKI : ZOLTY
          // Wypukłość panelu: ciemniej przy szwie (szew to miękkie zagłębienie, nie kreska).
          const k = Math.min(1, dSc / 0.1)
          const fakt = 1 + 0.045 * Math.sin(bx * 170) * Math.sin(by * 170) * Math.sin(bz * 170)
          const wyp = (0.64 + 0.36 * (1 - (1 - k) * (1 - k) * (1 - k))) * fakt
          const ndl = x * L[0] + y * L[1] + nz * L[2]
          const swiatlo = (0.32 + 0.78 * Math.max(0, ndl)) * wyp
          const ndh = Math.max(0, x * H[0] + y * H[1] + nz * H[2])
          const polysk = Math.pow(ndh, 48) * 200 * wyp + Math.pow(ndh, 8) * 22
          const brzeg = Math.pow(1 - nz, 3) * 90
          px[o] = baza[0] * swiatlo + polysk + brzeg * 0.45
          px[o + 1] = baza[1] * swiatlo + polysk + brzeg * 0.6
          px[o + 2] = baza[2] * swiatlo + polysk + brzeg
          px[o + 3] = alfa * 255
        }
      }
      bctx.putImageData(obraz, 0, 0)
    }

    const rysuj = (teraz: number) => {
      const dt = Math.min(0.05, (teraz - ost) / 1000)
      ost = teraz
      const czas = (teraz - start) / 1000
      // Wejście: szybki obrót zwalniający do spokojnego tempa + „wskoczenie” piłki.
      const e0 = Math.min(1, czas / 1.1)
      const z = zoomOd ? Math.min(1, (teraz - zoomOd) / 450) : 0
      if (!spokojnie) {
        yaw += dt * (0.55 + 7 * Math.pow(1 - e0, 2) + 14 * z)
        const f = Math.min(1, dt * 3)
        tilt += (celTilt - tilt) * f
        yawDod += (celYawDod - yawDod) * f
      }
      const c1 = 1.70158
      const wej = 1 + (c1 + 1) * Math.pow(e0 - 1, 3) + c1 * Math.pow(e0 - 1, 2)

      ctx.clearRect(0, 0, w, h)
      const R = Math.min(w, h) * 0.32
      const skok = spokojnie ? 0 : Math.abs(Math.sin(czas * 1.6)) * e0
      const cx = w / 2
      const cy = h * 0.46 - skok * R * 0.14
      const Rw = R * wej * (1 + 2.2 * z * z * z)

      const podloga = h * 0.46 + R * 1.25
      ctx.globalAlpha = (0.32 - skok * 0.12) * e0
      ctx.fillStyle = "#000"
      ctx.beginPath()
      ctx.ellipse(cx, podloga, R * (0.8 - skok * 0.2), R * 0.13, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = e0
      const g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.8)
      g.addColorStop(0, "rgba(255,209,42,0.14)")
      g.addColorStop(1, "rgba(255,209,42,0)")
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 1

      // Macierz widok → piłka = (Rx(tilt)·Ry(yaw))ᵀ.
      const a = yaw + yawDod
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      const ct = Math.cos(tilt)
      const st = Math.sin(tilt)
      renderujPilke([ca, -sa * st, -sa * ct, 0, ct, -st, sa, ca * st, ca * ct])
      ctx.globalAlpha = 1 - z * z
      if (Rw > 0) ctx.drawImage(bufor, cx - Rw, cy - Rw, Rw * 2, Rw * 2)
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
      ctx.imageSmoothingQuality = "high"
      S = Math.max(64, Math.min(360, Math.round(Math.min(w, h) * 0.64 * dpr)))
      bufor.width = S
      bufor.height = S
      obraz = bctx.createImageData(S, S)
      if (spokojnie || !klatka) rysuj(performance.now())
    }
    const ruch = (ev: PointerEvent) => {
      const b = cv.getBoundingClientRect()
      const nx = Math.max(-1, Math.min(1, ((ev.clientX - b.left) / b.width - 0.5) * 2))
      const ny = Math.max(-1, Math.min(1, ((ev.clientY - b.top) / b.height - 0.5) * 2))
      celTilt = -0.42 + ny * 0.45
      celYawDod = nx * 0.9
    }

    // „Załóż konto”: najpierw wlot piłki, potem zwykłe przejście na /rejestrację.
    const klik = (ev: MouseEvent) => {
      const a = (ev.target as Element | null)?.closest?.('a[href="/rejestracja"]') as HTMLAnchorElement | null
      if (!a || spokojnie || zoomOd || !klatka || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return
      ev.preventDefault()
      zoomOd = performance.now()
      window.setTimeout(() => window.location.assign(a.href), 450)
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
    document.addEventListener("click", klik)
    wznow()

    return () => {
      cancelAnimationFrame(klatka)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener("visibilitychange", wznow)
      window.removeEventListener("pointermove", ruch)
      document.removeEventListener("click", klik)
    }
  }, [])

  return (
    <div className="stage gst" aria-hidden="true">
      <canvas ref={ref} className="pilka-3d" />
    </div>
  )
}
