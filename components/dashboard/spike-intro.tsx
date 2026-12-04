"use client"

/**
 * Intro "Ścięcie" — pełnoekranowa animacja sterowana scrollem na górze dashboardu
 *
 * Co to jest: Przypięta (sticky) scena na cały ekran: hala z trybunami, bandami ESCO i boiskiem
 * w perspektywie; zawodnik robi rozbieg, wyskok i ścięcie, a kamera jedzie za akcją (zbliżenie
 * na start, odjazd za piłką, uderzenie w parkiet). Na koniec piłka odbija się, zatrzymuje w kadrze
 * i kamera wjeżdża w nią, aż granatowy panel wypełni ekran — na nim napis końcowy, a pod spodem
 * (po dalszym scrollu) ciemna karta meczu. Animacja NIE leci sama — postęp przewijania (0 → 1)
 * steruje klatką, więc scroll w górę cofa ruch. Na telefonie/tablecie (też PWA na iPhonie) intro
 * leci samo jak ekran startowy: nakładka na cały ekran, na końcu czeka, aż dashboard wczyta dane
 * (prop `ready`, najwyżej kilka sekund), i znika, odsłaniając gotową stronę.
 * Eksportuje: `SpikeIntro` (scena) i `useSpikeIntro()` (czy pokazać intro i w jakim trybie:
 * "scroll" albo "auto").
 * Robi: GSAP ScrollTrigger (scrub) liczy postęp sekcji w przewijanym kontenerze strony
 * (element z `data-scroll-root` w app/page.tsx — NIE window, bo dashboard przewija własny div);
 * Lenis wygładza scroll kółkiem myszy w tym samym kontenerze, dopóki intro jest na stronie, i
 * ogranicza prędkość w animowanej części (całość najszybciej w SCROLL_MIN_SECONDS), żeby tempo
 * akcji nie zależało od tego, jak mocno ktoś kręci kółkiem.
 * Po ostatniej klatce każdy ruch w dół (i przycisk "Pomiń") płynnie przewozi do karty
 * "Najbliższe spotkanie" — element z `data-intro-target` w app/page.tsx. Gdy scena całkiem
 * odjedzie, intro znika ze strony (scroll korygowany bez skoku) — do animacji nie da się wrócić.
 * W prawym górnym rogu: "Zaloguj się" (link do /login, zawsze widoczny) i "Pomiń".
 * Ruch, kamera i tor piłki są w `spike-intro-rig.ts` (czysta matematyka) — tutaj tylko rysunek.
 * Używany przez: app/page.tsx (nad nagłówkiem, zamiast kafla sponsora ESCO — ten wraca, gdy
 * intro nie jest pokazywane; w scenie logo ESCO jest na bandach reklamowych).
 * Uwagi: Pokazywane raz na sesję karty (sessionStorage `volley_intro_seen`); `?intro=1`
 * w adresie wymusza je, a `?intro=auto` / `?intro=scroll` także tryb (do testów). Przy `prefers-reduced-motion` intro się nie pokazuje.
 * Scena to dwa SVG z tą samą "kamerą" (viewBox): tło (hala, parkiet) i pierwszy plan (siatka,
 * zawodnik, piłka) — między nimi są wielkie napisy, żeby były ZA zawodnikiem, a przed trybunami.
 * Celowo bez filtrów SVG (blur itp.) — przerysowanie ich co klatkę dławiło telefony; poświaty
 * to gradienty radialne.
 */

import { useEffect, useId, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useGSAP } from "@gsap/react"
import Lenis from "lenis"
import { Oswald, Space_Grotesk } from "next/font/google"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import {
  BALL_R,
  BODY,
  CAM,
  CONTACT,
  FLOOR_Y_P,
  LAND,
  NET_BOTTOM,
  NET_TOP,
  NET_Z0,
  NET_Z1,
  POST_Z_FAR,
  POST_Z_NEAR,
  P_HIT,
  P_LAND,
  S_P,
  Z_P,
  add,
  BALL_PANELS,
  ballAt,
  ballSpinAt,
  cameraAt,
  capsule,
  capsule2,
  clamp01,
  gazeAt,
  project,
  skeletonAt,
  smoothClosed,
  toScreen,
  type P2,
  type Skeleton,
  type V2,
} from "./spike-intro-rig"

gsap.registerPlugin(ScrollTrigger, useGSAP)

const display = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700"] })
const score = Oswald({ subsets: ["latin"], weight: ["500", "600", "700"] })

const INK = "#0B1120"
const COBALT = "#2C4BFF"
const YELLOW = "#FFD23F"
const CORAL = "#FF5A5F"

// Kolory zawodnika: bliższa strona ciała jaśniejsza, dalsza lekko w cieniu. Uwaga: zbyt ciemna
// dalsza noga (szara skarpeta/but, brązowa skóra) wyglądała jak proteza — cień ma być delikatny.
const C = {
  skin: "#C98D66",
  skinHi: "#F2C6A0",
  skinShade: "#B07A55",
  skinFar: "#A56F4D",
  jersey: COBALT,
  jerseyFar: "#2439C4",
  shorts: "#111833",
  shortsFar: "#0C1226",
  sock: "#EEF1F7",
  sockFar: "#CDD2DF",
  shoe: "#FFFFFF",
  shoeFar: "#D6DBE7",
  pad: "#262C44",
  padFar: "#1D2236",
  hair: "#24170F",
}

type Tri = [number, number, number]

// Kontur koszulki w układzie tułowia: u = ułamek długości tułowia (0 = staw biodrowy, 1 = bark),
// v = metry (+ przód, − tył). Klatka z przodu, łopatki i lędźwie z tyłu, dół na wysokości bioder
// (poprzednia "kapsuła" sięgała do pół uda i zakrywała szyję — stąd wrażenie worka i garbu).
const JERSEY: [number, number][] = [
  [-0.08, 0.1],
  [0.12, 0.104],
  [0.32, 0.108],
  [0.55, 0.124],
  [0.74, 0.13],
  [0.9, 0.104],
  [0.99, 0.072],
  // kołnierz: z przodu nisko (wcięcie mostka), z tyłu wyżej (mięsień czworoboczny) — szyja nie
  // wystaje wtedy jak tyczka nad barkami
  [1.03, 0.04],
  [1.09, -0.004],
  [1.11, -0.04],
  [1.04, -0.08],
  [0.9, -0.108],
  [0.72, -0.12],
  [0.5, -0.102],
  [0.28, -0.088],
  [0.08, -0.106],
  [-0.08, -0.11],
  [-0.11, -0.04],
  [-0.11, 0.04],
]
// Spodenki wokół miednicy (z pośladkami z tyłu); nogawki dorysowuje się osobno wzdłuż ud
const SHORTS: [number, number][] = [
  [0.12, 0.106],
  [-0.02, 0.116],
  [-0.2, 0.098],
  [-0.27, 0.0],
  [-0.24, -0.1],
  [-0.12, -0.134],
  [0.02, -0.124],
  [0.12, -0.108],
]
// But (sneaker) względem kostki: [wzdłuż stopy, w górę] w metrach
const SHOE: [number, number][] = [
  [-0.082, 0.0],
  [-0.045, 0.034],
  [0.035, 0.026],
  [0.09, -0.008],
  [0.19, -0.03],
  [0.22, -0.056],
  [0.188, -0.08],
  [0.05, -0.082],
  [-0.07, -0.081],
  [-0.088, -0.046],
]
const SHOE_STRIPE: [number, number][] = [
  [-0.08, -0.064],
  [0.2, -0.066],
  [0.208, -0.055],
  [-0.084, -0.051],
]
// Profil głowy (w promieniach głowy, twarz w stronę +x): potylica, czoło, nos, usta, broda, żuchwa
const HEAD_PROFILE: [number, number][] = [
  [-1.0, 0.02],
  [-0.88, -0.55],
  [-0.45, -0.98],
  [0.15, -1.05],
  [0.62, -0.82],
  [0.88, -0.45],
  [0.93, -0.18],
  [0.97, -0.05],
  [1.13, 0.2],
  [0.97, 0.3],
  [1.0, 0.42],
  [0.95, 0.54],
  [0.92, 0.72],
  [0.72, 0.88],
  [0.35, 0.86],
  [0.02, 0.62],
  [-0.42, 0.6],
  [-0.82, 0.42],
]
const HAIR: [number, number][] = [
  [0.64, -0.74],
  [0.2, -1.1],
  [-0.45, -1.05],
  [-0.96, -0.58],
  [-1.06, 0.0],
  [-0.9, 0.4],
  [-0.62, 0.22],
  [-0.44, -0.2],
  [-0.1, -0.52],
  [0.36, -0.6],
]
const HEAD_R = BODY.headR * S_P
const headPath = (pts: [number, number][]) => smoothClosed(pts.map(([x, y]) => ({ x: x * HEAD_R, y: y * HEAD_R })))
const HEAD_D = headPath(HEAD_PROFILE)
const HAIR_D = headPath(HAIR)

const SEEN_KEY = "volley_intro_seen"

