/**
 * Model ruchu i kamery do intro "Ścięcie" (SpikeIntro) — sama matematyka, bez Reacta
 *
 * Co to jest: "Rig" animacji — świat 3D hali w metrach rzutowany perspektywą na ekran, szkielet
 * zawodnika (kinematyka prosta dla rąk/tułowia, odwrotna dla nóg na ziemi), tor piłki i ruch
 * kamery, wszystko jako funkcje postępu scrolla p ∈ [0, 1].
 * Eksportuje: `project`/`toScreen` (rzut), wymiary ciała, `skeletonAt(p)`, `ballAt(p)`,
 * `ballSpinAt(p)` (obrót piłki), `gazeAt(p, sk)`, `cameraAt(p, aspect)` (z końcowym zoomem
 * w piłkę), `capsule()` (obrys kończyny jako ścieżka SVG), `ballPanels()`/`BALL_PANELS` (panele
 * piłki siatkowej rzutowane na kulę) i stałe sceny (siatka, boisko, fazy piłki).
 * Używany przez: components/dashboard/spike-intro.tsx.
 * Uwagi:
 * - Układ świata: X wzdłuż boiska (siatka w X=0, atakujący po stronie X<0), Y w górę, Z w głąb
 *   (bliższa linia boczna Z=0, dalsza Z=9). Kamera stoi po stronie atakującego (CAM.X < 0), więc
 *   bliższa połowa siatki rzutuje się ZAWSZE na prawo od zawodnika — nigdy go nie zasłania, a dalsza
 *   jest rysowana za nim. Do tego `skeletonAt` twardo pilnuje, żeby żadna część ciała nie weszła
 *   za X = NET_CLEAR — to razem gwarantuje, że zawodnik nie "przenika" przez siatkę.
 * - Kąty kończyn w stopniach: 0° = do siatki (+X), 90° = w dół, -90° = w górę, 180° = do tyłu.
 * - Nogi na ziemi liczy IK do zaplanowanych śladów stóp (FOOT_PLANS) — stopa stojąca na parkiecie
 *   się nie ślizga, nawet przy powolnym przewijaniu. W powietrzu nogi biorą kąty z POSES.
 * - Plik nie importuje niczego, żeby dało się go sprawdzić w Node (`node spike-intro-rig.ts`
 *   z własnym skryptem testowym) bez budowania całej appki.
 */

export type V2 = { X: number; Y: number }
export type P2 = { x: number; y: number }

// ────────────────────────────────────────────────────────────────
// KAMERA I RZUT
// ────────────────────────────────────────────────────────────────
export const CAM = { X: -1.6, Y: 1.7, Z: -10, F: 1000 }

export function project(X: number, Y: number, Z: number): P2 & { s: number } {
  const s = CAM.F / (Z - CAM.Z)
  return { x: (X - CAM.X) * s, y: -(Y - CAM.Y) * s, s }
}

/** Głębokość płaszczyzny, w której biega zawodnik (2,5 m od bliższej linii bocznej). */
export const Z_P = 2.5
/** Skala płaszczyzny zawodnika: jednostki SVG na metr. */
export const S_P = CAM.F / (Z_P - CAM.Z)
export const toScreen = (p: V2): P2 => ({ x: (p.X - CAM.X) * S_P, y: -(p.Y - CAM.Y) * S_P })
/** Linia parkietu pod zawodnikiem na ekranie (oś odbicia lustrzanego). */
export const FLOOR_Y_P = toScreen({ X: 0, Y: 0 }).y

// ────────────────────────────────────────────────────────────────
// SCENA
// ────────────────────────────────────────────────────────────────
export const NET_TOP = 2.43 // siatka męska
export const NET_BOTTOM = 1.43
export const NET_Z0 = -0.5
export const NET_Z1 = 9.5
export const POST_Z_NEAR = -1
export const POST_Z_FAR = 10
/** Najdalej, jak może sięgnąć jakakolwiek część ciała zawodnika (siatka jest w X = 0). */
export const NET_CLEAR = -0.12
export const BALL_R = 0.105

// ────────────────────────────────────────────────────────────────
// CIAŁO (metry) — proporcje zawodnika ~1,86 m
// ────────────────────────────────────────────────────────────────
export const BODY = {
  thigh: 0.47,
  shin: 0.46,
  ankle: 0.08, // wysokość kostki nad parkietem przy płaskiej stopie
  torso: 0.52,
  neck: 0.09,
  headR: 0.115,
  upperArm: 0.33,
  forearm: 0.28,
  hand: 0.17,
  foot: 0.25,
}

type Pose = {
  p: number
  x: number
  air: number
  torso: number
  nUA: number
  nFA: number
  fUA: number
  fFA: number
  nTh: number
  nSh: number
  fTh: number
  fSh: number
}

