"use client"

/**
 * Piłka 3D (scena obok formularza logowania)
 *
 * Co to jest: realistyczna piłka meczowa do siatkówki renderowana w WebGL (three.js):
 * żółte panele z wijącą się niebieską wstęgą, wgłębione szwy, faktura w dołeczki, materiał
 * z połyskiem i odbiciami otoczenia. Piłka obraca się, lekko podskakuje nad miękkim cieniem
 * i pochyla się za kursorem / palcem. Na start „wskakuje” z szybkim, zwalniającym obrotem.
 * Po kliknięciu „Załóż konto” (link do /rejestracja) przyspiesza i wlatuje w ekran (~0,45 s),
 * dopiero potem przechodzimy na rejestrację; granatowa scena przechodzi płynnie w scenę
 * rejestracji (@view-transition w nowy-wyglad.css).
 * Eksportuje: Pilka3D().
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi:
 * - three.js ładujemy dynamicznym importem, więc trafia tylko do paczki logowania.
 * - Model nie jest plikiem: kula + tekstury liczone raz przy starcie (kolor i mapa normalnych
 *   z wysokości: szwy jako rowki, panele lekko wypukłe, dołeczki). Wzór bez logo i napisów.
 *   Na telefonie tekstura 1024×512, na desktopie 2048×1024.
 * - Światło: otoczenie RoomEnvironment (bez zewnętrznych plików HDR) + ciepłe światło główne
 *   i niebieska kontra od tyłu, żeby piłka „siedziała” w granatowej scenie.
 * - Animacja staje, gdy scena jest poza ekranem albo karta jest w tle. „Ogranicz ruch”:
 *   jedna nieruchoma klatka, bez wlotu przed rejestracją.
 * - Czysto dekoracyjna (aria-hidden). Bez WebGL scena zostaje po prostu pusta.
 */
import { useEffect, useRef } from "react"

const ZOLTY = [255, 200, 0]
const NIEBIESKI = [24, 56, 178]
const POL_PASA = 0.36 // połowa szerokości niebieskiej wstęgi (układ ściany: -1..1)
const FALA = 0.32 // jak mocno wstęga się wygina

// Wzór piłki dla kierunku (x, y, z) na kuli: czy niebieski i odległość od najbliższego szwu.
function wzor(x: number, y: number, z: number): [boolean, number] {
  const ax = Math.abs(x)
  const ay = Math.abs(y)
  const az = Math.abs(z)
  let t: number, s: number, m: number, drugi: number, bok: boolean
  if (ax >= ay && ax >= az) [t, s, m, drugi, bok] = [y / ax, z / ax, ax, Math.max(ay, az), true]
  else if (ay >= az) [t, s, m, drugi, bok] = [z / ay, x / ay, ay, Math.max(ax, az), false]
  else [t, s, m, drugi, bok] = [x / az, y / az, az, Math.max(ax, ay), true]
  const tf = t + FALA * Math.sin(Math.PI * s)
  const d = Math.min(Math.abs(Math.abs(tf) - POL_PASA), ((m - drugi) / m) * 0.9)
  return [bok && Math.abs(tf) < POL_PASA, d]
}