/**
 * Jak intro jest prowadzone: "scroll" — klatkę wyznacza przewijanie (komputer z myszą/gładzikiem);
 * "auto" — leci samo jak ekran startowy (telefon/tablet, w tym PWA na iPhonie: tam intro przy
 * starcie apki daje czas na wczytanie danych, a przewijanie palcem przez 3,6 ekranu było męczące).
 */
export type SpikeIntroMode = "scroll" | "auto"

/**
 * Czy i jak pokazać intro (null = wcale) — liczone raz przy montażu strony, stała wartość do
 * końca jej życia. `?intro=1` wymusza intro, `?intro=auto` / `?intro=scroll` także tryb (do testów).
 */
export function useSpikeIntro(): SpikeIntroMode | null {
  const [mode] = useState<SpikeIntroMode | null>(() => {
    if (typeof window === "undefined") return null
    try {
      const forced = new URLSearchParams(window.location.search).get("intro")
      if (forced === "auto" || forced === "scroll") return forced
      const device: SpikeIntroMode = window.matchMedia("(hover: none) and (pointer: coarse)").matches ? "auto" : "scroll"
      if (forced === "1") return device
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null
      return sessionStorage.getItem(SEEN_KEY) !== "1" ? device : null
    } catch {
      return null
    }
  })
  return mode
}

// ────────────────────────────────────────────────────────────────
// STATYCZNA GEOMETRIA HALI (liczona raz, w jednostkach SVG)
// ────────────────────────────────────────────────────────────────
const f1 = (v: number) => v.toFixed(1)
// Kadr i piłka przy końcowym zoomie: widok ma wtedy ~2 jednostki wysokości, więc zaokrąglenie
// do 0,1 przesuwałoby piłkę o kilkadziesiąt pikseli i kadr skakałby przy każdym kroku scrolla.
const f4 = (v: number) => v.toFixed(4)
const pt = (X: number, Y: number, Z: number) => {
  const q = project(X, Y, Z)
  return `${f1(q.x)},${f1(q.y)}`
}
const poly = (...pts: [number, number, number][]) => pts.map(([X, Y, Z]) => pt(X, Y, Z)).join(" ")
const floorRect = (x0: number, x1: number, z0: number, z1: number) =>
  poly([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1])
/** Pionowy prostokąt równoległy do ekranu (ściana, słupek, banda) — w rzucie to zwykły prostokąt. */
const wallRect = (x0: number, x1: number, y0: number, y1: number, z: number) => {
  const a = project(x0, y1, z)
  const b = project(x1, y0, z)
  return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y }
}

const Z_WALL = 14
const Z_BOARDS = 12.5
const S_W = CAM.F / (Z_WALL - CAM.Z)

// Linie boiska (5 cm): wzdłuż X (linie boczne) i wzdłuż Z (końcowe, ataku, środkowa)
const LINE = 0.05
const COURT_LINES = [
  floorRect(-9, 9, -LINE / 2, LINE / 2),
  floorRect(-9, 9, 9 - LINE / 2, 9 + LINE / 2),
  ...[-9, -3, 0, 3, 9].map((x) => floorRect(x - LINE / 2, x + LINE / 2, 0, 9)),
]

// Publiczność: kafelek wzoru 3 m × 0,9 m (6 miejsc × 2 rzędy), deterministycznie "losowy"
const SEAT_W = 0.5 * S_W
const ROW_H = 0.45 * S_W
const CROWD_TILE_W = 6 * SEAT_W
const CROWD_TILE_H = 2 * ROW_H
// stonowane — publiczność ma być tłem, nie konkurować z zawodnikiem (jaskrawe kolory odciągały wzrok)
const BODY_COLORS = ["#26325A", "#33294F", "#1C3F58", "#4A2A34", "#283F33", "#3C3C47", "#27346E", "#6E5F2C", "#563226", "#1E2A45"]
const HEAD_COLORS = ["#C48A63", "#8D5A3B", "#E1B08A", "#3A2A20", "#B97A55", "#5A3A28"]
const CROWD_TILE = (() => {
  let seed = 7
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
  const people: { x: number; y: number; body: string; head: string; h: number }[] = []
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      if (rnd() < 0.12) continue // puste miejsce
      people.push({
        x: (i + 0.5) * SEAT_W + (rnd() - 0.5) * SEAT_W * 0.3,
        y: row * ROW_H,
        body: BODY_COLORS[Math.floor(rnd() * BODY_COLORS.length)],
        head: HEAD_COLORS[Math.floor(rnd() * HEAD_COLORS.length)],
        h: (rnd() - 0.5) * ROW_H * 0.25,
      })
    }
  }
  return people
})()

const STANDS = wallRect(-40, 40, 1.0, 9.2, Z_WALL)
const WALL = wallRect(-40, 40, 0, 9.6, Z_WALL)
const CEILING = wallRect(-60, 60, 9.6, 60, Z_WALL)
const RAILINGS = [1.0, 3.7, 6.4].map((y) => wallRect(-40, 40, y, y + 0.06, Z_WALL))
const AISLES = [-18, -9, 0, 9, 18].map((x) => wallRect(x - 0.6, x + 0.6, 1.0, 9.2, Z_WALL))

const BOARD_SEGMENTS = Array.from({ length: 10 }, (_, k) => {
  const x0 = -15 + k * 3
  const r = wallRect(x0 + 0.04, x0 + 2.96, 0, 0.9, Z_BOARDS)
  const c = project(x0 + 1.5, 0.45, Z_BOARDS)
  return { ...r, cx: c.x, cy: c.y, s: c.s, logo: k % 2 === 0 }
})

const LAMPS = [-12, -6, 0, 6, 12].map((x) => {
  const c = project(x, 8.6, 5)
  return { x: c.x, y: c.y, s: c.s, X: x }
})
const BEAMS = [-6, 0, 6].map((x) => poly([x - 0.35, 8.5, 5], [x + 0.35, 8.5, 5], [x + 2.6, 0, 5], [x - 2.6, 0, 5]))
const TRUSS = wallRect(-40, 40, 8.72, 8.8, 5)

const SPOT = (() => {
  const c = project(-1.5, 0, Z_P + 1.2)
  return { cx: c.x, cy: c.y, rx: 6.5 * c.s, ry: 6.5 * c.s * (CAM.Y / (Z_P + 1.2 - CAM.Z)) }
})()
const BOARD_REFLECTION = poly([-15, 0, Z_BOARDS], [15, 0, Z_BOARDS], [15, -0.9, Z_BOARDS], [-15, -0.9, Z_BOARDS])

// Siatka: część bliższa kamerze (przed płaszczyzną zawodnika) i dalsza (za nią)
function netPart(z0: number, z1: number) {
  let mesh = ""
  for (let z = z0; z <= z1 + 1e-6; z += 0.25) {
    const a = project(0, NET_BOTTOM, z)
    const b = project(0, NET_TOP, z)
    mesh += `M${f1(a.x)} ${f1(a.y)}L${f1(b.x)} ${f1(b.y)}`
  }
  for (let y = NET_BOTTOM; y <= NET_TOP + 1e-6; y += 0.1) {
    const a = project(0, y, z0)
    const b = project(0, y, z1)
    mesh += `M${f1(a.x)} ${f1(a.y)}L${f1(b.x)} ${f1(b.y)}`
  }
  const top = poly([0, NET_TOP, z0], [0, NET_TOP, z1], [0, NET_TOP - 0.07, z1], [0, NET_TOP - 0.07, z0])
  const bottom = poly([0, NET_BOTTOM + 0.05, z0], [0, NET_BOTTOM + 0.05, z1], [0, NET_BOTTOM, z1], [0, NET_BOTTOM, z0])
  const bands = [0, 9]
    .filter((z) => z >= z0 && z <= z1)
    .map((z) => poly([0, NET_BOTTOM, z], [0, NET_TOP, z], [0, NET_TOP, z + 0.05], [0, NET_BOTTOM, z + 0.05]))
  const antennas = [0, 9]
    .filter((z) => z >= z0 && z <= z1)
    .map((z) => {
      const a = project(0, NET_BOTTOM, z)
      const b = project(0, NET_TOP + 0.8, z)
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, w: Math.max(1.2, 0.022 * a.s), dash: 0.1 * a.s }
    })
  return { mesh, top, bottom, bands, antennas }
}
const NET_FAR = netPart(Z_P, NET_Z1)
const NET_NEAR = netPart(NET_Z0, Z_P)

function postAt(z: number, netEnd: number) {
  const s = project(0, 0, z).s
  const cable = [project(0, NET_TOP, z), project(0, NET_TOP, netEnd)]
  return {
    pole: wallRect(-0.045, 0.045, 0, 2.55, z),
    pad: wallRect(-0.17, 0.17, 0, 1.85, z),
    stripe: wallRect(-0.17, 0.17, 1.52, 1.62, z),
    cable: { x1: cable[0].x, y1: cable[0].y, x2: cable[1].x, y2: cable[1].y, w: Math.max(1, 0.015 * s) },
    rx: 0.05 * s,
  }
}
const POST_NEAR = postAt(POST_Z_NEAR, NET_Z0)
const POST_FAR = postAt(POST_Z_FAR, NET_Z1)