// n* = kończyny bliżej kamery (ta ręka atakuje), f* = dalsze.
// Kąty nóg służą do wysokości bioder (na ziemi) i wprost do pozy w powietrzu.
const POSES: Pose[] = [
  // gotowość — wyprostowany tułów, kolana tylko lekko ugięte (głębszy ugięty+pochylony wyglądał na zgarbionego)
  { p: 0.0, x: -6.0, air: 0, torso: -85, nUA: 93, nFA: 70, fUA: 97, fFA: 76, nTh: 84, nSh: 96, fTh: 93, fSh: 97 },
  // rozbieg — krok 1 (ręce w kontrze do nóg)
  { p: 0.08, x: -5.55, air: 0.03, torso: -74, nUA: 128, nFA: 108, fUA: 62, fFA: 2, nTh: 72, nSh: 98, fTh: 104, fSh: 124 },
  // krok 2
  { p: 0.17, x: -4.75, air: 0.05, torso: -70, nUA: 55, nFA: -5, fUA: 130, fFA: 112, nTh: 104, nSh: 126, fTh: 66, fSh: 94 },
  // długi krok przedostatni + zamach rąk do tyłu
  { p: 0.28, x: -3.65, air: 0.08, torso: -58, nUA: 160, nFA: 170, fUA: 152, fFA: 162, nTh: 60, nSh: 88, fTh: 112, fSh: 132 },
  // dostawienie — głęboki przysiad, ręce maksymalnie z tyłu
  { p: 0.39, x: -2.95, air: 0, torso: -46, nUA: 205, nFA: 212, fUA: 198, fFA: 205, nTh: 36, nSh: 112, fTh: 30, fSh: 106 },
  // odbicie — wymach rąk w dół, do przodu i w górę (205° → -52° przechodzi przez "w dół")
  { p: 0.48, x: -2.6, air: 0.06, torso: -80, nUA: -52, nFA: -62, fUA: -60, fFA: -68, nTh: 98, nSh: 94, fTh: 102, fSh: 98 },
  // lot — "łuk": łokieć ręki atakującej wysoko z tyłu, druga ręka celuje w piłkę
  { p: 0.58, x: -1.9, air: 0.62, torso: -100, nUA: -160, nFA: -102, fUA: -76, fFA: -72, nTh: 68, nSh: 142, fTh: 80, fSh: 152 },
  // uderzenie — ręka wyprostowana w górę-przód, ~3,25 m nad parkietem
  { p: 0.68, x: -1.3, air: 0.95, torso: -84, nUA: -78, nFA: -74, fUA: 68, fFA: 52, nTh: 80, nSh: 115, fTh: 88, fSh: 120 },
  // dokończenie ruchu, opadanie
  { p: 0.78, x: -1.08, air: 0.42, torso: -62, nUA: 55, nFA: 72, fUA: 100, fFA: 88, nTh: 66, nSh: 100, fTh: 72, fSh: 108 },
  // lądowanie na ugiętych nogach — ręce blisko ciała (wyciągnięte sięgały pod siatkę)
  { p: 0.88, x: -0.95, air: 0, torso: -62, nUA: 100, nFA: 80, fUA: 104, fFA: 86, nTh: 40, nSh: 112, fTh: 34, fSh: 108 },
  // wyprost + zaciśnięta pięść przy piersi ("yes!"), biodra nad stopami
  { p: 1.0, x: -0.82, air: 0, torso: -86, nUA: 60, nFA: -80, fUA: 96, fFA: 82, nTh: 92, nSh: 90, fTh: 86, fSh: 95 },
]

const POSE_KEYS = ["x", "air", "torso", "nUA", "nFA", "fUA", "fFA", "nTh", "nSh", "fTh", "fSh"] as const

// Plan stóp: gdzie stoi kostka (X na parkiecie) i kiedy noga jest w powietrzu.
// plant = stopa stoi w miejscu, swing = przenoszenie nogi łukiem, air = noga z POSES (lot).
type FootSeg =
  | { p0: number; p1: number; kind: "plant"; x: number }
  | { p0: number; p1: number; kind: "swing"; x0: number; x1: number; lift: number }
  | { p0: number; p1: number; kind: "air" }

export const FOOT_PLANS: Record<"n" | "f", FootSeg[]> = {
  n: [
    { p0: 0, p1: 0.02, kind: "plant", x: -5.88 },
    { p0: 0.02, p1: 0.1, kind: "swing", x0: -5.88, x1: -5.25, lift: 0.16 },
    { p0: 0.1, p1: 0.155, kind: "plant", x: -5.25 },
    // długi krok przedostatni — mija drugą stopę i ląduje piętą daleko z przodu
    { p0: 0.155, p1: 0.33, kind: "swing", x0: -5.25, x1: -2.95, lift: 0.26 },
    { p0: 0.33, p1: 0.47, kind: "plant", x: -2.95 },
    { p0: 0.47, p1: 0.865, kind: "air" },
    { p0: 0.865, p1: 1.01, kind: "plant", x: -0.86 },
  ],
  f: [
    { p0: 0, p1: 0.05, kind: "plant", x: -6.12 },
    { p0: 0.05, p1: 0.18, kind: "swing", x0: -6.12, x1: -4.35, lift: 0.2 },
    { p0: 0.18, p1: 0.24, kind: "plant", x: -4.35 },
    // krok dostawny — stopa staje obok/przed pierwszą, oba odbicia razem
    { p0: 0.24, p1: 0.385, kind: "swing", x0: -4.35, x1: -2.65, lift: 0.18 },
    { p0: 0.385, p1: 0.48, kind: "plant", x: -2.65 },
    { p0: 0.48, p1: 0.87, kind: "air" },
    { p0: 0.87, p1: 1.01, kind: "plant", x: -0.66 },
  ],
}
/** Ile postępu zajmuje płynne przejście między nogą z IK (ziemia) a nogą z POSES (lot). */
const AIR_BLEND = 0.03

// ────────────────────────────────────────────────────────────────
// POMOCNICZE
// ────────────────────────────────────────────────────────────────
const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)
const catmull = (v0: number, v1: number, v2: number, v3: number, t: number) =>
  0.5 * (2 * v1 + (-v0 + v2) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t * t + (-v0 + 3 * v1 - 3 * v2 + v3) * t * t * t)
