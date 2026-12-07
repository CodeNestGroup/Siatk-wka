/**
 * Scena boiska w rzucie izometrycznym — geometria animacji „Ścięcie”
 *
 * Co to jest: czysta matematyka przeniesiona 1:1 z prototypu (Start.dc.html): dla postępu akcji
 * p ∈ [0, 1] liczy ścieżki SVG boiska, siatki, zawodników i piłki. Bez Reacta i bez DOM-u.
 * Eksportuje: scenaBoiska(p) → obiekt ze ścieżkami (top, court, ballNear, attBo, …).
 * Używany przez: components/vm/animacja-boiska.tsx (ekran logowania; później strona startowa).
 * Uwagi: fazy akcji — 0–0.18 rozegranie, 0.18–0.46 najazd, 0.46–0.58 wyskok, 0.58–0.72 ścięcie,
 * dalej punkt. Logowanie zatrzymuje animację na 0.58 (piłka nad atakującym). Liczby (pozycje,
 * kąty, czasy faz) są z prototypu — zmieniaj je tylko razem z projektem.
 */
type P3 = [number, number, number]

const IS = 34
const OX = 336
const OY = 180
const ip = (x: number, y: number, z: number): [number, number] => [OX + (x - y) * 0.866 * IS, OY + (x + y) * 0.5 * IS - z * IS]
const r1 = (n: number) => Math.round(n * 10) / 10
const pt = (x: number, y: number, z: number) => {
  const q = ip(x, y, z)
  return r1(q[0]) + " " + r1(q[1])
}
const poly = (a: P3[]) => "M" + a.map((q) => pt(q[0], q[1], q[2])).join("L") + "Z"
const sgm = (a: P3, b: P3) => "M" + pt(a[0], a[1], a[2]) + "L" + pt(b[0], b[1], b[2])
const el = (x: number, y: number, z: number, rx: number, ry: number) => {
  const q = ip(x, y, z)
  return "M" + r1(q[0] - rx) + " " + r1(q[1]) + "a" + r1(rx) + " " + r1(ry) + " 0 1 0 " + r1(2 * rx) + " 0a" + r1(rx) + " " + r1(ry) + " 0 1 0 " + r1(-2 * rx) + " 0Z"
}
const cl = (v: number) => Math.min(1, Math.max(0, v))
const seg = (p: number, a: number, b: number) => cl((p - a) / (b - a))
const sm = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const L3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const Q3 = (a: P3, c: P3, b: P3, t: number) => L3(L3(a, c, t), L3(c, b, t), t)

function keys(p: number, ks: [number, P3][]): P3 {
  if (p <= ks[0][0]) return ks[0][1]
  for (let i = 1; i < ks.length; i++) if (p <= ks[i][0]) return L3(ks[i - 1][1], ks[i][1], sm(seg(p, ks[i - 1][0], ks[i][0])))
  return ks[ks.length - 1][1]
}

const SB: P3 = [8.1, 6.0, 2.3]
const CT: P3 = [8.3, 2.6, 3.45]
const CC: P3 = [8.7, 4.6, 6.4]
const LD: P3 = [15.4, 6.9, 0.12]
const BN: P3 = [17.6, 8.2, 0.12]

function ballAt(p: number): P3 {
  if (p < 0.06) return SB
  if (p < 0.56) return Q3(SB, CC, CT, sm(seg(p, 0.06, 0.56)))
  if (p < 0.58) return CT
  if (p < 0.7) {
    const t = seg(p, 0.58, 0.7)
    return L3(CT, LD, t * t)
  }
  if (p < 0.86) {
    const t = seg(p, 0.7, 0.86)
    const q = L3(LD, BN, t)
    q[2] = 0.12 + 2.2 * t * (1 - t)
    return q
  }
  return BN
}

type Postac = { sh: string; bo: string; he: string; ar: string }

function fig(x: number, y: number, z: number, arm: P3): Postac {
  const k = 1 - Math.min(z, 1.2) * 0.3
  return { sh: el(x, y, 0, 16 * k, 9 * k), bo: sgm([x, y, z + 0.15], [x, y, z + 1.3]), he: el(x, y, z + 1.62, 8, 8), ar: sgm([x, y, z + 1.3], [x + arm[0], y + arm[1], z + 1.3 + arm[2]]) }
}
const join = (fs: Postac[], k: keyof Postac) => fs.map((f) => f[k]).join("")
const DOWN: P3 = [0.1, 0, -0.85]

const BASE = (() => {
  let mesh = ""
  for (let y = -0.6; y < 9.7; y += 0.6) mesh += sgm([9, y, 1.43], [9, y, 2.43])
  ;[1.68, 1.93, 2.18].forEach((z) => {
    mesh += sgm([9, -0.6, z], [9, 9.6, z])
  })
  return {
    top: poly([[-1, -1, 0], [19, -1, 0], [19, 10, 0], [-1, 10, 0]]),
    right: poly([[19, -1, 0], [19, 10, 0], [19, 10, -0.6], [19, -1, -0.6]]),
    front: poly([[-1, 10, 0], [19, 10, 0], [19, 10, -0.6], [-1, 10, -0.6]]),
    court: poly([[0, 0, 0], [18, 0, 0], [18, 9, 0], [0, 9, 0]]),
    lines: sgm([0, 0, 0], [18, 0, 0]) + sgm([18, 0, 0], [18, 9, 0]) + sgm([18, 9, 0], [0, 9, 0]) + sgm([0, 9, 0], [0, 0, 0]) + sgm([9, 0, 0], [9, 9, 0]),
    att: sgm([6, 0, 0], [6, 9, 0]) + sgm([12, 0, 0], [12, 9, 0]),
    edge: "M" + pt(-1, 10, 0) + "L" + pt(19, 10, 0) + "L" + pt(19, -1, 0),
    posts: sgm([9, -0.6, 0], [9, -0.6, 2.43]) + sgm([9, 9.6, 0], [9, 9.6, 2.43]),
    net: poly([[9, -0.6, 1.43], [9, 9.6, 1.43], [9, 9.6, 2.43], [9, -0.6, 2.43]]),
    mesh,
    ntop: sgm([9, -0.6, 2.43], [9, 9.6, 2.43]),
  }
})()