// Odłamki gumy/kurzu przy uderzeniu piłki w parkiet
const PARTICLES = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2 + (i % 3) * 0.4
  return { dx: Math.cos(a), dz: Math.sin(a), v: 1.2 + (i % 4) * 0.55, vy: 1.4 + (i % 5) * 0.5 }
})

const BIG_WORDS = ["Rozbieg", "Wyskok", "Atak"]

// Piłka w panele jak prawdziwa (6 ścian × 3 pasy, rzut na kulę — `BALL_PANELS` z rigu, liczone
// raz przy imporcie); obrót to już tylko `rotate` całej grupy (`ballSpinAt`).
const BALL_COLORS = [YELLOW, "#F4F6FB", "#1F49C9"] as const

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

// Po dojechaniu do karty meczu scena znika na dobre (odmontowana — Lenis, GSAP i ScrollTrigger
// sprzątają się same), żeby nie dało się już przewinąć z powrotem do animacji.
// `ready` = dane dashboardu już są (w trybie "auto" koniec intro czeka na nie, patrz AUTO_*).
export function SpikeIntro({ mode, ready = true }: { mode: SpikeIntroMode; ready?: boolean }) {
  const [done, setDone] = useState(false)
  if (done) return null
  return <SpikeIntroScene mode={mode} ready={ready} onDone={() => setDone(true)} />
}

// Tryb "scroll" (komputer): najkrótszy czas przejścia całej animacji przy dowolnie szybkim kręceniu
// kółkiem — szybszy scroll nie przyspiesza już akcji (patrz `virtualScroll` przy Lenisie).
const SCROLL_MIN_SECONDS = 6

// Tryb "auto" (telefon): pauza na "Gotowy na mecz?", sama akcja, chwila na napisie końcowym,
// potem czekanie na dane (najwyżej AUTO_WAIT_MAX — dashboard ma i tak własne ładowanie) i
// przenikanie do dashboardu. Razem ok. 9–10 s przy szybkim internecie.
const AUTO_LEAD = 0.8
// Tempo osi: [postęp p, sekunda od startu akcji]. Po zbiciu celowo wolniej — przy równym tempie
// odbicie piłki i wjazd kamery trwały niecałe 2 s i na telefonie nie było widać, że to zoom w piłkę.
const AUTO_PACE: [number, number][] = [
  [0, 0],
  [0.68, 3.2], // rozbieg, wyskok, uderzenie
  [0.755, 3.8], // lot piłki do parkietu
  [0.86, 5.4], // odbicia i toczenie (kamera już przy piłce, zoom rusza)
  [1, 7.6], // zoom w granatowy panel i napis końcowy
]
const AUTO_DURATION = AUTO_PACE[AUTO_PACE.length - 1][1]
/** Czas (0–1) → postęp osi intro według AUTO_PACE (odcinkami liniowo). */
const autoPace = (t: number) => {
  const sec = t * AUTO_DURATION
  for (let i = 1; i < AUTO_PACE.length; i++) {
    const [p0, s0] = AUTO_PACE[i - 1]
    const [p1, s1] = AUTO_PACE[i]
    if (sec <= s1) return p0 + ((p1 - p0) * (sec - s0)) / (s1 - s0)
  }
  return 1
}
const AUTO_HOLD = 1.0
const AUTO_WAIT_MAX = 4
const AUTO_FADE = 0.5