/** Punkt odsunięty od `a` o `len` w kierunku `angle` (konwencja kątów jak wyżej, Y w górę). */
export const add = (a: V2, angle: number, len: number): V2 => ({
  X: a.X + Math.cos(rad(angle)) * len,
  Y: a.Y - Math.sin(rad(angle)) * len,
})
/** Kąt odcinka a→b w naszej konwencji. */
const angleOf = (a: V2, b: V2) => deg(Math.atan2(-(b.Y - a.Y), b.X - a.X))
const bez = (a: number, c: number, b: number, t: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b

function poseAt(p: number): Pose {
  const n = POSES.length
  let i = 0
  while (i < n - 2 && p > POSES[i + 1].p) i++
  const a = POSES[i]
  const b = POSES[i + 1]
  const a0 = POSES[Math.max(0, i - 1)]
  const b1 = POSES[Math.min(n - 1, i + 2)]
  const t = clamp01((p - a.p) / (b.p - a.p))
  const out = { ...a, p }
  for (const k of POSE_KEYS) out[k] = catmull(a0[k], a[k], b[k], b1[k], t)
  return out
}

/** Dwuczłonowe IK: kolano zawsze z przodu (w stronę siatki), jak przy prawdziwym biegu. */
function legIK(hip: V2, ankle: V2): { th: number; sh: number } {
  const a = BODY.thigh
  const b = BODY.shin
  const dx = ankle.X - hip.X
  const dy = ankle.Y - hip.Y
  const d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, Math.hypot(dx, dy)))
  const phi = deg(Math.atan2(-dy, dx))
  const beta = deg(Math.acos(clamp01((a * a + d * d - b * b) / (2 * a * d))))
  const th = phi - beta
  const knee = add(hip, th, a)
  // przy nieosiągalnym celu kostka "dociąga" się po prostej — stopa unosi się na palcach
  const target = Math.hypot(dx, dy) > a + b ? add(hip, phi, a + b) : ankle
  return { th, sh: angleOf(knee, target) }
}

type LegState = { th: number; sh: number; footAngle: number }

function legAt(p: number, side: "n" | "f", hip: V2, fk: { th: number; sh: number }): LegState {
  const plan = FOOT_PLANS[side]
  const seg = plan.find((s) => p >= s.p0 && p < s.p1) ?? plan[plan.length - 1]
  const airFoot = { th: fk.th, sh: fk.sh, footAngle: fk.sh - 90 + 18 } // w locie palce lekko wyprostowane

  const ground = (s: FootSeg, q: number): LegState => {
    if (s.kind === "plant") {
      const ik = legIK(hip, { X: s.x, Y: BODY.ankle })
      return { ...ik, footAngle: 0 }
    }
    if (s.kind === "swing") {
      const t = clamp01((q - s.p0) / (s.p1 - s.p0))
      const ankle = { X: lerp(s.x0, s.x1, smooth(t)), Y: BODY.ankle + s.lift * Math.sin(Math.PI * t) }
      const ik = legIK(hip, ankle)
      // stopa odrywa się i stawia płasko; w środku przenoszenia ustawia się wzdłuż goleni
      const w = Math.sin(Math.PI * t)
      return { ...ik, footAngle: lerp(0, ik.sh - 90, w) }
    }
    return airFoot
  }

  if (seg.kind !== "air") return ground(seg, p)

  // lot — z płynnym przejściem na początku (odbicie) i na końcu (lądowanie)
  const idx = plan.indexOf(seg)
  const before = plan[idx - 1]
  const after = plan[idx + 1]
  const tIn = clamp01((p - seg.p0) / AIR_BLEND)
  const tOut = clamp01((seg.p1 - p) / AIR_BLEND)
  let leg = airFoot
  if (before && tIn < 1) {
    const g = ground(before, before.p1 - 1e-6)
    leg = mix(g, airFoot, smooth(tIn))
  }
  if (after && tOut < 1) {
    const g = ground(after, after.p0)
    leg = mix(g, leg, smooth(tOut))
  }
  return leg
}

/**
 * Gdzie noga "chce" stać na ziemi w chwili p i jak mocno (1 = stoi/przenoszona po ziemi,
 * 0 = lot). W oknach przejścia lot↔ziemia waga maleje płynnie, żeby biodra nie skakały.
 */
function groundTarget(p: number, side: "n" | "f"): { ankle: V2; w: number } | null {
  const plan = FOOT_PLANS[side]
  const seg = plan.find((s) => p >= s.p0 && p < s.p1) ?? plan[plan.length - 1]
  const at = (s: FootSeg, q: number): V2 | null => {
    if (s.kind === "plant") return { X: s.x, Y: BODY.ankle }
    if (s.kind === "swing") {
      const t = clamp01((q - s.p0) / (s.p1 - s.p0))
      return { X: lerp(s.x0, s.x1, smooth(t)), Y: BODY.ankle + s.lift * Math.sin(Math.PI * t) }
    }
    return null
  }
  if (seg.kind !== "air") return { ankle: at(seg, p)!, w: 1 }
  const idx = plan.indexOf(seg)
  const before = plan[idx - 1]
  const after = plan[idx + 1]
  const tIn = clamp01((p - seg.p0) / AIR_BLEND)
  const tOut = clamp01((seg.p1 - p) / AIR_BLEND)
  if (before && tIn < 1) return { ankle: at(before, before.p1 - 1e-6)!, w: 1 - smooth(tIn) }
  if (after && tOut < 1) return { ankle: at(after, after.p0)!, w: 1 - smooth(tOut) }
  return null
}