function ballPaths(b: P3, p: number) {
  const q = ip(b[0], b[1], b[2])
  const a = p * 12.5
  const r = 8.5
  const x1 = q[0] + Math.cos(a) * r
  const y1 = q[1] + Math.sin(a) * r
  const x2 = q[0] - Math.cos(a) * r
  const y2 = q[1] - Math.sin(a) * r
  const cx = q[0] - Math.sin(a) * 5
  const cy = q[1] + Math.cos(a) * 5
  return { ball: el(b[0], b[1], b[2], r, r), seam: "M" + r1(x1) + " " + r1(y1) + "Q" + r1(cx) + " " + r1(cy) + " " + r1(x2) + " " + r1(y2) }
}

export function scenaBoiska(p: number) {
  const b = ballAt(p)
  const bp = ballPaths(b, p)
  const far = b[0] < 9
  let ax = 2.6
  let ay = 3.6
  let az = 0
  if (p >= 0.18 && p < 0.46) {
    const u = sm(seg(p, 0.18, 0.46))
    ax = lerp(2.6, 7.2, u)
    ay = lerp(3.6, 2.8, u)
    az = 0.07 * Math.abs(Math.sin(u * Math.PI * 3))
  } else if (p >= 0.46 && p < 0.58) {
    const u = seg(p, 0.46, 0.58)
    ax = lerp(7.2, 7.75, u)
    ay = lerp(2.8, 2.65, u)
    az = 1.05 * Math.sin((u * Math.PI) / 2)
  } else if (p >= 0.58 && p < 0.72) {
    const u = seg(p, 0.58, 0.72)
    ax = lerp(7.75, 8.05, u)
    ay = lerp(2.65, 2.6, u)
    az = 1.05 * Math.cos((u * Math.PI) / 2)
  } else if (p >= 0.72) {
    ax = 8.05
    ay = 2.6
  }
  const att = fig(ax, ay, az, keys(p, [[0.18, DOWN], [0.4, [-0.5, 0.1, -0.55]], [0.52, [-0.35, 0.05, 0.95]], [0.58, [0.45, -0.05, 0.95]], [0.66, [0.55, 0, -0.4]], [0.8, [0.2, 0, -0.9]]]))
  const setter = fig(8.1, 6.0, 0, keys(p, [[0.05, [0.05, 0, 0.95]], [0.16, [0.15, 0, -0.85]]]))
  const farF = [setter, fig(3.4, 7.3, 0, DOWN), fig(1.6, 1.3, 0, DOWN)]
  const bz = 0.6 * Math.sin(seg(p, 0.5, 0.64) * Math.PI)
  const barm: P3 = [0.05, 0, bz > 0.02 ? 1.05 : 0.7]
  const d2 = seg(p, 0.64, 0.72)
  const nearF = [fig(9.75, 2.2, bz, barm), fig(9.75, 3.4, bz, barm), fig(15.8, 2.2, 0, [0.4, 0.2, -0.3]), fig(12.8, 4.6, 0, [0.4, 0.2, -0.3]), fig(lerp(14.2, 14.8, d2), lerp(7.9, 7.4, d2), 0, [0.45, -0.2, -0.25])]
  let trail = ""
  if (p > 0.06 && p < 0.9) {
    for (let k = 0; k <= 10; k++) {
      const t = Math.max(0.06, p - 0.14 + k * 0.014)
      const q = ballAt(Math.min(t, p))
      trail += (k ? "L" : "M") + pt(q[0], q[1], q[2])
    }
  }
  const sx = 18 * cl(p * 1.12)
  const cien = 1 - Math.min(b[2], 4) * 0.12
  return {
    ...BASE,
    scan: sgm([sx, -0.6, 0.01], [sx, 9.6, 0.01]),
    trail,
    ballSh: el(b[0], b[1], 0, 9 * cien, 5 * cien),
    farSh: join(farF, "sh"), farBo: join(farF, "bo"), farAr: join(farF, "ar"), farHe: join(farF, "he"),
    attSh: att.sh, attBo: att.bo, attAr: att.ar, attHe: att.he,
    nearSh: join(nearF, "sh"), nearBo: join(nearF, "bo"), nearAr: join(nearF, "ar"), nearHe: join(nearF, "he"),
    ballFar: far ? bp.ball : "", seamFar: far ? bp.seam : "", ballNear: far ? "" : bp.ball, seamNear: far ? "" : bp.seam,
    glow: el(CT[0], CT[1], CT[2], 18, 18),
    glowOn: p >= 0.57 && p < 0.6,
  }
}