function SpikeIntroScene({ mode, ready, onDone }: { mode: SpikeIntroMode; ready: boolean; onDone: () => void }) {
  const auto = mode === "auto"
  const readyRef = useRef(ready)
  useEffect(() => {
    readyRef.current = ready
  }, [ready])
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "")
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const bgRef = useRef<SVGSVGElement>(null)
  const fgRef = useRef<SVGSVGElement>(null)
  const lenisRef = useRef<Lenis | null>(null)
  const els = useRef<Record<string, Element | null>>({})
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([])
  const introRef = useRef<HTMLDivElement>(null)
  const statRef = useRef<HTMLDivElement>(null)
  const outroRef = useRef<HTMLDivElement>(null)
  const navyRef = useRef<HTMLDivElement>(null)
  const skipRef = useRef<HTMLButtonElement>(null)
  const speedRef = useRef<HTMLSpanElement>(null)
  // przejazd do karty "Najbliższe spotkanie" — ustawiany w useGSAP, używany też przez "Pomiń"
  const skipToHero = useRef<(() => void) | null>(null)

  const r = (key: string) => (el: Element | null) => {
    els.current[key] = el
  }

  // Zapamiętaj, że intro już było w tej sesji — dopiero tutaj (gdy scena faktycznie się
  // zamontowała), a nie w useSpikeIntro: strona "/" montuje się też na chwilę przed
  // przekierowaniem niezalogowanego na /login i wtedy intro "przepadłoby" bez obejrzenia.
  useEffect(() => {
    try {
      sessionStorage.setItem(SEEN_KEY, "1")
    } catch {}
  }, [])

  // Lenis — płynny scroll kółkiem myszy w kontenerze dashboardu (na dotyku zostaje natywny).
  useEffect(() => {
    const wrapper = sectionRef.current?.closest<HTMLElement>("[data-scroll-root]")
    if (!wrapper || auto) return
    const lenis = new Lenis({
      wrapper,
      content: wrapper.querySelector("main") ?? wrapper,
      autoRaf: false,
      // modale z własnym scrollem (overflow-y-auto) mają przewijać siebie, nie stronę pod spodem
      allowNestedScroll: true,
      // Limit prędkości w animowanej części intro: cel scrolla może wyprzedzić bieżącą pozycję
      // najwyżej o `lead`, więc nawet szybkie kręcenie kółkiem nie przyspiesza animacji ponad
      // SCROLL_MIN_SECONDS na całość — tempo jest równe, a nie zależne od siły gestu.
      virtualScroll: (data) => {
        const section = sectionRef.current
        if (!section) return true
        const start = section.offsetTop
        const end = section.offsetTop + section.offsetHeight - wrapper.clientHeight
        const cur = lenis.animatedScroll
        if (cur < start - 1 || cur > end + 1) return true // poza animacją scroll działa normalnie
        // Lenis dociąga pozycję do celu wykładniczo (lerp co 1/60 s), czyli przy stałym wyprzedzeniu
        // jedzie z prędkością ≈ lead · lerp · 60 px/s
        const lead = (end - start) / (SCROLL_MIN_SECONDS * lenis.options.lerp * 60)
        const target = lenis.targetScroll
        // nigdy nie cofamy celu (gdyby był już dalej po wcześniejszych zdarzeniach) — tylko nie dokładamy
        if (data.deltaY > 0) data.deltaY = Math.max(0, Math.min(target + data.deltaY, Math.max(target, cur + lead)) - target)
        else if (data.deltaY < 0) data.deltaY = Math.min(0, Math.max(target + data.deltaY, Math.min(target, cur - lead)) - target)
        return true
      },
    })
    lenisRef.current = lenis
    lenis.on("scroll", ScrollTrigger.update)
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(tick)
      gsap.ticker.lagSmoothing(500, 33)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [auto])

  useGSAP(
    () => {
      const section = sectionRef.current
      const stage = stageRef.current
      const wrapper = section?.closest<HTMLElement>("[data-scroll-root]")
      if (!section || !stage || !wrapper) return

      const E = els.current
      const set = (key: string, attrs: Record<string, number | string>) => {
        const el = E[key]
        if (!el) return
        for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, typeof v === "number" ? f1(v) : v)
      }
      const setD = (key: string, d: string) => E[key]?.setAttribute("d", d)
      const S = toScreen
      const R = (m: number) => m * S_P
      const part = (a: V2, b: V2, t: number): V2 => ({ X: a.X + (b.X - a.X) * t, Y: a.Y + (b.Y - a.Y) * t })
      const cap = (key: string, a: V2, b: V2, r0: number, rm: number, r1: number, tm = 0.5) =>
        setD(key, capsule(S(a), S(b), R(r0), R(rm), R(r1), tm))
      // Odblask od reflektorów nad halą: węższa, jaśniejsza kapsuła przesunięta ku górze
      const capHi = (key: string, a: V2, b: V2, r0: number, rm: number, r1: number, tm = 0.5) => {
        const up = R(Math.max(r0, r1)) * 0.38
        const A = S(a)
        const B = S(b)
        setD(key, capsule({ x: A.x, y: A.y - up }, { x: B.x, y: B.y - up }, R(r0) * 0.42, R(rm) * 0.42, R(r1) * 0.42, tm))
      }

      let aspect = stage.clientWidth / Math.max(1, stage.clientHeight)

      const sc = (r: Tri): Tri => [R(r[0]), R(r[1]), R(r[2])]
      // kończyna z innym obrysem z tyłu (łydka/triceps) i z przodu (piszczel/biceps)
      const cap2 = (key: string, a: V2, b: V2, back: Tri, front: Tri, tm = 0.5) =>
        setD(key, capsule2(S(a), S(b), sc(back), sc(front), tm))
      const torsoPt = (sk: Skeleton, u: number, v: number): P2 =>
        S(add(add(sk.hip, sk.torso, u * BODY.torso), sk.torso + 90, v))
      const footPts = (leg: Skeleton["nLeg"], pts: [number, number][]) =>
        pts.map(([a, u]) => S(add(add(leg.ankle, leg.footAngle, a), leg.footAngle - 90, u)))
      const straight = (pts: P2[]) => `M${pts.map((q) => `${f1(q.x)} ${f1(q.y)}`).join(" L")}Z`

      const UA_BACK: Tri = [0.06, 0.064, 0.046]
      const UA_FRONT: Tri = [0.056, 0.061, 0.044]
      const FA_BACK: Tri = [0.047, 0.044, 0.031]
      const FA_FRONT: Tri = [0.05, 0.047, 0.033]
      const TH_BACK: Tri = [0.088, 0.081, 0.058]
      const TH_FRONT: Tri = [0.09, 0.087, 0.06]
      const SH_BACK: Tri = [0.056, 0.069, 0.036] // łydka
      const SH_FRONT: Tri = [0.052, 0.048, 0.034] // kość piszczelowa — prawie prosto

      // Rękaw: zaokrąglony na barku, prosto ucięty przy ramieniu. Zwykła kapsuła miała okrągły
      // koniec, a krótka kapsuła lamówki rysowała się jako żółte kółko na barku.
      const sleeve = (key: string, a: V2, b: V2, ra: number, rb: number, roundA: boolean) => {
        const A = S(a)
        const B = S(b)
        const L = Math.hypot(B.x - A.x, B.y - A.y) || 1
        const ux = (B.x - A.x) / L
        const uy = (B.y - A.y) / L
        const RA = R(ra)
        const RB = R(rb)
        const pts: P2[] = []
        if (roundA) {
          // półokrąg od +n przez −u do −n (n = u obrócone o 90°)
          for (let i = 0; i <= 10; i++) {
            const t = Math.PI / 2 + (i / 10) * Math.PI
            const c = Math.cos(t)
            const s = Math.sin(t)
            pts.push({ x: A.x + RA * (ux * c - uy * s), y: A.y + RA * (uy * c + ux * s) })
          }
        } else {
          pts.push({ x: A.x - uy * RA, y: A.y + ux * RA }, { x: A.x + uy * RA, y: A.y - ux * RA })
        }
        pts.push({ x: B.x + uy * RB, y: B.y - ux * RB }, { x: B.x - uy * RB, y: B.y + ux * RB })
        setD(key, straight(pts))
      }

      const drawArm = (prefix: string, root: V2, arm: Skeleton["nArm"], near: boolean) => {
        cap2(`${prefix}UA`, root, arm.elbow, UA_BACK, UA_FRONT, 0.4)
        sleeve(`${prefix}Sleeve`, root, part(root, arm.elbow, 0.4), 0.078, 0.07, true)
        sleeve(`${prefix}Cuff`, part(root, arm.elbow, 0.34), part(root, arm.elbow, 0.4), 0.071, 0.071, false)
        cap2(`${prefix}FA`, arm.elbow, arm.wrist, FA_BACK, FA_FRONT, 0.25)
        cap(`${prefix}Hand`, arm.wrist, arm.tip, 0.032, 0.039, 0.024, 0.45)
        if (near) {
          capHi("nUAHi", root, arm.elbow, 0.056, 0.06, 0.044, 0.4)
          capHi("nFAHi", arm.elbow, arm.wrist, 0.046, 0.044, 0.031, 0.25)
        }
      }

      const drawLeg = (side: "n" | "f", sk: Skeleton, leg: Skeleton["nLeg"]) => {
        cap2(`${side}Th`, sk.hip, leg.knee, TH_BACK, TH_FRONT, 0.35)
        cap2(`${side}Sh`, leg.knee, leg.ankle, SH_BACK, SH_FRONT, 0.3)
        cap(`${side}Pad`, part(sk.hip, leg.knee, 0.88), part(leg.knee, leg.ankle, 0.14), 0.061, 0.065, 0.059)
        cap(`${side}Sock`, part(leg.knee, leg.ankle, 0.7), leg.ankle, 0.046, 0.043, 0.04)
        setD(`${side}Shoe`, smoothClosed(footPts(leg, SHOE)))
        setD(`${side}Sole`, straight(footPts(leg, SHOE_STRIPE)))
        cap2(`${side}Shorts`, sk.hip, part(sk.hip, leg.knee, 0.4), [0.106, 0.101, 0.095], [0.1, 0.097, 0.091])
        if (side === "n") {
          capHi("nThHi", sk.hip, leg.knee, 0.088, 0.084, 0.058, 0.35)
          capHi("nShHi", leg.knee, leg.ankle, 0.054, 0.058, 0.035, 0.3)
        }
      }

      const render = (p: number) => {
        // ── kamera (z drganiem po uderzeniu piłki w parkiet)
        const cam = cameraAt(p, aspect)
        const shake = p >= P_LAND ? 1 - clamp01((p - P_LAND) / 0.045) : 0
        const sx = Math.sin(p * 2100) * cam.w * 0.012 * shake
        const sy = Math.cos(p * 2900) * cam.w * 0.008 * shake
        const vb = `${f4(cam.x + sx)} ${f4(cam.y + sy)} ${f4(cam.w)} ${f4(cam.h)}`
        bgRef.current?.setAttribute("viewBox", vb)
        fgRef.current?.setAttribute("viewBox", vb)

        // ── zawodnik
        const sk = skeletonAt(p)
        drawArm("f", sk.armRoot, sk.fArm, false)
        drawLeg("f", sk, sk.fLeg)
        setD("shortsHip", smoothClosed(SHORTS.map(([u, v]) => torsoPt(sk, u, v))))
        drawLeg("n", sk, sk.nLeg)
        // szyja: od wnętrza kołnierza do środka głowy (koszulka i głowa przykrywają końce)
        cap2("neck", add(sk.shoulder, sk.torso, -0.03), add(sk.head, sk.torso + 90, -0.025), [0.062, 0.058, 0.056], [0.056, 0.052, 0.05])
        setD("jersey", smoothClosed(JERSEY.map(([u, v]) => torsoPt(sk, u, v))))
        {
          const a = torsoPt(sk, 0.02, -0.004)
          const b = torsoPt(sk, 0.86, -0.004)
          setD("stripe", capsule(a, b, R(0.011), R(0.011), R(0.011)))
        }
        const h = S(sk.head)
        set("head", { transform: `translate(${f1(h.x)} ${f1(h.y)}) rotate(${f1(gazeAt(p, sk))})` })

        // smuga za ręką atakującą przy zamachu — kilka "duchów" z wcześniejszych klatek
        const ghostW = clamp01(1 - Math.abs(p - 0.665) / 0.07)
        for (let g = 1; g <= 3; g++) {
          if (ghostW > 0) {
            const gs = skeletonAt(Math.max(0, p - g * 0.007))
            cap(`ghost${g}a`, gs.armRoot, gs.nArm.elbow, 0.05, 0.048, 0.04, 0.35)
            cap(`ghost${g}b`, gs.nArm.elbow, gs.nArm.tip, 0.04, 0.036, 0.024, 0.4)
          }
          set(`ghost${g}`, { opacity: ghostW * (0.26 - g * 0.07) })
        }
        drawArm("n", sk.armRoot, sk.nArm, true)

        // cień pod zawodnikiem (światło z góry) — mniejszy i jaśniejszy, gdy jest w powietrzu
        const shadowX = S({ X: (sk.nLeg.ankle.X + sk.fLeg.ankle.X) / 2 + 0.05, Y: 0 }).x
        const sr = R(0.42) * (1 - Math.min(0.55, sk.air * 0.5))
        set("shadow", { cx: shadowX, rx: sr, ry: sr * 0.14, opacity: Math.max(0.12, 0.5 - sk.air * 0.35) })

        // ── piłka
        const ball = ballAt(p)
        if (ball) {
          const b = project(ball.X, ball.Y, ball.Z)
          const br = BALL_R * b.s
          set("ball", { transform: `translate(${f4(b.x)} ${f4(b.y)}) scale(${f4(br)})`, opacity: 1 })
          set("ballSpin", { transform: `rotate(${ballSpinAt(p).toFixed(3)})` })
          const fl = project(ball.X, 0, ball.Z)
          const lift = clamp01(1 - ball.Y / 4)
          const shR = 0.14 * fl.s * (1.6 - lift * 0.6)
          set("ballShadow", { cx: fl.x, cy: fl.y, rx: shR, ry: shR * (CAM.Y / (ball.Z - CAM.Z)), opacity: 0.5 * lift * lift })
          const m = project(ball.X, -ball.Y, ball.Z)
          set("ballMirror", {
            transform: `translate(${f4(m.x)} ${f4(m.y)}) scale(${f4(br)} ${f4(-br)})`,
            opacity: 0.2 * clamp01(1 - ball.Y / 2.5),
          })
        } else {
          set("ball", { opacity: 0 })
          set("ballShadow", { opacity: 0 })
          set("ballMirror", { opacity: 0 })
        }

        // smuga za piłką po ataku
        if (ball && p > P_HIT && p < P_LAND + 0.03) {
          const tail = ballAt(Math.max(P_HIT, p - 0.022)) ?? ball
          const a = project(tail.X, tail.Y, tail.Z)
          const b = project(ball.X, ball.Y, ball.Z)
          const br = BALL_R * b.s
          setD("trail", capsule(a, b, br * 0.1, br * 0.55, br * 0.95))
          set("trail", { opacity: 0.55 })
        } else {
          set("trail", { opacity: 0 })
        }

        // błysk w momencie uderzenia ręką
        const hk = clamp01((p - (P_HIT - 0.008)) / 0.04)
        const hc = project(CONTACT.X, CONTACT.Y, CONTACT.Z)
        set("hitBurst", {
          transform: `translate(${f1(hc.x)} ${f1(hc.y)}) scale(${(0.5 + hk * 1.3).toFixed(2)})`,
          opacity: hk > 0 && hk < 1 ? 1 - hk : 0,
        })

        // uderzenie w parkiet: fale na podłodze (w perspektywie), błysk, odłamki
        const lp = project(LAND.X, 0, LAND.Z)
        const flat = CAM.Y / (LAND.Z - CAM.Z)
        const k1 = clamp01((p - P_LAND) / 0.09)
        const k2 = clamp01((p - P_LAND - 0.015) / 0.09)
        const landed = p >= P_LAND
        set("wave1", { rx: (0.1 + k1 * 1.8) * lp.s, ry: (0.1 + k1 * 1.8) * lp.s * flat, opacity: landed ? (1 - k1) * 0.9 : 0 })
        set("wave2", { rx: (0.1 + k2 * 1.1) * lp.s, ry: (0.1 + k2 * 1.1) * lp.s * flat, opacity: p >= P_LAND + 0.015 ? (1 - k2) * 0.7 : 0 })
        set("flash", { rx: (0.2 + k1 * 1.4) * lp.s, ry: (0.2 + k1 * 1.4) * lp.s * 0.5, opacity: landed ? (1 - k1) * 0.8 : 0 })
        const kp = clamp01((p - P_LAND) / 0.05)
        PARTICLES.forEach((pa, i) => {
          const T = kp * 0.55
          const Y = 0.08 + pa.vy * T - 4.9 * T * T
          const q = project(LAND.X + pa.dx * pa.v * T, Math.max(0, Y), LAND.Z + pa.dz * pa.v * T * 0.7)
          set(`pt${i}`, { cx: q.x, cy: q.y, r: 0.025 * q.s, opacity: landed && kp < 1 && Y > 0 ? 1 - kp : 0 })
        })

        // licznik prędkości ataku
        if (speedRef.current) {
          speedRef.current.textContent = String(Math.round(clamp01((p - P_HIT) / (P_LAND - P_HIT)) * 104))
        }
      }

      const proxy = { p: 0 }
      render(0)

      const ro = new ResizeObserver(() => {
        aspect = stage.clientWidth / Math.max(1, stage.clientHeight)
        render(proxy.p)
      })
      ro.observe(stage)

      // ta sama oś (0 → 1) w obu trybach: przy "scroll" steruje nią przewijanie, przy "auto" czas
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        paused: auto,
        scrollTrigger: auto
          ? undefined
          : { trigger: section, scroller: wrapper, start: "top top", end: "bottom bottom", scrub: 0.5 },
      })
      tl.to(proxy, { p: 1, duration: 1, onUpdate: () => render(proxy.p) }, 0)
      tl.to(introRef.current, { autoAlpha: 0, y: -40, duration: 0.08 }, 0.02)
      const windows: [number, number][] = [
        [0.06, 0.36],
        [0.38, 0.6],
        [0.62, 0.79], // "Atak" znika przed zoomem w piłkę — nie zasłania jej
      ]
      wordRefs.current.forEach((w, i) => {
        if (!w) return
        const [a, b] = windows[i]
        tl.fromTo(w, { autoAlpha: 0, scale: 0.92 }, { autoAlpha: 1, scale: 1, duration: 0.06 }, a)
        tl.to(w, { autoAlpha: 0, scale: 1.06, duration: 0.05 }, b)
      })
      tl.fromTo(statRef.current, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.04 }, 0.67)
      tl.to(statRef.current, { autoAlpha: 0, duration: 0.03 }, 0.79)
      // finał: kamera wjeżdża w granatowy panel piłki (cameraAt), ekran przygasa do głębokiego
      // granatu i dopiero na nim pojawia się napis — wcześniej szedłby po białych panelach piłki
      tl.fromTo(navyRef.current, { autoAlpha: 0 }, { autoAlpha: 0.38, duration: 0.05 }, 0.91)
      tl.fromTo(outroRef.current, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.04 }, 0.925)
      tl.to(skipRef.current, { autoAlpha: 0, duration: 0.04 }, 0.925)

      if (auto) {
        // ── Tryb "auto": intro to nakładka na cały ekran (fixed) nad gotowym już dashboardem —
        // strona pod spodem się nie przewija, a na końcu nakładka po prostu znika.
        let ended = false
        const prevOverflow = wrapper.style.overflowY
        wrapper.style.overflowY = "hidden"
        // iOS (PWA, pasek statusu "black-translucent") rysuje pod paskiem statusu poświatę w kolorze
        // tła strony i jej color-scheme — przy jasnym dashboardzie nad ciemną sceną wychodził biały
        // pas. Na czas intro tło dokumentu jest ciemne jak scena; po zniknięciu wraca.
        const root = document.documentElement
        const prevRoot = { bg: root.style.backgroundColor, scheme: root.style.colorScheme, body: document.body.style.backgroundColor }
        root.style.backgroundColor = "#070B18"
        root.style.colorScheme = "dark"
        document.body.style.backgroundColor = "#070B18"
        const restoreRoot = () => {
          root.style.backgroundColor = prevRoot.bg
          root.style.colorScheme = prevRoot.scheme
          document.body.style.backgroundColor = prevRoot.body
        }
        let driver: gsap.core.Tween | null = null
        const end = () => {
          if (ended) return
          ended = true
          driver?.kill()
          gsap.killTweensOf(waitForData)
          gsap.to(section, {
            autoAlpha: 0,
            duration: AUTO_FADE,
            ease: "power1.out",
            onComplete: () => {
              wrapper.style.overflowY = prevOverflow
              restoreRoot()
              onDone()
            },
          })
        }
        let waited = 0
        function waitForData() {
          if (readyRef.current || waited >= AUTO_WAIT_MAX) return end()
          waited += 0.15
          gsap.delayedCall(0.15, waitForData)
        }
        // oś stoi (paused) — jej postęp ciągnie ten tween, z własnym tempem (AUTO_PACE)
        driver = gsap.to(tl, {
          progress: 1,
          duration: AUTO_DURATION,
          delay: AUTO_LEAD,
          ease: autoPace,
          onComplete: () => {
            gsap.delayedCall(AUTO_HOLD, waitForData)
          },
        })
        // "Pomiń": od razu do dashboardu (dane, jeśli jeszcze nie doszły, pokażą swoje ładowanie)
        skipToHero.current = end
        return () => {
          ro.disconnect()
          driver?.kill()
          gsap.killTweensOf(waitForData)
          skipToHero.current = null
          wrapper.style.overflowY = prevOverflow
          restoreRoot()
        }
      }

      // ── Po ostatniej klatce dalszy scroll w dół sam dowozi do karty "Najbliższe spotkanie"
      // (app/page.tsx, `data-intro-target`). Bez tego scenę trzeba było zjechać ręcznie przez
      // cały ekran, a pod nią był jeszcze nagłówek, zanim pokazał się mecz.
      const heroTarget = () => {
        const headerTop = section.offsetTop + section.offsetHeight // intro stoi tuż nad nagłówkiem
        const hero = wrapper.querySelector<HTMLElement>("[data-intro-target]")
        if (!hero) return headerTop // brak meczów — wtedy po prostu początek dashboardu
        const header = wrapper.querySelector<HTMLElement>("header")
        const cs = header ? getComputedStyle(header) : null
        // desktop: nagłówek jest przyklejony, więc karta staje pod nim; telefon: nagłówek odjeżdża,
        // a jego górny padding to wcięcie na pasek statusu iOS — karta nie może wejść pod pasek
        const offset = !header || !cs ? 20 : cs.position === "sticky" ? header.offsetHeight + 20 : parseFloat(cs.paddingTop) + 8
        const top = hero.getBoundingClientRect().top - wrapper.getBoundingClientRect().top + wrapper.scrollTop
        return Math.max(headerTop, Math.round(top - offset))
      }

      const coarse = window.matchMedia("(pointer: coarse)").matches
      let gliding = false
      let glideId = 0
      let fallback: ReturnType<typeof setTimeout> | undefined
      let stopHold: (() => void) | null = null
      // palec na ekranie (patrz niżej, przy touchstart/touchend)
      let touching = false
      let pending = false
      const release = () => {
        stopHold?.()
        stopHold = null
        wrapper.style.overflowY = ""
        lenisRef.current?.unlock()
        gliding = false
      }

      // ── Koniec intro na dobre: gdy scena całkiem odjechała (dojazd do karty meczu, "Pomiń" albo
      // zwykły scroll), sekcja znika ze strony — nie da się już cofnąć do animacji. Treść pod nią
      // nie może przy tym skoczyć, więc scroll koryguje się o wysokość sceny w tej samej klatce.
      let done = false
      const finish = () => {
        if (done) return
        done = true
        const anchor = wrapper.querySelector<HTMLElement>("main") ?? wrapper
        const y0 = wrapper.scrollTop
        const before = anchor.getBoundingClientRect().top + y0
        // własne "kotwiczenie" scrolla przeglądarki (overflow-anchor) poprawiłoby go drugi raz
        wrapper.style.overflowAnchor = "none"
        section.style.display = "none"
        // pozycje względem treści, nie ekranu — przeglądarka mogła już przyciąć scrollTop
        const after = anchor.getBoundingClientRect().top + wrapper.scrollTop
        wrapper.scrollTop = y0 + (after - before)
        requestAnimationFrame(() => {
          wrapper.style.overflowAnchor = ""
        })
        onDone()
      }
      const maybeFinish = () => {
        if (done || gliding || touching) return
        // Zwykle scena musi całkiem zjechać z ekranu. Gdy strona pod nią jest za krótka (app/page.tsx
        // daje treści min. wysokość ekranu, ale na wszelki wypadek), wystarczy dojechać do samego dołu
        // — inaczej intro nigdy by nie zniknęło i dałoby się do niego wracać.
        const end = Math.min(section.offsetTop + section.offsetHeight, wrapper.scrollHeight - wrapper.clientHeight)
        if (wrapper.scrollTop >= end - 2) finish()
      }
      const settle = () => {
        release()
        maybeFinish()
      }

      const glideTo = (target: number, duration: number, easing: (t: number) => number) => {
        if (done) return
        release()
        clearTimeout(fallback)
        gliding = true
        const id = ++glideId
        const lenis = lenisRef.current
        // dotyk: zatrzymaj pęd natywnego przewijania — walczyłby z animacją (na iOS szarpie)
        if (coarse) wrapper.style.overflowY = "hidden"
        const onComplete = () => {
          clearTimeout(fallback)
          if (id !== glideId) return
          wrapper.style.overflowY = ""
          if (!lenis || coarse) return settle()
          // gładzik "jedzie" jeszcze chwilę po geście (bezwładność) — połknij te zdarzenia, zanim
          // strona znów zareaguje, inaczej przewinęłoby za kartę meczu
          lenis.lock()
          let quiet = setTimeout(settle, 160)
          const cap = setTimeout(settle, 1200)
          const onWheel = () => {
            clearTimeout(quiet)
            quiet = setTimeout(settle, 160)
          }
          wrapper.addEventListener("wheel", onWheel, { passive: true })
          stopHold = () => {
            wrapper.removeEventListener("wheel", onWheel)
            clearTimeout(quiet)
            clearTimeout(cap)
          }
        }
        // gdy palec przerwie przejazd, Lenis nie woła onComplete — awaryjnie odblokuj
        fallback = setTimeout(() => id === glideId && settle(), duration * 1000 + 600)
        if (lenis) lenis.scrollTo(target, { duration, easing, lock: true, force: true, onComplete })
        else {
          wrapper.scrollTo({ top: target, behavior: "smooth" })
          fallback = setTimeout(onComplete, duration * 1000)
        }
      }
      skipToHero.current = () => glideTo(heroTarget(), 1.8, easeInOutCubic)

      const glideFromZone = () => {
        const y = wrapper.scrollTop
        const animEnd = section.offsetTop + section.offsetHeight - wrapper.clientHeight
        const target = heroTarget()
        if (y <= animEnd + 1 || y >= target - 2) return
        glideTo(target, 1.0, easeOutCubic)
      }
      // Palec wciąż na ekranie: przejazd rusza dopiero po puszczeniu — trwający natywny scroll
      // palcem przerwałby animację w połowie.
      const onTouchStart = () => {
        touching = true
        pending = false
      }
      const onTouchEnd = () => {
        touching = false
        if (pending && !gliding) glideFromZone()
        pending = false
        maybeFinish()
      }
      wrapper.addEventListener("touchstart", onTouchStart, { passive: true })
      wrapper.addEventListener("touchend", onTouchEnd, { passive: true })
      wrapper.addEventListener("touchcancel", onTouchEnd, { passive: true })

      // strefa: od ostatniej klatki (dół sceny przy dole ekranu) do chwili, gdy scena całkiem
      // odjedzie; każdy ruch w DÓŁ w tej strefie = przejazd do karty meczu. W górę bez zmian —
      // scena wraca normalnie, a animacja cofa się razem ze scrollem — ale tylko dopóki scena nie
      // zniknęła z ekranu (wtedy finish() usuwa intro).
      ScrollTrigger.create({
        trigger: section,
        scroller: wrapper,
        start: "bottom bottom",
        end: "bottom top",
        onLeave: () => maybeFinish(),
        onUpdate: (self) => {
          if (gliding || done) return
          if (touching) pending = self.direction === 1
          else if (self.direction === 1) glideFromZone()
        },
      })

      return () => {
        ro.disconnect()
        glideId++
        clearTimeout(fallback)
        release()
        skipToHero.current = null
        wrapper.removeEventListener("touchstart", onTouchStart)
        wrapper.removeEventListener("touchend", onTouchEnd)
        wrapper.removeEventListener("touchcancel", onTouchEnd)
      }
    },
    { scope: sectionRef },
  )

  function handleSkip() {
    if (skipToHero.current) return skipToHero.current()
    const section = sectionRef.current
    const wrapper = section?.closest<HTMLElement>("[data-scroll-root]")
    if (!section || !wrapper) return
    // Intro stoi nad nagłówkiem, więc koniec sekcji = początek nagłówka i dashboardu
    wrapper.scrollTo({ top: section.offsetTop + section.offsetHeight, behavior: "smooth" })
  }

  const id = (name: string) => `${name}${uid}`
  const url = (name: string) => `url(#${id(name)})`
  const headR = HEAD_R

  return (
    <section
      ref={sectionRef}
      aria-label="Animacja powitalna"
      // "scroll": wysoka sekcja w treści strony (przewijanie = postęp); "auto": nakładka na cały
      // ekran nad dashboardem, palec nic nie przewija (touch-none)
      className={auto ? "fixed inset-0 z-[45] touch-none" : "relative z-[45] shrink-0"}
      style={auto ? undefined : { height: "360vh" }}
    >
      {/* z-[45]: przypięta scena przykrywa też dolny pasek nawigacji (z-40) — ma być widać tylko
          intro; modale (z-50+) dalej są nad nią. */}
      <div
        ref={stageRef}
        className={`sticky top-0 h-[100dvh] w-full overflow-hidden bg-[#070B18] ${auto ? "" : "rounded-b-[32px]"}`}
      >
        {/* ── TŁO: sufit, reflektory, trybuny, bandy, parkiet */}
        <svg ref={bgRef} className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <defs>
            <radialGradient id={id("lamp")}>
              <stop offset="0" stopColor="#FFF6DD" stopOpacity="0.75" />
              <stop offset="0.25" stopColor="#FFE9B0" stopOpacity="0.28" />
              <stop offset="1" stopColor="#FFE9B0" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={id("beam")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFF4D6" stopOpacity="0.09" />
              <stop offset="1" stopColor="#FFF4D6" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={id("crowdShade")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#05070F" stopOpacity="0.9" />
              <stop offset="1" stopColor="#05070F" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id={id("freeZone")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#14296A" />
              <stop offset="1" stopColor="#1E3C93" />
            </linearGradient>
            <linearGradient id={id("court")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#B9542A" />
              <stop offset="1" stopColor="#E0703A" />
            </linearGradient>
            <radialGradient id={id("spot")}>
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.2" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={id("boardMirror")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.13" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <pattern
              id={id("crowd")}
              x={STANDS.x}
              y={STANDS.y}
              width={CROWD_TILE_W}
              height={CROWD_TILE_H}
              patternUnits="userSpaceOnUse"
            >
              <rect width={CROWD_TILE_W} height={CROWD_TILE_H} fill="#0C1226" />
              {CROWD_TILE.map((c, i) => (
                <g key={i}>
                  <rect x={c.x - 7} y={c.y + 7.4 + c.h} width="14" height="11.4" rx="4.5" fill={c.body} />
                  <circle cx={c.x} cy={c.y + 4.4 + c.h} r="3.7" fill={c.head} />
                </g>
              ))}
            </pattern>
          </defs>

          <rect {...CEILING} fill="#05070F" />
          <rect {...WALL} fill="#0A0F20" />
          <rect {...STANDS} fill={url("crowd")} />
          <rect {...STANDS} fill={url("crowdShade")} />
          {AISLES.map((a, i) => (
            <rect key={i} {...a} fill="#070A16" opacity="0.85" />
          ))}
          {RAILINGS.map((a, i) => (
            <rect key={i} {...a} fill="#8C97B8" opacity="0.35" />
          ))}

          {/* kratownica z reflektorami nad boiskiem */}
          <rect {...TRUSS} fill="#1A2140" />
          {LAMPS.map((l) => (
            <g key={l.X}>
              <circle cx={l.x} cy={l.y} r={1.7 * l.s} fill={url("lamp")} />
              <rect x={l.x - 0.45 * l.s} y={l.y - 0.11 * l.s} width={0.9 * l.s} height={0.22 * l.s} rx={0.05 * l.s} fill="#FFF8E6" />
            </g>
          ))}

          {/* parkiet: strefa wolna (niebieska) + boisko (pomarańczowe, jak Taraflex) */}
          <polygon points={floorRect(-40, 40, -8, Z_WALL)} fill={url("freeZone")} />
          <polygon points={floorRect(-9, 9, 0, 9)} fill={url("court")} />
          <ellipse cx={SPOT.cx} cy={SPOT.cy} rx={SPOT.rx} ry={SPOT.ry} fill={url("spot")} />
          {COURT_LINES.map((l, i) => (
            <polygon key={i} points={l} fill="#F4F6FB" opacity="0.92" />
          ))}

          {/* bandy LED z logo sponsora + ich odbicie w błyszczącym parkiecie */}
          <polygon points={BOARD_REFLECTION} fill={url("boardMirror")} />
          {BOARD_SEGMENTS.map((b, k) => (
            <g key={k}>
              <rect x={b.x} y={b.y} width={b.width} height={b.height} rx={0.03 * b.s} fill={b.logo ? "#F7F8FC" : COBALT} />
              {b.logo ? (
                <image
                  href="/logos/esco-wordmark.png"
                  x={b.cx - 0.85 * b.s}
                  y={b.cy - 0.29 * b.s}
                  width={1.7 * b.s}
                  height={0.58 * b.s}
                />
              ) : (
                <text
                  x={b.cx}
                  y={b.cy}
                  fill="#FFFFFF"
                  fontSize={0.34 * b.s}
                  fontWeight={700}
                  textAnchor="middle"
                  dominantBaseline="central"
                  letterSpacing={0.04 * b.s}
                  style={{ fontFamily: score.style.fontFamily }}
                >
                  VOLLEYMANAGER
                </text>
              )}
            </g>
          ))}

          {BEAMS.map((b, i) => (
            <polygon key={i} points={b} fill={url("beam")} />
          ))}
        </svg>

        {/* Przyciemnienie krawędzi + góry (czytelność napisów na tle trybun) */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(5,7,15,0.78) 0%, rgba(5,7,15,0.25) 38%, transparent 55%), radial-gradient(120% 90% at 50% 70%, transparent 55%, rgba(5,7,15,0.65) 100%)",
          }}
        />

        {/* Wielkie słowa — za zawodnikiem, przed trybunami (jak "ULTRA" na stronach produktowych) */}
        <div className="pointer-events-none absolute inset-x-0 top-[24%] flex justify-center select-none" aria-hidden>
          {BIG_WORDS.map((w, i) => (
            <span
              key={w}
              ref={(el) => {
                wordRefs.current[i] = el
              }}
              className={`${score.className} invisible absolute font-bold uppercase leading-none tracking-tight text-white/[0.08]`}
              style={{ fontSize: "clamp(5.5rem, 24vw, 20rem)", WebkitTextStroke: "2px rgba(255,255,255,0.2)" }}
            >
              {w}
            </span>
          ))}
        </div>

        {/* ── PIERWSZY PLAN: siatka, zawodnik, piłka */}
        <svg ref={fgRef} className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <defs>
            <linearGradient
              id={id("mirrorFade")}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1={FLOOR_Y_P}
              x2="0"
              y2={FLOOR_Y_P + 1.3 * S_P}
            >
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#000000" />
            </linearGradient>
            <mask id={id("mirror")} maskUnits="userSpaceOnUse" x="-5000" y="-5000" width="10000" height="10000">
              <rect x="-5000" y="-5000" width="10000" height="10000" fill={url("mirrorFade")} />
            </mask>
            <radialGradient id={id("flash")}>
              <stop offset="0" stopColor="#FFF6C8" stopOpacity="1" />
              <stop offset="0.4" stopColor={YELLOW} stopOpacity="0.55" />
              <stop offset="1" stopColor={YELLOW} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={id("ballHi")} cx="0.32" cy="0.28" r="0.75">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
              <stop offset="0.35" stopColor="#FFFFFF" stopOpacity="0.12" />
              <stop offset="0.75" stopColor="#000000" stopOpacity="0" />
              <stop offset="1" stopColor="#000000" stopOpacity="0.35" />
            </radialGradient>
            <clipPath id={id("ballClip")}>
              <circle r="1" />
            </clipPath>
            {/* Piłka w jednostkach promienia — używana 2× (piłka i jej odbicie w parkiecie) */}
            <g id={id("ballGfx")}>
              <g clipPath={url("ballClip")}>
                <g ref={r("ballSpin")}>
                  <circle r="1" fill={BALL_COLORS[1]} />
                  {BALL_PANELS.map((panel, i) => (
                    <path
                      key={i}
                      d={panel.d}
                      fill={BALL_COLORS[panel.color]}
                      stroke={INK}
                      strokeOpacity="0.35"
                      strokeWidth="0.02"
                      strokeLinejoin="round"
                    />
                  ))}
                </g>
              </g>
              <circle r="1" fill={url("ballHi")} />
              <circle r="1" fill="none" stroke={INK} strokeWidth="0.06" strokeOpacity="0.6" />
            </g>
            {/* Zawodnik — jedna grupa, żeby odbicie w parkiecie mogło ją skopiować (<use>) */}
            <g id={id("player")}>
              {/* dalsza ręka */}
              <path ref={r("fUA")} fill={C.skinFar} />
              <path ref={r("fSleeve")} fill={C.jerseyFar} />
              <path ref={r("fCuff")} fill="#C9A933" />
              <path ref={r("fFA")} fill={C.skinFar} />
              <path ref={r("fHand")} fill={C.skinFar} />
              {/* dalsza noga */}
              <path ref={r("fTh")} fill={C.skinFar} />
              <path ref={r("fSh")} fill={C.skinFar} />
              <path ref={r("fPad")} fill={C.padFar} />
              <path ref={r("fSock")} fill={C.sockFar} />
              <path ref={r("fShoe")} fill={C.shoeFar} />
              <path ref={r("fSole")} fill="#C9A933" />
              <path ref={r("fShorts")} fill={C.shortsFar} />
              {/* spodenki na miednicy */}
              <path ref={r("shortsHip")} fill={C.shorts} />
              {/* bliższa noga */}
              <path ref={r("nTh")} fill={C.skin} />
              <path ref={r("nThHi")} fill={C.skinHi} opacity="0.28" />
              <path ref={r("nSh")} fill={C.skin} />
              <path ref={r("nShHi")} fill={C.skinHi} opacity="0.28" />
              <path ref={r("nPad")} fill={C.pad} />
              <path ref={r("nSock")} fill={C.sock} />
              <path ref={r("nShoe")} fill={C.shoe} />
              <path ref={r("nSole")} fill={YELLOW} />
              <path ref={r("nShorts")} fill={C.shorts} />
              {/* szyja pod kołnierzem, tułów w koszulce z żółtym lampasem */}
              <path ref={r("neck")} fill={C.skinShade} />
              <path ref={r("jersey")} fill={C.jersey} />
              <path ref={r("stripe")} fill={YELLOW} />
              {/* głowa — prawdziwy profil (czoło, nos, usta, broda, żuchwa), obracana za piłką */}
              <g ref={r("head")}>
                <path d={HEAD_D} fill={C.skin} />
                <path d={HAIR_D} fill={C.hair} />
                <ellipse cx={-headR * 0.12} cy={headR * 0.08} rx={headR * 0.16} ry={headR * 0.25} fill={C.skinShade} />
                <path
                  d={`M${f1(headR * 0.5)} ${f1(-headR * 0.31)} L${f1(headR * 0.83)} ${f1(-headR * 0.27)}`}
                  stroke={C.hair}
                  strokeWidth={headR * 0.08}
                  strokeLinecap="round"
                />
                <circle cx={headR * 0.66} cy={-headR * 0.12} r={headR * 0.065} fill="#1A1410" />
                <path
                  d={`M${f1(headR * 0.93)} ${f1(headR * 0.47)} L${f1(headR * 0.8)} ${f1(headR * 0.49)}`}
                  stroke="#8E5A3C"
                  strokeWidth={headR * 0.05}
                  strokeLinecap="round"
                />
              </g>
              {/* smuga ręki atakującej + bliższa ręka */}
              {[1, 2, 3].map((g) => (
                <g key={g} ref={r(`ghost${g}`)} opacity="0" fill={C.skinHi}>
                  <path ref={r(`ghost${g}a`)} />
                  <path ref={r(`ghost${g}b`)} />
                </g>
              ))}
              <path ref={r("nUA")} fill={C.skin} />
              <path ref={r("nUAHi")} fill={C.skinHi} opacity="0.28" />
              <path ref={r("nSleeve")} fill={C.jersey} />
              <path ref={r("nCuff")} fill={YELLOW} />
              <path ref={r("nFA")} fill={C.skin} />
              <path ref={r("nFAHi")} fill={C.skinHi} opacity="0.28" />
              <path ref={r("nHand")} fill={C.skin} />
            </g>
          </defs>

          {/* dalszy słupek i dalsza połowa siatki — ZA zawodnikiem */}
          <PostGfx post={POST_FAR} far />
          <NetGfx net={NET_FAR} />

          {/* odbicie w błyszczącym parkiecie, cienie */}
          <g mask={url("mirror")} opacity="0.2">
            <g transform={`matrix(1 0 0 -1 0 ${f1(2 * FLOOR_Y_P)})`}>
              <use href={`#${id("player")}`} />
            </g>
          </g>
          <ellipse ref={r("shadow")} cx="0" cy={FLOOR_Y_P + 2} rx="30" ry="4" fill="#000000" opacity="0.45" />
          <ellipse ref={r("ballShadow")} fill="#000000" opacity="0" />
          <use ref={r("ballMirror")} href={`#${id("ballGfx")}`} opacity="0" />

          <use href={`#${id("player")}`} />

          {/* bliższa połowa siatki i bliższy słupek — rzutują się zawsze na prawo od zawodnika */}
          <NetGfx net={NET_NEAR} />
          <PostGfx post={POST_NEAR} />

          {/* uderzenie piłki w parkiet */}
          <ellipse ref={r("flash")} cx={project(LAND.X, 0, LAND.Z).x} cy={project(LAND.X, 0, LAND.Z).y} fill={url("flash")} opacity="0" />
          <ellipse ref={r("wave1")} cx={project(LAND.X, 0, LAND.Z).x} cy={project(LAND.X, 0, LAND.Z).y} fill="none" stroke={YELLOW} strokeWidth="2" opacity="0" />
          <ellipse ref={r("wave2")} cx={project(LAND.X, 0, LAND.Z).x} cy={project(LAND.X, 0, LAND.Z).y} fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0" />
          {PARTICLES.map((_, i) => (
            <circle key={i} ref={r(`pt${i}`)} fill={i % 3 === 0 ? YELLOW : "#E9EDF7"} opacity="0" />
          ))}

          {/* smuga, piłka, błysk uderzenia ręką */}
          <path ref={r("trail")} fill={YELLOW} opacity="0" />
          <use ref={r("ball")} href={`#${id("ballGfx")}`} opacity="0" />
          <g ref={r("hitBurst")} opacity="0" stroke="#FFFFFF" strokeLinecap="round" strokeWidth="1.6">
            <circle r="9" fill={url("flash")} stroke="none" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
              const c = Math.cos((a * Math.PI) / 180)
              const s = Math.sin((a * Math.PI) / 180)
              return <line key={a} x1={c * 8} y1={s * 8} x2={c * 15} y2={s * 15} />
            })}
          </g>
        </svg>

        {/* Ekran startowy */}
        <div ref={introRef} className="absolute inset-x-0 top-[13%] sm:top-[14%] px-6 text-center">
          <h1 className={`${display.className} text-4xl sm:text-6xl font-bold tracking-tight text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.6)]`}>
            Gotowy na mecz?
          </h1>
          {/* podpowiedź o przewijaniu tylko tam, gdzie scroll steruje animacją */}
          {!auto && (
            <>
              <p className="mt-3 text-sm sm:text-base text-slate-300">Przewiń w dół i zaatakuj.</p>
              <div className="mt-6 inline-flex flex-col items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                Przewiń
                <ChevronDown className="h-5 w-5 animate-bounce text-white" />
              </div>
            </>
          )}
        </div>

        {/* Licznik prędkości ataku */}
        <div ref={statRef} className="invisible absolute right-6 top-[11%] sm:right-12 sm:top-[14%] text-right">
          <p className={`${display.className} text-[10px] font-bold uppercase tracking-[0.25em] text-slate-300`}>
            Prędkość ataku
          </p>
          <p className={`${score.className} font-bold leading-none text-[#FFD23F] drop-shadow-[0_2px_16px_rgba(0,0,0,0.6)]`}>
            <span ref={speedRef} className="text-6xl sm:text-8xl tabular-nums">
              0
            </span>
            <span className="ml-1 text-xl sm:text-2xl text-white/80">km/h</span>
          </p>
        </div>

        {/* Przyciemnienie na koniec zoomu: jasny niebieski panel piłki → głęboki granat (jak karta
            meczu pod spodem), żeby napis był czytelny, a przejście do dashboardu nie raziło */}
        <div ref={navyRef} className="pointer-events-none invisible absolute inset-0" style={{ background: INK }} />

        {/* Ekran końcowy — na środku, bo tam jest granatowy panel, w który wjeżdża kamera */}
        <div ref={outroRef} className="invisible absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <p className={`${display.className} text-[11px] font-bold uppercase tracking-[0.3em] text-[#FFD23F]`}>
            Punkt!
          </p>
          <h2 className={`${display.className} mt-3 text-3xl sm:text-5xl font-bold tracking-tight text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.6)]`}>
            Teraz Twoja kolej.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-300">Zapisz się na najbliższy mecz.</p>
          {!auto && <ChevronDown className="mx-auto mt-5 h-6 w-6 animate-bounce text-white" />}
        </div>

        {/* Prawy górny róg: "Pomiń" (znika przy napisie końcowym, bo wtedy nie ma już czego
            pomijać) i przy samej krawędzi "Zaloguj się" — widoczne przez całe intro, także dla
            zalogowanych (np. żeby zmienić konto); na przyszłej stronie gościa to główne wejście.
            Kolejność celowa: ukryte "Pomiń" zostawia lukę po lewej, a nie przy krawędzi.
            Styl celowo prosty: pełny biały przycisk + sam tekst, bez poświaty, ikonek i szkła
            (poprzednia żółta pigułka z poświatą wyglądała jak generyczny szablon). */}
        <div className="absolute right-4 top-[max(1rem,calc(env(safe-area-inset-top)+0.5rem))] sm:right-6 sm:top-6 z-10 flex items-center gap-1">
          <button
            ref={skipRef}
            type="button"
            onClick={handleSkip}
            className="inline-flex h-11 items-center rounded-md px-3 text-sm font-medium text-white/85 transition-colors hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:h-9"
          >
            Pomiń
          </button>
          <Link
            href="/login"
            className="inline-flex h-11 items-center rounded-md bg-white px-4 text-sm font-semibold text-[#0B1120] transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070B18] sm:h-9"
          >
            Zaloguj się
          </Link>
        </div>
      </div>
    </section>
  )
}