/** Biodra nie mogą być wyżej, niż sięga noga do swojego śladu (inaczej stopa by się ślizgała). */
function limitHip(p: number, hip: V2): V2 {
  const reach = (BODY.thigh + BODY.shin) * 0.985
  let y = hip.Y
  for (const side of ["n", "f"] as const) {
    const g = groundTarget(p, side)
    if (!g) continue
    const dx = Math.min(reach - 0.02, Math.abs(g.ankle.X - hip.X))
    const maxY = g.ankle.Y + Math.sqrt(reach * reach - dx * dx)
    y = lerp(y, Math.min(y, maxY), g.w)
  }
  return { X: hip.X, Y: y }
}

const mix = (a: LegState, b: LegState, t: number): LegState => ({
  th: lerp(a.th, b.th, t),
  sh: lerp(a.sh, b.sh, t),
  footAngle: lerp(a.footAngle, b.footAngle, t),
})

export type Skeleton = ReturnType<typeof skeletonAt>

/** Pełny szkielet zawodnika w płaszczyźnie Z_P (metry, Y w górę) dla postępu p. */
export function skeletonAt(p: number) {
  const pose = poseAt(p)
  const drop = (th: number, sh: number) => BODY.thigh * Math.sin(rad(th)) + BODY.shin * Math.sin(rad(sh))
  const air = Math.max(0, pose.air)
  let hip: V2 = limitHip(p, {
    X: pose.x,
    Y: air + BODY.ankle + Math.max(drop(pose.nTh, pose.nSh), drop(pose.fTh, pose.fSh)),
  })
  const nLeg = legAt(p, "n", hip, { th: pose.nTh, sh: pose.nSh })
  const fLeg = legAt(p, "f", hip, { th: pose.fTh, sh: pose.fSh })

  const build = (h: V2) => {
    const shoulder = add(h, pose.torso, BODY.torso)
    const armRoot = add(h, pose.torso, BODY.torso - 0.04)
    const neckTop = add(shoulder, pose.torso, BODY.neck)
    // głowa lekko przed osią tułowia (szyja naturalnie wychodzi do przodu), nie "nabita" na kręgosłup
    const head = add(add(shoulder, pose.torso, BODY.neck + BODY.headR), pose.torso + 90, 0.02)
    const arm = (ua: number, fa: number) => {
      const elbow = add(armRoot, ua, BODY.upperArm)
      const wrist = add(elbow, fa, BODY.forearm)
      const tip = add(wrist, fa, BODY.hand)
      return { elbow, wrist, tip, ua, fa }
    }
    const leg = (l: LegState) => {
      const knee = add(h, l.th, BODY.thigh)
      const ankle = add(knee, l.sh, BODY.shin)
      // oś buta lekko pod kostką; pięta z tyłu, palce z przodu
      const axis = add(ankle, l.footAngle + 90, 0.035)
      const heel = add(axis, l.footAngle + 180, 0.07)
      const toe = add(axis, l.footAngle, BODY.foot - 0.07)
      return { knee, ankle, heel, toe, th: l.th, sh: l.sh, footAngle: l.footAngle }
    }
    return {
      hip: h,
      shoulder,
      armRoot,
      neckTop,
      head,
      torso: pose.torso,
      air,
      nArm: arm(pose.nUA, pose.nFA),
      fArm: arm(pose.fUA, pose.fFA),
      nLeg: leg(nLeg),
      fLeg: leg(fLeg),
    }
  }

  let sk = build(hip)
  // Twarda blokada siatki: jeśli cokolwiek wystaje za NET_CLEAR, całe ciało cofa się o tyle.
  const maxX = Math.max(
    sk.head.X + BODY.headR,
    sk.nArm.tip.X,
    sk.fArm.tip.X,
    sk.nArm.elbow.X,
    sk.nLeg.toe.X,
    sk.fLeg.toe.X,
    sk.nLeg.knee.X + 0.06,
    sk.fLeg.knee.X + 0.06,
  )
  if (maxX > NET_CLEAR) {
    hip = { X: hip.X - (maxX - NET_CLEAR), Y: hip.Y }
    sk = build(hip)
  }
  return sk
}

// ────────────────────────────────────────────────────────────────
// PIŁKA (świat 3D)
// ────────────────────────────────────────────────────────────────
export const P_SET_IN = 0.4
export const P_HIT = 0.68
export const P_LAND = 0.755
/** Po odbiciach piłka leży w kadrze — od tej chwili już się nie toczy ani nie obraca. */
export const P_REST = 0.86
/** Przybliżenie kamery w granatowy panel leżącej piłki (finał intro, patrz `cameraAt`). */
export const P_ZOOM = 0.8
export const P_ZOOM_END = 0.985

export type V3 = { X: number; Y: number; Z: number }

const CONTACT_SK = skeletonAt(P_HIT)
/** Środek piłki w chwili uderzenia — liczony z dłoni, więc piłka zawsze trafia w rękę. */
export const CONTACT: V3 = (() => {
  const c = add(CONTACT_SK.nArm.tip, CONTACT_SK.nArm.fa, 0.07)
  return { X: c.X, Y: c.Y, Z: Z_P }
})()
export const LAND: V3 = { X: 5.0, Y: BALL_R, Z: Z_P + 1.6 }
// Po uderzeniu w parkiet: coraz niższe odbicia (czas lotu ~ √wysokości, prędkość w poziomie
// lekko maleje) i toczenie do zatrzymania. Piłka zostaje w kadrze, bo w nią wjeżdża kamera —
// wcześniej odlatywała w trybuny i znikała.
const BOUNCES = [
  { p0: P_LAND, p1: 0.795, x0: LAND.X, x1: 5.75, h: 0.85 },
  { p0: 0.795, p1: 0.818, x0: 5.75, x1: 6.15, h: 0.28 },
  { p0: 0.818, p1: 0.83, x0: 6.15, x1: 6.35, h: 0.075 },
]
export const REST: V3 = { X: 6.6, Y: BALL_R, Z: LAND.Z }