// Tekstura koloru i mapa normalnych w rzucie walcowym (równoprostokątnym) dla SphereGeometry.
function teksturyPilki(W: number) {
  const H = W / 2
  const kolor = new ImageData(W, H)
  const normalne = new ImageData(W, H)
  const wys = new Float32Array(W * H)
  const k = 44 // gęstość dołeczków
  for (let j = 0; j < H; j++) {
    const th = ((j + 0.5) / H) * Math.PI
    const st = Math.sin(th)
    const y = Math.cos(th)
    for (let i = 0; i < W; i++) {
      const ph = ((i + 0.5) / W) * Math.PI * 2
      const x = -Math.cos(ph) * st
      const z = Math.sin(ph) * st
      const [nieb, d] = wzor(x, y, z)
      const fx = x * k - Math.floor(x * k) - 0.5
      const fy = y * k - Math.floor(y * k) - 0.5
      const fz = z * k - Math.floor(z * k) - 0.5
      const dolek = Math.max(0, 1 - Math.sqrt(fx * fx + fy * fy + fz * fz) / 0.45)
      const rowek = Math.exp(-((d / 0.016) ** 2))
      const w = Math.min(1, d / 0.13)
      const wypuklosc = 1 - (1 - w) * (1 - w)
      wys[j * W + i] = wypuklosc * 0.55 - rowek * 0.8 - dolek * dolek * 0.22
      const c = nieb ? NIEBIESKI : ZOLTY
      const ciemniej = 1 - rowek * 0.55 - (1 - wypuklosc) * 0.08
      const o = (j * W + i) * 4
      kolor.data[o] = c[0] * ciemniej
      kolor.data[o + 1] = c[1] * ciemniej
      kolor.data[o + 2] = c[2] * ciemniej
      kolor.data[o + 3] = 255
    }
  }
  const sila = 2.4 * (W / 2048)
  for (let j = 0; j < H; j++) {
    const st = Math.max(0.08, Math.sin(((j + 0.5) / H) * Math.PI))
    const g = Math.max(0, j - 1) * W
    const dol = Math.min(H - 1, j + 1) * W
    for (let i = 0; i < W; i++) {
      const l = wys[j * W + ((i - 1 + W) % W)]
      const p = wys[j * W + ((i + 1) % W)]
      const nx = (-(p - l) / 2 / st) * sila * (2048 / W)
      const ny = ((wys[dol + i] - wys[g + i]) / 2) * sila * (2048 / W)
      const dl = Math.hypot(nx, ny, 1)
      const o = (j * W + i) * 4
      normalne.data[o] = (nx / dl) * 127.5 + 127.5
      normalne.data[o + 1] = (ny / dl) * 127.5 + 127.5
      normalne.data[o + 2] = (1 / dl) * 127.5 + 127.5
      normalne.data[o + 3] = 255
    }
  }
  return { kolor, normalne }
}

function plotno(obraz: ImageData) {
  const c = document.createElement("canvas")
  c.width = obraz.width
  c.height = obraz.height
  c.getContext("2d")?.putImageData(obraz, 0, 0)
  return c
}

