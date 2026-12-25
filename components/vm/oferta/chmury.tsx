/**
 * Co to jest: chmury strony /o-aplikacji. Pasma leżą na granicach sekcji i zasłaniają zmianę koloru nieba,
 *   obłoki płyną w tle sekcji.
 * Eksportuje: Chmury({ uklad }) — pasma na granicy, Obloki({ uklad }) — tło wewnątrz sekcji, Gwiazdy() — nad stopką.
 * Używany przez: app/o-aplikacji/page.tsx, zeszyt.tsx, pokaz-przewijany.tsx.
 * Uwagi:
 * - Bez JS i WebGL. Ruch przy przewijaniu robi animation-timeline: view() w strona.css, a gdzie go nie ma, chmury stoją.
 * - Jednostka --j to 1% szerokości pasma (patrz .os w strona.css), więc układ jest taki sam na każdym ekranie.
 *   x, y i szer podajemy w niej dla pasm; w tle sekcji x i y to procenty sekcji.
 * - Obrazy pochodzą z tego samego generatora co chmury w otwarciu (światło z lewej, kremowe szczyty, błękitny spód).
 */
import type { CSSProperties } from "react"

type Plik = "pasmo-1" | "pasmo-2" | "oblok-1" | "oblok-2" | "oblok-3"
// lot: o ile chmura przesuwa się względem strony przy przewijaniu, czas: długość jednego przepłynięcia w sekundach.
type Chmura = { plik: Plik; x: number; y: number; szer: number; lot: number; czas: number; odbita?: boolean; kryje?: number }

const ROZMIAR: Record<Plik, [number, number]> = {
  "pasmo-1": [2000, 452], "pasmo-2": [2000, 409], "oblok-1": [750, 355], "oblok-2": [677, 267], "oblok-3": [556, 304],
}

// Kolejność od najdalszej do najbliższej: bliższe są większe i przesuwają się szybciej.
const PASMA = {
  swit: [
    { plik: "pasmo-2", x: -4, y: -15, szer: 92, lot: 2, czas: 46, odbita: true, kryje: .85 },
    { plik: "pasmo-1", x: -20, y: -12, szer: 124, lot: 6, czas: 34 },
  ],
  film: [
    { plik: "pasmo-1", x: -8, y: -16, szer: 94, lot: 2, czas: 48, odbita: true, kryje: .9 },
    { plik: "pasmo-2", x: -20, y: -12, szer: 130, lot: 6, czas: 36 },
  ],
  niebo: [
    { plik: "pasmo-2", x: -8, y: -17, szer: 96, lot: 2, czas: 50, kryje: .9 },
    { plik: "pasmo-1", x: -18, y: -13, szer: 128, lot: 6, czas: 36, odbita: true },
  ],
  zloto: [
    { plik: "pasmo-1", x: -6, y: -18, szer: 98, lot: 2, czas: 48, odbita: true, kryje: .9 },
    { plik: "pasmo-2", x: -16, y: -13, szer: 132, lot: 6, czas: 38 },
  ],
  zmierzch: [
    { plik: "pasmo-1", x: -2, y: -18, szer: 94, lot: 2, czas: 52, kryje: .9 },
    { plik: "pasmo-2", x: -22, y: -13, szer: 134, lot: 6, czas: 36, odbita: true },
  ],
} satisfies Record<string, Chmura[]>