export function ballAt(p: number): V3 | null {
  if (p < P_SET_IN) return null
  if (p < P_HIT) {
    // wystawa: przylatuje z głębi (od rozgrywającego), łukiem z góry do ręki
    const t = (p - P_SET_IN) / (P_HIT - P_SET_IN)
    return {
      X: lerp(-0.55, CONTACT.X, t),
      Y: lerp(4.0, CONTACT.Y, t) + 3.6 * t * (1 - t),
      Z: lerp(Z_P + 4.5, Z_P, t),
    }
  }
  if (p < P_LAND) {
    // atak: punkt kontrolny nad prostą = piłka z rotacją "nurkuje" pod koniec lotu
    const t = (p - P_HIT) / (P_LAND - P_HIT)
    return {
      X: bez(CONTACT.X, 1.6, LAND.X, t),
      Y: bez(CONTACT.Y, 2.95, LAND.Y, t),
      Z: lerp(Z_P, LAND.Z, t),
    }
  }
  for (const b of BOUNCES) {
    if (p < b.p1) {
      const t = (p - b.p0) / (b.p1 - b.p0)
      return { X: lerp(b.x0, b.x1, t), Y: BALL_R + 4 * b.h * t * (1 - t), Z: LAND.Z }
    }
  }
  // toczenie z hamowaniem — prędkość na starcie równa tej z ostatniego odbicia
  const last = BOUNCES[BOUNCES.length - 1]
  const t = clamp01((p - last.p1) / (P_REST - last.p1))
  return { X: lerp(last.x1, REST.X, 1 - (1 - t) ** 2), Y: BALL_R, Z: REST.Z }
}

const SPIN_RATE = 4200 // stopni na całe intro — rotacja w locie
/**
 * Obrót piłki w stopniach (dodatni = zgodnie z ruchem wskazówek, jak przy rotacji w przód).
 * W locie stała prędkość; od uderzenia w parkiet piłka płynnie hamuje i staje w P_REST dokładnie
 * w pozycji `zoomPanel().spin` — wtedy granatowy panel, w który wjeżdża kamera, leży poziomo.
 */
export function ballSpinAt(p: number): number {
  if (p <= P_LAND) return p * SPIN_RATE
  const a = P_LAND * SPIN_RATE
  const t = clamp01((p - P_LAND) / (P_REST - P_LAND))
  const m0 = SPIN_RATE * (P_REST - P_LAND) // prędkość w chwili uderzenia (w jednostkach t)
  // cel: najbliższa pozycja docelowa nie bliżej niż przy równomiernym hamowaniu (m0/2) —
  // wtedy krzywa Hermite'a nie kręci piłką do tyłu
  const min = a + m0 / 2
  const end = min + ((((zoomPanel().spin - min) % 360) + 360) % 360)
  return (2 * t ** 3 - 3 * t ** 2 + 1) * a + (t ** 3 - 2 * t ** 2 + t) * m0 + (3 * t ** 2 - 2 * t ** 3) * end
}

/** Kierunek patrzenia głowy: za piłką (gdy jest w grze), inaczej przed siebie; z limitem szyi. */
export function gazeAt(p: number, sk: Skeleton): number {
  const base = sk.torso + 90
  const forward = Math.min(20, Math.max(-30, base))
  const ball = ballAt(p)
  const w = smooth(clamp01((p - P_SET_IN) / 0.06)) * (1 - smooth(clamp01((p - 0.88) / 0.07)))
  if (!ball || w <= 0) return forward
  const toBall = angleOf(sk.head, { X: ball.X, Y: ball.Y })
  const limited = Math.min(base + 45, Math.max(base - 75, toBall))
  return lerp(forward, limited, w)
}

// ────────────────────────────────────────────────────────────────
// KAMERA (kadr w jednostkach SVG)
// ────────────────────────────────────────────────────────────────
// Każda klatka mówi, jaki fragment płaszczyzny zawodnika (metry) musi być w kadrze, i gdzie
// celować (fX), gdy wąski ekran telefonu nie zmieści całości w poziomie.
type CamKey = { p: number; x0: number; x1: number; y0: number; y1: number; fX: number }
const CAM_KEYS: CamKey[] = [
  { p: 0.0, x0: -7.1, x1: -4.7, y0: -0.15, y1: 2.3, fX: -6.0 },
  { p: 0.14, x0: -6.4, x1: -3.8, y0: -0.15, y1: 2.4, fX: -5.2 },
  { p: 0.28, x0: -5.2, x1: -2.2, y0: -0.15, y1: 2.6, fX: -3.8 },
  { p: 0.4, x0: -4.2, x1: 0.4, y0: -0.15, y1: 3.2, fX: -2.6 },
  { p: 0.55, x0: -3.4, x1: 0.8, y0: 0.2, y1: 4.4, fX: -1.9 },
  { p: 0.68, x0: -2.6, x1: 0.9, y0: 0.7, y1: 4.3, fX: -1.2 },
  { p: 0.725, x0: -2.0, x1: 6.0, y0: -0.3, y1: 4.0, fX: 2.0 },
  // zbliżenie na uderzenie piłki w parkiet (wąsko, żeby na telefonie nie zginęło w trybunach)
  { p: 0.765, x0: 3.9, x1: 6.1, y0: -0.3, y1: 1.8, fX: 5.0 },
  // kamera zostaje przy piłce — dalej już tylko zoom w nią (`cameraAt`); wcześniejszy odjazd
  // na szeroki kadr i powrót wyglądał jak szarpnięcie w tę i z powrotem
  { p: 1.0, x0: 3.9, x1: 6.1, y0: -0.3, y1: 1.8, fX: 5.0 },
]
const CAM_FIELDS = ["x0", "x1", "y0", "y1", "fX"] as const
/** Akcja zajmuje najwyżej tyle wysokości kadru — góra zostaje na napisy na tle trybun. */
const SCENE_HEIGHT_SHARE = 0.62
/** Dół akcji (parkiet) ląduje na tej wysokości kadru. */
const FLOOR_AT = 0.93
/** Na wąskim ekranie kadr nie robi się wyższy niż tyle metrów (inaczej widać pół sufitu). */
const MAX_VIEW_H = 9