function NetGfx({ net }: { net: ReturnType<typeof netPart> }) {
  return (
    <g>
      <path d={net.mesh} stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="0.7" fill="none" />
      <polygon points={net.top} fill="#FFFFFF" />
      <polygon points={net.bottom} fill="#FFFFFF" opacity="0.75" />
      {net.bands.map((b, i) => (
        <polygon key={i} points={b} fill="#FFFFFF" opacity="0.85" />
      ))}
      {net.antennas.map((a, i) => (
        <g key={i}>
          <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke="#FFFFFF" strokeWidth={a.w} />
          <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke={CORAL} strokeWidth={a.w} strokeDasharray={`${a.dash} ${a.dash}`} />
        </g>
      ))}
    </g>
  )
}

// Dalszy słupek stoi 12 m za zawodnikiem: jaśniejszy i przygaszony (perspektywa powietrzna).
// W tym samym granacie co bliższy zlewał się po lądowaniu z koszulką — wyglądało, jakby
// zawodnik obejmował słupek.
function PostGfx({ post, far = false }: { post: ReturnType<typeof postAt>; far?: boolean }) {
  return (
    <g>
      <line x1={post.cable.x1} y1={post.cable.y1} x2={post.cable.x2} y2={post.cable.y2} stroke="#C9D1E8" strokeWidth={post.cable.w} />
      <rect {...post.pole} rx={post.rx} fill={far ? "#8C95AE" : "#AEB7D0"} />
      <rect {...post.pad} rx={post.rx * 2} fill={far ? "#4B5784" : "#1A2A6E"} />
      <rect {...post.stripe} fill={far ? "#C9A933" : YELLOW} />
    </g>
  )
}