// Obłok może wystawać poza górę sekcji, ale nie poza dół: tam zakryłoby go tło następnej i zostałaby prosta krawędź.
const TLA = {
  // Scena stoi, a obłoki mijają ją z dołu do góry, każdy w swoim tempie.
  zeszyt: [
    { plik: "oblok-3", x: 72, y: 5, szer: 18, lot: -4, czas: 40, kryje: .8 },
    { plik: "oblok-1", x: -12, y: 24, szer: 34, lot: 4, czas: 34 },
    { plik: "oblok-2", x: 74, y: 41, szer: 30, lot: 9, czas: 30, odbita: true },
    { plik: "oblok-3", x: -4, y: 58, szer: 20, lot: -3, czas: 38, odbita: true, kryje: .8 },
    { plik: "oblok-1", x: 66, y: 69, szer: 36, lot: 6, czas: 32, odbita: true },
    { plik: "oblok-2", x: -10, y: 79, szer: 28, lot: 9, czas: 36 },
  ],
  zawodnik: [
    { plik: "oblok-2", x: 70, y: -2, szer: 26, lot: 5, czas: 38, kryje: .9 },
    { plik: "oblok-1", x: -10, y: 38, szer: 30, lot: 8, czas: 32, odbita: true },
  ],
  organizator: [
    { plik: "oblok-2", x: 74, y: 5, szer: 26, lot: 5, czas: 36, kryje: .9 },
    { plik: "oblok-3", x: -3, y: 19, szer: 18, lot: -4, czas: 42, kryje: .8 },
    { plik: "oblok-1", x: 70, y: 36, szer: 32, lot: 8, czas: 34, odbita: true },
    { plik: "oblok-2", x: -12, y: 53, szer: 30, lot: 5, czas: 38, odbita: true },
    { plik: "oblok-3", x: 80, y: 68, szer: 17, lot: -4, czas: 40, kryje: .8 },
    { plik: "oblok-1", x: -14, y: 76, szer: 34, lot: 8, czas: 32 },
  ],
  telefon: [
    { plik: "oblok-2", x: -6, y: 13, szer: 26, lot: 4, czas: 38, odbita: true, kryje: .9 },
    { plik: "oblok-3", x: 78, y: 24, szer: 20, lot: 7, czas: 34 },
  ],
  pytania: [
    { plik: "oblok-1", x: 78, y: 4, szer: 28, lot: 6, czas: 36, odbita: true },
    { plik: "oblok-3", x: -7, y: 50, szer: 22, lot: 9, czas: 32 },
  ],
} satisfies Record<string, Chmura[]>

function Obraz({ c, jednostka }: { c: Chmura; jednostka: "j" | "%" }) {
  const [w, h] = ROZMIAR[c.plik]
  const pasmo = c.plik.startsWith("pasmo")
  const adres = `/img/oferta/niebo/${c.plik}`
  const poz = (n: number) => (jednostka === "%" ? `${n}%` : `calc(${n} * var(--j))`)
  return (
    <span
      className="os-chmura"
      style={{
        left: poz(c.x), top: poz(c.y), width: `calc(${c.szer} * var(--j))`, opacity: c.kryje,
        "--lot": `calc(${c.lot} * var(--j))`, "--czas": `${c.czas}s`,
      } as CSSProperties}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- gotowe WebP z przezroczystością */}
      <img
        src={`${adres}.webp`} width={w} height={h} alt="" loading="lazy" decoding="async" draggable={false}
        srcSet={pasmo ? `${adres}-m.webp 1000w, ${adres}.webp 2000w` : undefined}
        sizes={pasmo ? "max(160vw, 104vh)" : undefined}
        className={c.odbita ? "os-odbita" : undefined}
      />
    </span>
  )
}

/** Pasma na granicy dwóch sekcji. Element nie zajmuje miejsca w układzie. */
export function Chmury({ uklad }: { uklad: keyof typeof PASMA }) {
  return (
    <div className="os-chmury" aria-hidden="true">
      {PASMA[uklad].map((c, i) => <Obraz key={i} c={c} jednostka="j" />)}
    </div>
  )
}

/** Obłoki w tle sekcji, zawsze pod treścią. */
export function Obloki({ uklad }: { uklad: keyof typeof TLA }) {
  return (
    <div className="os-obloki" aria-hidden="true">
      {TLA[uklad].map((c, i) => <Obraz key={i} c={c} jednostka="%" />)}
    </div>
  )
}

// Stałe ziarno: serwer i przeglądarka muszą narysować to samo niebo.
const GWIAZDY = (() => {
  let z = 7
  const los = () => (z = (z * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 3 }, () =>
    Array.from({ length: 20 }, () => ({
      x: Math.round(los() * 1000), y: Math.round(600 * (1 - los() ** 1.7)), r: Number((.7 + los() ** 3 * 1.5).toFixed(2)),
    })),
  )
})()

/** Gwiazdy nad stopką, gęściej ku dołowi. */
export function Gwiazdy() {
  return (
    <svg className="os-gwiazdy" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {GWIAZDY.map((grupa, i) => (
        <g key={i}>{grupa.map(g => <circle key={`${g.x}-${g.y}`} cx={g.x} cy={g.y} r={g.r} />)}</g>
      ))}
    </svg>
  )
}