/**
 * Docelowa wysokość kadru zoomu w promieniach piłki: ~60% największego prostokąta o proporcjach
 * ekranu, jaki mieści się w granatowym panelu (zmierzone dla domyślnego wzoru z `ballPanels()`:
 * 0,45 r na telefonie, 0,43 r dla 1:1, 0,37 r dla 21:9, 0,31 r dla 32:9). Dzięki temu na końcu
 * na każdym ekranie widać sam granat, bez szwów i sąsiednich paneli.
 */
const zoomEndH = (aspect: number) => 0.27 / (1 + 0.15 * Math.max(0, aspect - 0.46))

/**
 * Kadr kamery (viewBox) w chwili p. Do P_ZOOM to przejazd po CAM_KEYS, potem "giga zoom": kadr
 * maleje wykładniczo (stałe tempo przybliżania dla oka), a cel — środek granatowego panelu
 * leżącej piłki — płynnie przesuwa się na środek ekranu. Na telefonie piłka bywa na brzegu
 * kadru, dlatego przesunięcie kończy się szybciej niż samo przybliżanie.
 */
export function cameraAt(p: number, aspect: number) {
  const base = baseCameraAt(p, aspect)
  // base.w = 0, gdy scena ma chwilowo zerową szerokość (np. w trakcie zmiany rozmiaru okna) —
  // bez tego dzielenie niżej dawało NaN w viewBox
  if (p <= P_ZOOM || !(base.w > 0)) return base
  const z = smooth(clamp01((p - P_ZOOM) / (P_ZOOM_END - P_ZOOM)))
  const T = zoomTargetAt(p)
  const h = Math.exp(lerp(Math.log(base.h), Math.log(T.r * zoomEndH(aspect)), z))
  const w = h * aspect
  const pan = smooth(clamp01(z * 2.2))
  const u = lerp((T.x - base.x) / base.w, 0.5, pan)
  const v = lerp((T.y - base.y) / base.h, 0.5, pan)
  return { x: T.x - u * w, y: T.y - v * h, w, h }
}

/** Środek granatowego panelu piłki na ekranie (jednostki SVG) i promień piłki. */
export function zoomTargetAt(p: number): P2 & { r: number } {
  const ball = ballAt(p) ?? REST
  // cel na wysokości leżącej piłki: zoom startuje jeszcze przy ostatnich odbiciach, a kamera
  // podskakująca za piłką trzęsłaby obrazem
  const b = project(ball.X, REST.Y, ball.Z)
  const r = BALL_R * b.s
  const a = rad(ballSpinAt(p))
  const { cx, cy } = zoomPanel()
  // jak SVG rotate(): x' = x·cos − y·sin, y' = x·sin + y·cos (oś y w dół)
  return { x: b.x + r * (cx * Math.cos(a) - cy * Math.sin(a)), y: b.y + r * (cx * Math.sin(a) + cy * Math.cos(a)), r }
}

function baseCameraAt(p: number, aspect: number) {
  const n = CAM_KEYS.length
  let i = 0
  while (i < n - 2 && p > CAM_KEYS[i + 1].p) i++
  const a = CAM_KEYS[i]
  const b = CAM_KEYS[i + 1]
  const a0 = CAM_KEYS[Math.max(0, i - 1)]
  const b1 = CAM_KEYS[Math.min(n - 1, i + 2)]
  const t = clamp01((p - a.p) / (b.p - a.p))
  const k = {} as Record<(typeof CAM_FIELDS)[number], number>
  for (const f of CAM_FIELDS) {
    // Catmull-Rom przycięty do zakresu odcinka — płynnie, ale bez "przestrzelenia" zoomu
    const v = catmull(a0[f], a[f], b[f], b1[f], t)
    k[f] = Math.min(Math.max(a[f], b[f]), Math.max(Math.min(a[f], b[f]), v))
  }
  const w = (k.x1 - k.x0) * S_P
  const h = (k.y1 - k.y0) * S_P
  let vw = Math.max(w, (h / SCENE_HEIGHT_SHARE) * aspect)
  let vh = vw / aspect
  if (vh > MAX_VIEW_H * S_P) {
    vh = MAX_VIEW_H * S_P
    vw = vh * aspect
  }
  const left = toScreen({ X: k.x0, Y: 0 }).x
  const right = toScreen({ X: k.x1, Y: 0 }).x
  const focus = toScreen({ X: k.fX, Y: 0 }).x
  const cx = vw >= right - left ? (left + right) / 2 : Math.min(right - vw / 2, Math.max(left + vw / 2, focus))
  const bottom = toScreen({ X: 0, Y: k.y0 }).y
  return { x: cx - vw / 2, y: bottom - FLOOR_AT * vh, w: vw, h: vh }
}

