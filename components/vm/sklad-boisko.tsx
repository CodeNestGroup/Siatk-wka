"use client"

/**
 * Skład meczu: boisko izometryczne z koszulkami #1–#12 i lista zawodników (karuzela)
 *
 * Co to jest: widżet z karty „Najbliższy mecz” z prototypu (Main.dc.html, rosterW). Pierwszy panel
 * to boisko: 12 miejsc (zajęte = biała koszulka, Ty = zielona, wolne = przerywana) i do 4 rezerwowych
 * na ławce. Drugi panel to lista zawodników w dwóch kolumnach. Przełącza się strzałkami,
 * kropkami albo przesunięciem palca; kliknięcie koszulki pokazuje tę osobę na liście.
 * Eksportuje: SkladBoisko({ mecz }), ListaSkladu({ mecz, etykieta, podswietl?, listaRef?, platnosci?, mvp? }).
 * Używany przez: app/pulpit/pulpit-ekran.tsx, components/vm/szczegoly-meczu.tsx (sama lista).
 * Uwagi: geometria (rzut, pozycje miejsc i ławki) 1:1 z prototypu. Zawodnik #k stoi na miejscu k —
 * kolejność wg kolejności zapisu, jak w lib/mecze.ts. Boisko tylko dla meczów na 12 osób;
 * przy innej liczbie miejsc zostaje sama lista (jak w prototypie).
 */
import { useRef, useState, type RefObject } from "react"
import { ChevronLeft, ChevronRight, CircleCheck, CircleX } from "lucide-react"
import type { MeczPulpitu, ZawodnikWSkladzie } from "@/lib/mecze"
import { inicjaly } from "./use-sesja"

// ── Geometria małego boiska (viewBox 372×232) — wartości z prototypu ──
type P3 = [number, number, number]
const IS = 13.5
const OX = 132
const OY = 22
const ip = (x: number, y: number, z: number): [number, number] => [OX + (x - y) * 0.866 * IS, OY + (x + y) * 0.5 * IS - z * IS]
const r1 = (n: number) => Math.round(n * 10) / 10
const pt = (x: number, y: number, z: number) => {
  const q = ip(x, y, z)
  return r1(q[0]) + " " + r1(q[1])
}
const poly = (a: P3[]) => "M" + a.map((q) => pt(q[0], q[1], q[2])).join("L") + "Z"
const sgm = (a: P3, b: P3) => "M" + pt(a[0], a[1], a[2]) + "L" + pt(b[0], b[1], b[2])
const pct = (p: [number, number]) => ({ x: r1((p[0] / 372) * 100), y: r1((p[1] / 232) * 100) })

// Pierwsza linia odsunięta od siatki (5.6 i 12.4), żeby koszulki nie zlewały się z siatką i słupkami.
const SEAT_XY: [number, number][] = [[2.6, 1.5], [2.6, 4.5], [2.6, 7.5], [5.6, 1.5], [5.6, 4.5], [5.6, 7.5], [12.4, 1.5], [12.4, 4.5], [12.4, 7.5], [15.4, 1.5], [15.4, 4.5], [15.4, 7.5]]
const BENCH_XY: [number, number][] = [[11.5, 13.6], [9, 13.6], [6.5, 13.6], [4, 13.6]]

const CG = (() => {
  let mesh = ""
  for (let y = 0; y < 9.6; y += 0.8) mesh += sgm([9, y, 1.43], [9, y, 2.43])
  ;[1.76, 2.1].forEach((z) => {
    mesh += sgm([9, -0.6, z], [9, 9.6, z])
  })
  return {
    top: poly([[-1, -1, 0], [19, -1, 0], [19, 10, 0], [-1, 10, 0]]),
    right: poly([[19, -1, 0], [19, 10, 0], [19, 10, -0.6], [19, -1, -0.6]]),
    front: poly([[-1, 10, 0], [19, 10, 0], [19, 10, -0.6], [-1, 10, -0.6]]),
    court: poly([[0, 0, 0], [18, 0, 0], [18, 9, 0], [0, 9, 0]]),
    lines: sgm([0, 0, 0], [18, 0, 0]) + sgm([18, 0, 0], [18, 9, 0]) + sgm([18, 9, 0], [0, 9, 0]) + sgm([0, 9, 0], [0, 0, 0]) + sgm([9, 0, 0], [9, 9, 0]),
    att: sgm([6, 0, 0], [6, 9, 0]) + sgm([12, 0, 0], [12, 9, 0]),
    bTop: poly([[3, 13, 0.45], [12.6, 13, 0.45], [12.6, 14.2, 0.45], [3, 14.2, 0.45]]),
    bFront: poly([[3, 14.2, 0], [12.6, 14.2, 0], [12.6, 14.2, 0.45], [3, 14.2, 0.45]]),
    bRight: poly([[12.6, 13, 0], [12.6, 14.2, 0], [12.6, 14.2, 0.45], [12.6, 13, 0.45]]),
    posts: sgm([9, -0.6, 0], [9, -0.6, 2.43]) + sgm([9, 9.6, 0], [9, 9.6, 2.43]),
    net: poly([[9, -0.6, 1.43], [9, 9.6, 1.43], [9, 9.6, 2.43], [9, -0.6, 2.43]]),
    mesh,
    ntop: sgm([9, -0.6, 2.43], [9, 9.6, 2.43]),
    seat: SEAT_XY.map((q) => ({ ...pct(ip(q[0], q[1], 0)), side: q[0] < 9 ? "A" : "B", z: (q[0] < 9 ? 10 : 30) + Math.round((q[0] + q[1]) / 2) })),
    bench: BENCH_XY.map((q, j) => ({ ...pct(ip(q[0], q[1], 0.45)), z: 48 - j })),
  }
})()