export function Pilka3D() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    let zniszczone = false
    let sprzataj = () => {}

    ;(async () => {
      const THREE = await import("three")
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js")
      if (zniszczone) return
      const spokojnie = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false

      let renderer: InstanceType<typeof THREE.WebGLRenderer>
      try {
        renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: "high-performance" })
      } catch {
        return // brak WebGL — zostaje sama granatowa scena
      }
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.NeutralToneMapping
      renderer.toneMappingExposure = 1

      const scena = new THREE.Scene()
      const pmrem = new THREE.PMREMGenerator(renderer)
      const otoczenie = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
      scena.environment = otoczenie

      const kamera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
      kamera.position.set(0, 0.25, 6.4)
      kamera.lookAt(0, 0, 0)

      const glowne = new THREE.DirectionalLight(0xfff1d6, 2.6)
      glowne.position.set(-3, 4, 5)
      const kontra = new THREE.DirectionalLight(0x6f8bff, 4)
      kontra.position.set(3.5, 1.5, -4)
      scena.add(glowne, kontra, new THREE.AmbientLight(0x2442d6, 0.25))

      const W = Math.min(window.innerWidth, window.innerHeight) < 700 ? 1024 : 2048
      const { kolor, normalne } = teksturyPilki(W)
      const mapa = new THREE.CanvasTexture(plotno(kolor))
      mapa.colorSpace = THREE.SRGBColorSpace
      mapa.anisotropy = renderer.capabilities.getMaxAnisotropy()
      const mapaN = new THREE.CanvasTexture(plotno(normalne))
      mapaN.anisotropy = mapa.anisotropy

      const kula = new THREE.SphereGeometry(1, 128, 96)
      const material = new THREE.MeshPhysicalMaterial({
        map: mapa,
        normalMap: mapaN,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughness: 0.55,
        clearcoat: 0.25,
        clearcoatRoughness: 0.35,
        envMapIntensity: 0.4,
      })
      const pilka = new THREE.Mesh(kula, material)
      const os = new THREE.Group() // pochylenie osi obrotu + reakcja na kursor
      os.add(pilka)
      scena.add(os)

      // Miękki cień na „podłodze” (płaszczyzna z gradientem).
      const cienC = document.createElement("canvas")
      cienC.width = cienC.height = 128
      const cctx = cienC.getContext("2d")
      if (cctx) {
        const g = cctx.createRadialGradient(64, 64, 0, 64, 64, 64)
        g.addColorStop(0, "rgba(0,0,0,0.55)")
        g.addColorStop(1, "rgba(0,0,0,0)")
        cctx.fillStyle = g
        cctx.fillRect(0, 0, 128, 128)
      }
      const cienTex = new THREE.CanvasTexture(cienC)
      const cienMat = new THREE.MeshBasicMaterial({ map: cienTex, transparent: true, depthWrite: false })
      const cienGeo = new THREE.PlaneGeometry(2.6, 2.6)
      const cien = new THREE.Mesh(cienGeo, cienMat)
      cien.rotation.x = -Math.PI / 2
      cien.position.y = -1.45
      scena.add(cien)

      let tilt = 0
      let celTilt = 0
      let skret = 0
      let celSkret = 0
      let yaw = 0.4
      const start = performance.now() - (spokojnie ? 10_000 : 0)
      let ost = performance.now()
      let klatka = 0
      let naEkranie = true
      let zoomOd = 0

      const rysuj = (teraz: number) => {
        const dt = Math.min(0.05, (teraz - ost) / 1000)
        ost = teraz
        const czas = (teraz - start) / 1000
        const e0 = Math.min(1, czas / 1.1)
        const z = zoomOd ? Math.min(1, (teraz - zoomOd) / 450) : 0
        if (!spokojnie) {
          yaw += dt * (0.6 + 8 * (1 - e0) ** 2 + 14 * z)
          const f = Math.min(1, dt * 3)
          tilt += (celTilt - tilt) * f
          skret += (celSkret - skret) * f
        }
        const c1 = 1.70158
        const wej = 1 + (c1 + 1) * (e0 - 1) ** 3 + c1 * (e0 - 1) ** 2
        const skok = spokojnie ? 0 : Math.abs(Math.sin(czas * 1.6)) * e0
        pilka.rotation.y = yaw
        os.rotation.set(0.32 + tilt, skret, 0.38)
        os.position.y = 0.1 + skok * 0.32
        const sk = Math.max(0.001, wej * (1 + 2.4 * z ** 3))
        os.scale.setScalar(sk)
        cien.scale.setScalar(Math.max(0.001, (1 - skok * 0.22) * e0))
        cienMat.opacity = (1 - skok * 0.35) * e0 * (1 - z)
        cv.style.opacity = String(1 - z * z)
        renderer.render(scena, kamera)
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
        if (!b.width || !b.height) return
        renderer.setSize(b.width, b.height, false)
        kamera.aspect = b.width / b.height
        kamera.updateProjectionMatrix()
        if (spokojnie || !klatka) rysuj(performance.now())
      }
      const ruch = (ev: PointerEvent) => {
        const b = cv.getBoundingClientRect()
        celSkret = Math.max(-1, Math.min(1, ((ev.clientX - b.left) / b.width - 0.5) * 2)) * 0.5
        celTilt = Math.max(-1, Math.min(1, ((ev.clientY - b.top) / b.height - 0.5) * 2)) * 0.35
      }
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

      sprzataj = () => {
        cancelAnimationFrame(klatka)
        ro.disconnect()
        io.disconnect()
        document.removeEventListener("visibilitychange", wznow)
        window.removeEventListener("pointermove", ruch)
        document.removeEventListener("click", klik)
        kula.dispose()
        material.dispose()
        mapa.dispose()
        mapaN.dispose()
        cienGeo.dispose()
        cienMat.dispose()
        cienTex.dispose()
        otoczenie.dispose()
        pmrem.dispose()
        renderer.dispose()
      }
    })()

    return () => {
      zniszczone = true
      sprzataj()
    }
  }, [])

  return (
    <div className="stage gst" aria-hidden="true">
      <canvas ref={ref} className="pilka-3d" />
    </div>
  )
}