// ────────────────────────────────────────────────────────────────
// KSZTAŁTY
// ────────────────────────────────────────────────────────────────
/**
 * Obrys kończyny jako zamknięta ścieżka SVG: od `a` do `b`, promień zmienia się płynnie
 * r0 → rm (w punkcie tm, np. łydka/biceps) → r1, końce zaokrąglone.
 */
export function capsule(a: P2, b: P2, r0: number, rm: number, r1: number, tm = 0.5, steps = 6): string {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1e-6
  const ux = dx / len
  const uy = dy / len
  const nx = -uy
  const ny = ux
  const r = (t: number) =>
    Math.max(
      0.2 * Math.min(r0, r1),
      (r0 * ((t - tm) * (t - 1))) / (tm * 1) + (rm * (t * (t - 1))) / (tm * (tm - 1)) + (r1 * (t * (t - tm))) / (1 - tm),
    )
  const L: string[] = []
  const R: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const rr = r(t)
    const px = a.x + dx * t
    const py = a.y + dy * t
    L.push(`${(px + nx * rr).toFixed(1)} ${(py + ny * rr).toFixed(1)}`)
    R.push(`${(px - nx * rr).toFixed(1)} ${(py - ny * rr).toFixed(1)}`)
  }
  const re = r(1).toFixed(1)
  const rs = r(0).toFixed(1)
  return `M${L.join(" L")} A${re} ${re} 0 0 0 ${R[steps]} L${R.slice(0, steps).reverse().join(" L")} A${rs} ${rs} 0 0 0 ${L[0]} Z`
}

type Radii = [r0: number, rm: number, r1: number]

/**
 * Kończyna z RÓŻNYM obrysem z tyłu i z przodu (łydka/triceps z tyłu, kość piszczelowa/biceps
 * z przodu) — symetryczne "rurki" wyglądały sztucznie. Strona +n (lewa względem kierunku a→b)
 * to w naszym profilu zawsze tył kończyny, niezależnie od tego, jak jest obrócona.
 */
export function capsule2(a: P2, b: P2, back: Radii, front: Radii, tm = 0.5, steps = 7): string {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1e-6
  const nx = -dy / len
  const ny = dx / len
  const prof = ([r0, rm, r1]: Radii) => (t: number) =>
    Math.max(
      0.15 * Math.min(r0, r1),
      (r0 * ((t - tm) * (t - 1))) / tm + (rm * (t * (t - 1))) / (tm * (tm - 1)) + (r1 * (t * (t - tm))) / (1 - tm),
    )
  const rb = prof(back)
  const rf = prof(front)
  const L: string[] = []
  const R: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const px = a.x + dx * t
    const py = a.y + dy * t
    L.push(`${(px + nx * rb(t)).toFixed(1)} ${(py + ny * rb(t)).toFixed(1)}`)
    R.push(`${(px - nx * rf(t)).toFixed(1)} ${(py - ny * rf(t)).toFixed(1)}`)
  }
  // półokrąg na końcu ma średnicę = suma obu promieni (środek lekko przesunięty) — nadal gładko
  const re = ((rb(1) + rf(1)) / 2).toFixed(1)
  const rs = ((rb(0) + rf(0)) / 2).toFixed(1)
  return `M${L.join(" L")} A${re} ${re} 0 0 0 ${R[steps]} L${R.slice(0, steps).reverse().join(" L")} A${rs} ${rs} 0 0 0 ${L[0]} Z`
}

/** Zamknięty gładki kontur przez punkty (Catmull-Rom → krzywe Béziera). */
export function smoothClosed(pts: P2[]): string {
  const n = pts.length
  const f = (v: number) => v.toFixed(1)
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]
    const p1 = pts[i]
    const p2 = pts[(i + 1) % n]
    const p3 = pts[(i + 2) % n]
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    d += `C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(p2.x)} ${f(p2.y)}`
  }
  return d + "Z"
}

// ────────────────────────────────────────────────────────────────
// WZÓR PIŁKI
// ────────────────────────────────────────────────────────────────
type T3 = [number, number, number]
const unit3 = (p: T3): T3 => {
  const l = Math.hypot(p[0], p[1], p[2])
  return [p[0] / l, p[1] / l, p[2] / l]
}

export type BallPanel = { d: string; pts: P2[]; color: 0 | 1 | 2 }

/**
 * Panele klasycznej piłki siatkowej jako ścieżki SVG w jednostkach promienia (koło r = 1).
 * Piłka to "nadmuchana kostka": 6 ścian po 3 równoległe pasy, a pasy sąsiednich ścian są do
 * siebie prostopadłe (tak szyje się prawdziwe piłki). Ściany rzutujemy na kulę, obracamy o
 * (tiltX, tiltY) i rysujemy przednią połowę — kawałki panelu za krawędzią kuli są przycinane,
 * a w miejscu cięcia ścieżka idzie po obwodzie, żeby przy brzegu nie zostały szpary.
 * Zwraca `color` = numer pasa w ścianie (0, 1, 2) — kolory dobiera komponent.
 */