const KOSZULKA = "M7.5 2.5L3 4.6L1 9L4.6 10.6L5.6 9.4V21.5H18.4V9.4L19.4 10.6L23 9L21 4.6L16.5 2.5C15.7 4.6 14.1 5.5 12 5.5C9.9 5.5 8.3 4.6 7.5 2.5Z"

const odmiana = (n: number, a: string, b: string, c: string) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c)

type Koszulka = { klucz: string; x: number; y: number; z: number; n: string; cls: "pl" | "me" | "free" | "res"; ja: boolean; tip: string; aria: string; cel: string }

export function SkladBoisko({ mecz }: { mecz: MeczPulpitu }) {
  const maBoisko = mecz.pojemnosc === 12 && !mecz.odwolany
  const [widok, setWidok] = useState<"boisko" | "lista">("boisko")
  const [podswietl, setPodswietl] = useState("")
  const dotyk = useRef<number | null>(null)
  const lista = useRef<HTMLDivElement>(null)
  const naLiscie = !maBoisko || widok === "lista"

  const kto = (z: ZawodnikWSkladzie) => (z.ja ? "Ty, " + z.nazwa : z.nazwa)

  function pokazNaLiscie(cel: string) {
    setWidok("lista")
    setPodswietl(cel)
    // Po animacji przejścia przewijamy listę do wskazanej osoby.
    window.setTimeout(() => lista.current?.querySelector(`[data-cel="${cel}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 420)
  }

  const koszulki: Koszulka[] = []
  if (maBoisko) {
    for (let k = 0; k < 12; k++) {
      const z = mecz.sklad[k]
      const g = CG.seat[k]
      koszulki.push({
        klucz: "s" + k, x: g.x, y: g.y, z: g.z, n: String(k + 1),
        cls: !z ? "free" : z.ja ? "me" : "pl", ja: !!z?.ja,
        tip: z ? `${k + 1}. ${kto(z)}` : `Miejsce ${k + 1}: wolne`,
        aria: `Miejsce ${k + 1}: ${z ? kto(z) : "wolne"}. Pokaż na liście zawodników`, cel: "s" + k,
      })
    }
    mecz.rezerwa.slice(0, CG.bench.length).forEach((z, j) => {
      const g = CG.bench[j]
      koszulki.push({ klucz: "r" + j, x: g.x, y: g.y, z: g.z, n: "R" + (j + 1), cls: "res", ja: z.ja, tip: `R${j + 1}. ${kto(z)}`, aria: `Rezerwa ${j + 1}: ${kto(z)}. Pokaż na liście zawodników`, cel: "r" + j })
    })
  }
  const mojeMiejsce = mecz.sklad.findIndex((z) => z.ja)
  const mojaRezerwa = mecz.rezerwa.findIndex((z) => z.ja)
  const ariaBoiska =
    `Boisko: zajęte ${mecz.sklad.length} z ${mecz.pojemnosc} miejsc` +
    (mojeMiejsce >= 0 ? `, Twoje miejsce: ${mojeMiejsce + 1}` : "") +
    `. Rezerwa: ${mecz.rezerwa.length ? mecz.rezerwa.length + " " + odmiana(mecz.rezerwa.length, "osoba", "osoby", "osób") : "brak"}` +
    (mojaRezerwa >= 0 ? `, Twoja pozycja: R${mojaRezerwa + 1}` : "") + "."

  const tytulListy = "Lista zawodników"
  const tabBoisko = !naLiscie ? 0 : -1

  return (
    <figure className={`rw8 ${naLiscie ? "t" : "c"} ${maBoisko ? "" : "ot"}`} aria-label="Skład najbliższego meczu" style={{ flex: "1 1 480px", minWidth: 0, margin: 0, position: "relative", justifyContent: "center", padding: "32px 40px 28px 8px" }}>
      <div aria-hidden="true" style={{ position: "absolute", inset: "4% 2% 18% 0", background: "radial-gradient(closest-side,var(--glow),transparent)", pointerEvents: "none" }} />
      <div
        className="rvp"
        onTouchStart={(e) => { dotyk.current = e.touches[0]?.clientX ?? null }}
        onTouchEnd={(e) => {
          const start = dotyk.current
          const koniec = e.changedTouches[0]?.clientX
          dotyk.current = null
          if (!maBoisko || start == null || koniec == null || Math.abs(koniec - start) < 40) return
          setWidok(koniec < start ? "lista" : "boisko")
        }}
      >
        <div className="rtr">
          {maBoisko ? (
            <div className="rpn rpc" aria-hidden={naLiscie}>
              <div className="court" role="group" aria-label={ariaBoiska}>
                <svg viewBox="0 0 372 232" aria-hidden="true">
                  <defs>
                    <linearGradient id="hcg" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" style={{ stopColor: "var(--cc)" }} />
                      <stop offset="1" style={{ stopColor: "var(--cc2)" }} />
                    </linearGradient>
                  </defs>
                  <path d={CG.top} style={{ fill: "var(--cz)" }} />
                  <path d={CG.front} style={{ fill: "var(--czf)" }} />
                  <path d={CG.right} style={{ fill: "var(--czr)" }} />
                  <path d={CG.court} style={{ fill: "url(#hcg)" }} />
                  <path d={CG.att} style={{ fill: "none", stroke: "#FFFFFF", strokeOpacity: 0.45, strokeWidth: 1 }} />
                  <path d={CG.lines} style={{ fill: "none", stroke: "#FFFFFF", strokeWidth: 1.4, strokeLinejoin: "round" }} />
                  <path d={CG.bTop} style={{ fill: "var(--cz)" }} />
                  <path d={CG.bFront} style={{ fill: "var(--czf)" }} />
                  <path d={CG.bRight} style={{ fill: "var(--czr)" }} />
                </svg>
                {koszulki.filter((j) => j.klucz.startsWith("s") && CG.seat[Number(j.n) - 1].side === "A").map((j) => <Jr key={j.klucz} j={j} tab={tabBoisko} onPick={pokazNaLiscie} />)}
                <svg className="netl" viewBox="0 0 372 232" aria-hidden="true">
                  <path d={CG.net} style={{ fill: "#FFFFFF", opacity: 0.2 }} />
                  <path d={CG.mesh} style={{ fill: "none", stroke: "var(--cm)", strokeWidth: 0.6 }} />
                  <path d={CG.posts} style={{ fill: "none", stroke: "var(--cn)", strokeWidth: 2.2, strokeLinecap: "round" }} />
                  <path d={CG.ntop} style={{ fill: "none", stroke: "#FFFFFF", strokeWidth: 2 }} />
                </svg>
                {koszulki.filter((j) => (j.klucz.startsWith("s") && CG.seat[Number(j.n) - 1].side === "B") || j.klucz.startsWith("r")).map((j) => <Jr key={j.klucz} j={j} tab={tabBoisko} onPick={pokazNaLiscie} />)}
              </div>
            </div>
          ) : null}
          <div className="rpn rpt" aria-hidden={maBoisko && !naLiscie}>
            <div className="rth">
              <h3 className="h3">{tytulListy}</h3>
              <span className="num" style={{ fontSize: 20 }}>{mecz.sklad.length}<span className="mut3">/{mecz.pojemnosc}</span></span>
              <span className="mut3" style={{ fontSize: 13 }}>{mecz.rezerwa.length ? `Rezerwa: ${mecz.rezerwa.length}` : "Bez rezerwy"}</span>
            </div>
            <ListaSkladu mecz={mecz} etykieta={tytulListy} podswietl={podswietl} listaRef={lista} />
          </div>
        </div>
      </div>
      {maBoisko ? (
        <>
          <div className="rnav">
            <button type="button" className={`rarr pv ${naLiscie ? "go" : ""}`} disabled={!naLiscie} aria-label="Pokaż boisko" onClick={() => setWidok("boisko")}>
              <ChevronLeft className="i i20" aria-hidden="true" />
            </button>
            <div className="rdots" role="tablist" aria-label="Widok składu">
              {([["Boisko", "boisko"], ["Lista zawodników", "lista"]] as const).map(([l, v]) => (
                <button key={v} type="button" role="tab" className="rdb" aria-selected={widok === v} aria-label={l} onClick={() => setWidok(v)}>
                  <span className={`rdot ${widok === v ? "on" : ""}`} />
                </button>
              ))}
            </div>
            <button type="button" className={`rarr nx ${!naLiscie ? "go" : ""}`} disabled={naLiscie} aria-label="Pokaż listę zawodników" onClick={() => setWidok("lista")}>
              <ChevronRight className="i i20" aria-hidden="true" />
            </button>
          </div>
          <div className="leg" aria-hidden="true">
            <span><i className="lg me" />Ty</span>
            <span><i className="lg pl" />Zajęte miejsce</span>
            <span><i className="lg free" />Wolne miejsce</span>
            <span><i className="lg res" />Rezerwa</span>
          </div>
        </>
      ) : null}
    </figure>
  )
}

/**
 * Lista składu: miejsca 1…pojemność (wolne jako „Wolne miejsce”), potem nagłówek i rezerwa R1…Rn.
 * Dwie kolumny wypełniane z góry na dół (jak w prototypie). `platnosci` — przy rozegranym meczu
 * obok nazwiska znaczek „Opłacone” / „Niezapłacone”; `mvp` — id lidera głosowania (podpis „MVP meczu”). Używana w karcie pulpitu i w szczegółach meczu.
 */
export function ListaSkladu({ mecz, etykieta, podswietl = "", listaRef, platnosci = false, mvp = null }: { mecz: MeczPulpitu; etykieta: string; podswietl?: string; listaRef?: RefObject<HTMLDivElement | null>; platnosci?: boolean; mvp?: string | null }) {
  const wiersze: { klucz: string; cel: string; n: string; z: ZawodnikWSkladzie | null; cls: string; jc: string; naglowek?: string; rez?: boolean }[] = []
  for (let k = 0; k < mecz.pojemnosc; k++) {
    const z = mecz.sklad[k] ?? null
    wiersze.push({ klucz: "s" + k, cel: "s" + k, n: String(k + 1), z, cls: !z ? "emp" : z.ja ? "me" : "", jc: !z ? "free" : z.ja ? "me" : "pl" })
  }
  if (mecz.rezerwa.length) wiersze.push({ klucz: "hd", cel: "", n: "", z: null, cls: "hd", jc: "", naglowek: `${mecz.rezerwa.length} ${odmiana(mecz.rezerwa.length, "osoba", "osoby", "osób")}` })
  mecz.rezerwa.forEach((z, j) => wiersze.push({ klucz: "r" + j, cel: "r" + j, n: "R" + (j + 1), z, cls: "res", jc: "res", rez: true }))

  return (
    <div className="rlist" role="list" aria-label={etykieta} ref={listaRef} style={{ gridTemplateRows: `repeat(${Math.max(8, Math.ceil(wiersze.length / 2))},44px)` }}>
      {wiersze.map((w, i) =>
        w.naglowek ? (
          <div key={w.klucz} role="presentation" aria-hidden="true" className="trw hd" style={{ ["--i" as string]: i }}>
            <span className="rsh">Rezerwa</span><span className="rshn">{w.naglowek}</span>
          </div>
        ) : (
          <div key={w.klucz} role="listitem" data-cel={w.cel} className={`trw ${w.cls} ${podswietl === w.cel ? "hl" : ""}`} style={{ ["--i" as string]: i }}>
            <span className={`tno ${w.jc}`} aria-hidden="true">{w.n}</span>
            <span className="sr">{w.rez ? `Rezerwa ${w.n.slice(1)}:` : `Miejsce ${w.n}:`}</span>
            {!w.z ? (
              <span className="trn">Wolne miejsce</span>
            ) : (
              <>
                <span className="av sm"><span className="avi">{inicjaly(w.z.nazwa)}</span></span>
                <span className="trn"><b>{w.z.nazwa}</b>{w.z.ja ? <small>{mvp === w.z.id && !w.rez ? "Ty · MVP meczu" : "Ty"}</small> : mvp === w.z.id && !w.rez ? <small>MVP meczu</small> : null}</span>
                {platnosci && !w.rez ? (
                  w.z.zaplacone
                    ? <CircleCheck className="i ok" role="img" aria-label="Opłacone" />
                    : <CircleX className="i bad" role="img" aria-label="Niezapłacone" />
                ) : null}
              </>
            )}
          </div>
        ),
      )}
    </div>
  )
}

function Jr({ j, tab, onPick }: { j: Koszulka; tab: number; onPick: (cel: string) => void }) {
  return (
    <button type="button" className={`jr ${j.cls}`} style={{ left: `${j.x}%`, top: `${j.y}%`, zIndex: j.z }} tabIndex={tab} aria-label={j.aria} onClick={() => onPick(j.cel)}>
      <span className="jsh" />
      {j.ja ? <span className="tytag">Ty</span> : null}
      <span className="jtip">{j.tip}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path className="jb" d={KOSZULKA} /></svg>
      <span className="jno" aria-hidden="true">{j.n}</span>
    </button>
  )
}