export function ballPanels(tiltX = 0.42, tiltY = -0.62): BallPanel[] {
  // [normalna ściany, oś podziału na pasy, druga oś]; osie podziału zmieniają się cyklicznie,
  // więc pasy sąsiednich ścian są prostopadłe
  const faces: [T3, T3, T3][] = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    [[-1, 0, 0], [0, 1, 0], [0, 0, 1]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [1, 0, 0], [0, 1, 0]],
  ]
  const cx = Math.cos(tiltX)
  const sx = Math.sin(tiltX)
  const cy = Math.cos(tiltY)
  const sy = Math.sin(tiltY)
  const rotate = ([x, y, z]: T3): T3 => {
    const y1 = y * cx - z * sx
    const z1 = y * sx + z * cx
    return [x * cy + z1 * sy, y1, -x * sy + z1 * cy]
  }
  const N = 14 // próbek na krawędź panelu
  const out: BallPanel[] = []

  faces.forEach(([n, a, b], fi) => {
    for (let s = 0; s < 3; s++) {
      const u0 = -1 + (2 * s) / 3
      const u1 = u0 + 2 / 3
      const rect: [number, number][] = []
      const edge = (ua: number, va: number, ub: number, vb: number) => {
        for (let i = 0; i < N; i++) rect.push([ua + ((ub - ua) * i) / N, va + ((vb - va) * i) / N])
      }
      edge(u0, -1, u1, -1)
      edge(u1, -1, u1, 1)
      edge(u1, 1, u0, 1)
      edge(u0, 1, u0, -1)
      let poly = rect.map(([u, v]) =>
        rotate(unit3([n[0] + u * a[0] + v * b[0], n[1] + u * a[1] + v * b[1], n[2] + u * a[2] + v * b[2]])),
      )
      // widz patrzy z +Z: zostaje przednia połowa (z ≥ 0)
      const start = poly.findIndex((p) => p[2] >= 0)
      if (start < 0) continue
      poly = [...poly.slice(start), ...poly.slice(0, start)]
      const clipped: T3[] = []
      let exit: T3 | null = null
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i]
        const q = poly[(i + 1) % poly.length]
        const pIn = p[2] >= 0
        const qIn = q[2] >= 0
        if (pIn) clipped.push(p)
        if (pIn === qIn) continue
        const t = p[2] / (p[2] - q[2])
        const hit = unit3([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 0])
        if (pIn) {
          exit = hit
          clipped.push(hit)
        } else if (exit) {
          // po obwodzie kuli (krótszą drogą) od wyjścia do ponownego wejścia
          const a0 = Math.atan2(exit[1], exit[0])
          let da = Math.atan2(hit[1], hit[0]) - a0
          if (da > Math.PI) da -= Math.PI * 2
          if (da < -Math.PI) da += Math.PI * 2
          const steps = Math.ceil(Math.abs(da) / 0.12)
          for (let k = 1; k < steps; k++) {
            const ang = a0 + (da * k) / steps
            clipped.push([Math.cos(ang), Math.sin(ang), 0])
          }
          clipped.push(hit)
          exit = null
        }
      }
      // rzut prostokątny; w SVG oś y rośnie w dół
      const pts = clipped.map((p) => ({ x: p[0], y: -p[1] }))
      const d = `M${pts.map((q) => `${q.x.toFixed(3)} ${q.y.toFixed(3)}`).join(" L")}Z`
      // przeciwne ściany z odwróconą kolejnością kolorów — sąsiednie panele rzadziej mają ten sam kolor
      out.push({ d, pts, color: (fi % 2 === 0 ? s : 2 - s) as 0 | 1 | 2 })
    }
  })
  return out
}

/** Panele w domyślnym ułożeniu — to samo rysuje komponent i w to celuje zoom kamery. */
export const BALL_PANELS = ballPanels()

let zoomPanelCache: { cx: number; cy: number; spin: number } | null = null
/**
 * Granatowy panel (kolor 2), w który wjeżdża kamera na końcu: największy widoczny, czyli najmniej
 * skrócony i najbliżej środka kuli. Zwraca jego środek (współrzędne jednostkowe piłki, jak `d`)
 * i obrót piłki, przy którym dłuższa oś panelu leży poziomo. Z dwóch takich obrotów wybieramy ten,
 * który odsuwa panel od odblasku (`ballHi` w komponencie, środek ~(−0,36, −0,44)) — wtedy na końcu
 * ekran wypełnia głęboki granat, a nie rozjaśniony błękit.
 */
export function zoomPanel(): { cx: number; cy: number; spin: number } {
  if (zoomPanelCache) return zoomPanelCache
  let best: { area: number; cx: number; cy: number; axis: number } | null = null
  for (const panel of BALL_PANELS) {
    if (panel.color !== 2) continue
    const q = panel.pts
    let A = 0
    let cx = 0
    let cy = 0
    for (let i = 0; i < q.length; i++) {
      const a = q[i]
      const b = q[(i + 1) % q.length]
      const cr = a.x * b.y - b.x * a.y
      A += cr
      cx += (a.x + b.x) * cr
      cy += (a.y + b.y) * cr
    }
    if (Math.abs(A) < 1e-6) continue // szczątkowe skrawki przy krawędzi kuli
    cx /= 3 * A
    cy /= 3 * A
    let sxx = 0
    let syy = 0
    let sxy = 0
    for (const v of q) {
      sxx += (v.x - cx) ** 2
      syy += (v.y - cy) ** 2
      sxy += (v.x - cx) * (v.y - cy)
    }
    const area = Math.abs(A) / 2
    if (!best || area > best.area) best = { area, cx, cy, axis: deg(0.5 * Math.atan2(2 * sxy, sxx - syy)) }
  }
  if (!best) return (zoomPanelCache = { cx: 0, cy: 0, spin: 0 })
  const { cx, cy, axis } = best
  const darkness = (spin: number) => {
    const a = rad(spin)
    return Math.hypot(cx * Math.cos(a) - cy * Math.sin(a) + 0.36, cx * Math.sin(a) + cy * Math.cos(a) + 0.44)
  }
  const spin = darkness(-axis) >= darkness(180 - axis) ? -axis : 180 - axis
  return (zoomPanelCache = { cx, cy, spin })
}
