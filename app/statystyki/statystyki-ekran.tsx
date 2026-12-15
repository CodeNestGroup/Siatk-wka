"use client"

/**
 * Statystyki — ekran (nowy wygląd)
 *
 * Co to jest: zakładka „Statystyki” z prototypu (Main.dc.html, widok „stat”) z trzema widokami:
 * Ranking (podium 3D z koszulkami + tabela frekwencji), Moje statystyki (karta, obecność
 * w miesiącach, sezon mecz po meczu z serią i rekordem) i Sezony (bieżący + archiwum).
 * Eksportuje: StatystykiEkran({ dane }).
 * Używany przez: app/statystyki/page.tsx.
 * Uwagi:
 * - Karty na podium, w tabeli i w moich statystykach dotyczą wybranego sezonu.
 * - Wszystkie sezony przychodzą z serwera naraz (lib/statystyki.ts); wybór sezonu tylko filtruje.
 * - Podium liczone jak w prototypie (rzut izometryczny, bryły 2–1–3); brakujące miejsca
 *   (mniej niż 3 osoby z meczami) po prostu się nie rysują.
 * - „Obecność w miesiącach” tylko dla bieżącego sezonu (jak w prototypie).
 */
import { useRef, useState } from "react"
import { Check, ChevronDown, IdCard } from "lucide-react"
import type { SezonStat, Statystyki, WierszRankingu } from "@/lib/statystyki"
import { KartaZawodnika, przygotujKarte } from "@/components/vm/karta-zawodnika"
import { Awatar } from "@/components/vm/ui"
import { MON, MONG, WDS, fmtD } from "@/components/vm/mecz-format"

type Zakladka = "rank" | "me" | "sez"
const ZAKLADKI: { id: Zakladka; l: string }[] = [{ id: "rank", l: "Ranking" }, { id: "me", l: "Moje statystyki" }, { id: "sez", l: "Sezony" }]
const odm = (n: number, a: string, b: string, c: string) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c)
const meczow = (n: number) => n + " " + odm(n, "mecz", "mecze", "meczów")
const zMeczow = (n: number) => n + " " + odm(n, "meczu", "meczów", "meczów") // „4 z 23 meczów”
const inicjaly = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join("").toUpperCase()
const proc = (a: number, z: number) => (z ? Math.round((a / z) * 100) + "%" : "—")
const zl = (n: number) => Math.round(n).toLocaleString("pl-PL").replace(/ /g, " ") + " zł"
const dataDluga = (iso: string) => { const d = new Date(iso + "T12:00:00"); return `${d.getDate()} ${MONG[d.getMonth()]} ${d.getFullYear()}` }

// ───────── Podium 3D (geometria z prototypu) ─────────
const PS = 26, POX = 260, POY = 20
const r1 = (n: number) => Math.round(n * 10) / 10
const pp = (x: number, y: number, z: number) => [POX + (x - y) * 0.866 * PS, POY + (x + y) * 0.5 * PS - z * PS]
const ppoly = (a: number[][]) => "M" + a.map((q) => { const p = pp(q[0], q[1], q[2]); return r1(p[0]) + " " + r1(p[1]) }).join("L") + "Z"
const PODB = [{ cx: 2.4, cy: 9.6, h: 3 }, { cx: 6, cy: 6, h: 4 }, { cx: 9.6, cy: 2.4, h: 2.2 }] // kolejność brył: 2, 1, 3
const KOSZULKA = "M7.5 2.5L3 4.6L1 9L4.6 10.6L5.6 9.4V21.5H18.4V9.4L19.4 10.6L23 9L21 4.6L16.5 2.5C15.7 4.6 14.1 5.5 12 5.5C9.9 5.5 8.3 4.6 7.5 2.5Z"

function Bryla({ k, w, ja }: { k: number; w: WierszRankingu; ja: boolean }) {
  const b = PODB[k], x0 = b.cx - 1.6, x1 = b.cx + 1.6, y0 = b.cy - 1.6, y1 = b.cy + 1.6, h = b.h
  const miejsce = k === 1 ? 1 : k === 0 ? 2 : 3
  const tc = pp(b.cx, b.cy, h), fc = pp(b.cx, y1, h / 2)
  const zloto = miejsce === 1
  return (
    <g>
      <path d={ppoly([[x0, y1, 0], [x1, y1, 0], [x1, y1, h], [x0, y1, h]])} className={zloto ? "g1l" : "pl"} />
      <path d={ppoly([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]])} className={zloto ? "g1r" : "pr"} />
      <path d={ppoly([[x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]])} className={zloto ? "g1t" : "pt"} />
      <path d={ppoly([[x0 + 0.3, y0 + 0.3, h], [x1 - 0.3, y0 + 0.3, h], [x1 - 0.3, y1 - 0.3, h], [x0 + 0.3, y1 - 0.3, h]])} className="pln" />
      <text transform={`matrix(0.866 0.5 0 1 ${r1(fc[0])} ${r1(fc[1])})`} x="0" y="15" className={`pdg ${zloto ? "pdg1" : ""}`}>{miejsce}</text>
      <g className={`bj ${ja ? "me" : "pl"}`} transform={`translate(${r1(tc[0] - 31.2)} ${r1(tc[1] + 6 - 55.9)}) scale(2.6)`}><path className="jb" d={KOSZULKA} /></g>
      <text x={r1(tc[0])} y={r1(tc[1] - 4)} style={{ fill: "#0E1433", font: "700 19px Inter,system-ui,sans-serif", textAnchor: "middle" }}>{inicjaly(w.nazwa)}</text>
    </g>
  )
}

export function StatystykiEkran({ dane }: { dane: Statystyki }) {
  const { sezony, ja } = dane
  const [zakladka, setZakladka] = useState<Zakladka>("rank")
  const [idSezonu, setIdSezonu] = useState(sezony.find((x) => x.biezacy)?.id ?? sezony[0]?.id ?? "")
  const [karta, setKarta] = useState<ReturnType<typeof przygotujKarte> | null>(null)
  const [wyborOtwarty, setWyborOtwarty] = useState(false)
  const przycisk = useRef<HTMLButtonElement>(null)
  const s = sezony.find((x) => x.id === idSezonu) ?? sezony[0]

  function zamknijWybor(wroc: boolean) {
    setWyborOtwarty(false)
    if (wroc) window.setTimeout(() => przycisk.current?.focus(), 0)
  }

  if (!s) {
    return (
      <>
        <div className="sthd"><h2 className="h2">Statystyki</h2></div>
        <div className="card" style={{ padding: "32px 28px" }}><p style={{ margin: 0 }}>Nie ma jeszcze żadnego sezonu.</p></div>
      </>
    )
  }

  function otworz(w: WierszRankingu) {
    setKarta(przygotujKarte(w, s.rozegrane, s.nazwa, s.biezacy))
  }

  const ranking = s.ranking
  const miejsce = ranking.findIndex((w) => w.id === ja)
  const moj = miejsce >= 0 ? ranking[miejsce] : null
  const mojeGrane = s.mecze.filter((m) => m.stan === "in" || m.stan === "out")
  let seria = 0, rekord = 0
  for (const m of mojeGrane) { seria = m.stan === "in" ? seria + 1 : 0; rekord = Math.max(rekord, seria) }
  const obecnosci = mojeGrane.filter((m) => m.stan === "in").length
  const najblizszy = s.mecze.find((m) => m.stan === "fut")?.data
  const OPIS = { in: "obecność", out: "nieobecność", cx: "mecz odwołany", fut: "zaplanowany" } as const
  const miesiace: { m: string; komorki: { cls: string; i: number; t: string }[] }[] = []
  s.mecze.forEach((x, k) => {
    const d = new Date(x.data + "T12:00:00"), mk = MON[d.getMonth()]
    let g = miesiace[miesiace.length - 1]
    if (!g || g.m !== mk) { g = { m: mk, komorki: [] }; miesiace.push(g) }
    const nx = x.data === najblizszy
    g.komorki.push({ cls: x.stan + (nx ? " nx" : ""), i: k, t: `${WDS[d.getDay()]} ${fmtD(x.data)}: ${OPIS[x.stan]}${nx ? ", najbliższy" : ""}` })
  })
  // Obecność w miesiącach — z rozegranych meczów bieżącego sezonu.
  const slupki: { m: string; a: number; z: number }[] = []
  for (const x of mojeGrane) {
    const mk = MON[new Date(x.data + "T12:00:00").getMonth()]
    let b = slupki[slupki.length - 1]
    if (!b || b.m !== mk) { b = { m: mk, a: 0, z: 0 }; slupki.push(b) }
    b.z += 1
    if (x.stan === "in") b.a += 1
  }
  const maxZ = Math.max(1, ...slupki.map((b) => b.z))

  const mojeStaty = moj ? [
    { l: "Mecze", v: String(moj.mecze) },
    { l: "Frekwencja", v: proc(moj.mecze, s.rozegrane) },
    { l: "MVP", v: String(moj.mvp) },
    { l: "Opłacone", v: `${moj.oplacone}/${moj.mecze}` },
  ] : []

  return (
    <>
      <div className="sthd">
        <h2 className="h2">Statystyki</h2>
        <div className="tbar sttb">
          <div role="tablist" aria-label="Widok statystyk" className="ttabs">
            {ZAKLADKI.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={zakladka === t.id} className={`ttab ${zakladka === t.id ? "on" : ""}`} onClick={() => setZakladka(t.id)}>{t.l}</button>
            ))}
          </div>
          {zakladka !== "sez" ? (
            <div className="fhr" style={{ marginLeft: "auto" }}>
              <span className="mut3" style={{ fontSize: 14 }}>{meczow(s.rozegrane) + (s.biezacy ? ", sezon trwa" : "")}</span>
              <div className="fpw" onKeyDown={(e) => { if (e.key === "Escape" && wyborOtwarty) { e.preventDefault(); e.stopPropagation(); zamknijWybor(true) } }}>
                <button ref={przycisk} type="button" className="fsel" aria-haspopup="true" aria-expanded={wyborOtwarty} onClick={() => setWyborOtwarty((v) => !v)}>
                  Sezon<span className="rsv">· {s.nazwa}</span><ChevronDown className="i" aria-hidden="true" />
                </button>
                {wyborOtwarty ? (
                  <>
                    <button type="button" className="rngc" tabIndex={-1} aria-label="Zamknij wybór sezonu" onClick={() => zamknijWybor(false)} />
                    <div className="rpop fpop" role="group" aria-label="Sezon">
                      <p className="rpoh">Sezon</p>
                      {sezony.map((x) => (
                        <button key={x.id} type="button" className={`rpi ${x.id === s.id ? "on" : ""}`} aria-pressed={x.id === s.id} autoFocus={x.id === s.id} onClick={() => { setIdSezonu(x.id); zamknijWybor(true) }}>
                          <span className="rpl">{x.nazwa}</span>
                          <span className="rpd">{(x.biezacy ? "bieżący, " : "") + meczow(x.rozegrane)}</span>
                          {x.id === s.id ? <Check className="i i18" aria-hidden="true" /> : null}
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {zakladka === "rank" ? (
        <>
          <PodiumPelne s={s} ja={ja} otworz={otworz} />
          <div className="card" style={{ marginTop: 20, overflowX: "auto" }}>
            <div role="table" aria-label="Ranking frekwencji" style={{ minWidth: 780 }}>
              <div role="row" className="lbl" style={{ display: "grid", gridTemplateColumns: "64px minmax(0,2fr) 80px minmax(0,1.4fr) 60px", gap: 16, padding: "12px 20px", borderBottom: "1px solid var(--ln)" }}>
                <span role="columnheader">Miejsce</span><span role="columnheader">Zawodnik</span><span role="columnheader">Mecze</span><span role="columnheader">Udział</span><span role="columnheader" style={{ textAlign: "right" }}>MVP</span>
              </div>
              {ranking.map((w, k) => {
                const p = proc(w.mecze, s.rozegrane)
                return (
                  <div key={w.id} role="row" className="rw" style={{ display: "grid", gridTemplateColumns: "64px minmax(0,2fr) 80px minmax(0,1.4fr) 60px", gap: 16, alignItems: "center", padding: "8px 20px", borderTop: k === 0 ? "0" : "1px solid var(--ln)", background: w.id === ja ? "var(--sk)" : "transparent" }}>
                    <span role="cell" className={`num ${k === 0 && w.mecze > 0 ? "gold1" : ""}`} style={{ fontSize: 22 }}>{k + 1}</span>
                    <span role="cell" style={{ minWidth: 0 }}>
                      <button type="button" className="kz-gracz" onClick={() => otworz(w)} aria-label={`Karta zawodnika — ${w.nazwa}`}>
                        <Awatar nazwa={w.nazwa} rozmiar="sm" />
                        <span className="ell">{w.nazwa + (w.id === ja ? " (Ty)" : "")}</span>
                        <span className="tg2">{w.pozycja != null && s.biezacy ? "#" + w.pozycja : ""}</span>
                      </button>
                    </span>
                    <span role="cell" className="tn">{w.mecze}</span>
                    <span role="cell" style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span className="bar" style={{ flex: 1 }}><span style={{ width: p === "—" ? "0%" : p }} /></span>
                      <span className="tn" style={{ width: 44, textAlign: "right", fontSize: 14 }}>{p}</span>
                    </span>
                    <span role="cell" className="tn" style={{ textAlign: "right" }}>{w.mvp}</span>
                  </div>
                )
              })}
              {!ranking.length ? <p className="fempty">Nikt jeszcze nie zagrał w tym sezonie.</p> : null}
            </div>
          </div>
        </>
      ) : null}

      {zakladka === "me" ? (
        moj ? (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "stretch" }}>
              <section className="card" aria-label="Moja karta zawodnika" style={{ flex: "2 1 520px", minWidth: 0, padding: 28, display: "flex", flexDirection: "column", gap: 26 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <Awatar nazwa={moj.nazwa} rozmiar="lg" />
                  <div>
                    <div style={{ font: "500 24px/1.2 'Instrument Sans',system-ui,sans-serif" }}>{moj.nazwa}</div>
                    <div className="mut3" style={{ fontSize: 14 }}>
                      {(s.biezacy ? (moj.pozycja != null ? `Stały skład #${moj.pozycja}, ` : "") : `Sezon ${s.nazwa}, `) + `miejsce ${miejsce + 1} w rankingu frekwencji`}
                    </div>
                  </div>
                </div>
                <div><button type="button" className="b1 bez" onClick={() => otworz(moj)}>
                  <IdCard className="i i20" aria-hidden="true" />Moja karta
                </button></div>
                <dl className="stmy">
                  {mojeStaty.map((t) => (
                    <div key={t.l}><dt className="mut" style={{ fontSize: 14 }}>{t.l}</dt><dd className="num" style={{ margin: "6px 0 0", fontSize: 56, lineHeight: 1, fontWeight: 300 }}>{t.v}</dd></div>
                  ))}
                </dl>
              </section>
              {s.biezacy ? (
                <section className="card" aria-labelledby="mies" style={{ flex: "1 1 320px", minWidth: 0, padding: 28 }}>
                  <h3 id="mies" className="h3">Obecność w miesiącach</h3>
                  {slupki.length ? (
                    <div role="img" aria-label={"Obecność w miesiącach: " + slupki.map((b) => `${b.m} ${b.a} z ${b.z}`).join(", ")} style={{ display: "flex", alignItems: "flex-end", gap: 16, height: 190, marginTop: 20 }}>
                      {slupki.map((b) => (
                        <div key={b.m} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 8, height: "100%" }}>
                          <span className="tn" style={{ fontSize: 13 }}>{b.a}/{b.z}</span>
                          <span style={{ width: "100%", maxWidth: 44, height: Math.round((b.a / maxZ) * 130), borderRadius: "6px 6px 2px 2px", background: "var(--ink)" }} />
                          <span className="mut3" style={{ fontSize: 12 }}>{b.m}</span>
                        </div>
                      ))}
                    </div>
                  ) : <p className="mut3" style={{ margin: "12px 0 0" }}>Brak rozegranych meczów.</p>}
                </section>
              ) : null}
            </div>
            <section className="card szc" aria-labelledby="szt">
              <div className="szh">
                <div>
                  <h3 id="szt" className="h3">Sezon {s.nazwa} mecz po meczu</h3>
                  <p className="mut3" style={{ margin: "4px 0 0", fontSize: 14 }}>
                    {mojeGrane.length
                      ? `Obecność na ${obecnosci} z ${mojeGrane.length} ${odm(mojeGrane.length, "rozegranego meczu", "rozegranych meczów", "rozegranych meczów")}` + (najblizszy ? `, najbliższy: ${WDS[new Date(najblizszy + "T12:00:00").getDay()]} ${fmtD(najblizszy)}` : "")
                      : "Brak rozegranych meczów w tym sezonie"}
                  </p>
                </div>
                <dl className="szrk">
                  <div><dt>Seria obecności</dt><dd className="num">{seria}</dd></div>
                  <div><dt>Rekord sezonu</dt><dd className="num">{rekord}</dd></div>
                </dl>
              </div>
              {s.mecze.length ? (
                <>
                  <div key={s.id} className="szg sb" role="img" aria-label={`Sezon ${s.nazwa}: obecność na ${obecnosci} z ${mojeGrane.length} meczów, seria ${seria}, rekord sezonu ${rekord}`}>
                    {miesiace.map((g, gi) => (
                      <div key={gi} className="szm">
                        <span className="szl">{g.m}</span>
                        <div className="szr">{g.komorki.map((c) => <span key={c.i} className={`szx ${c.cls}`} style={{ ["--i" as string]: c.i }} title={c.t} />)}</div>
                      </div>
                    ))}
                  </div>
                  <div className="leg" aria-hidden="true">
                    <span><i className="szx in" />Obecność</span><span><i className="szx out" />Nieobecność</span><span><i className="szx cx" />Odwołany</span><span><i className="szx fut" />Zaplanowany</span>
                  </div>
                </>
              ) : <p className="mut3" style={{ margin: 0 }}>Dla tego sezonu nie ma zapisanych pojedynczych meczów.</p>}
            </section>
          </>
        ) : (
          <div className="card" style={{ padding: "32px 28px" }}>
            <p style={{ margin: 0 }}>Brak udziału w sezonie {s.nazwa}.</p>
            <p className="mut3" style={{ margin: "6px 0 0", fontSize: 14 }}>Statystyki obejmują sezony, w których zawodnik grał w zespole.</p>
          </div>
        )
      ) : null}

      {zakladka === "sez" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {sezony.map((z) => {
            const lider = z.ranking.find((w) => w.mecze > 0)
            const mvp = [...z.ranking].sort((a, b) => b.mvp - a.mvp || b.mecze - a.mecze)[0]
            return (
              <div key={z.id} className="card stsz">
                <div>
                  <div style={{ font: "500 18px/1.3 'Instrument Sans',system-ui,sans-serif", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    Sezon {z.nazwa}{z.biezacy ? <span className="chip">Bieżący</span> : null}
                  </div>
                  <div className="mut3" style={{ fontSize: 13 }}>{z.biezacy ? `Trwa od ${dataDluga(z.od)}` : `Zakończony ${dataDluga(z.zamkniety!)}`}</div>
                </div>
                <div><div className="mut3" style={{ fontSize: 12 }}>Mecze</div><div className="num" style={{ fontSize: 30, lineHeight: 1.1 }}>{z.rozegrane}</div></div>
                <div>
                  <div className="mut3" style={{ fontSize: 12 }}>Lider frekwencji</div>
                  <div style={{ fontWeight: 500 }}>{lider ? lider.nazwa : "—"}</div>
                  <div className="mut3" style={{ fontSize: 12 }}>{lider ? `${lider.mecze} z ${zMeczow(z.rozegrane)}` : ""}</div>
                </div>
                <div>
                  <div className="mut3" style={{ fontSize: 12 }}>MVP sezonu</div>
                  <div style={{ fontWeight: 500 }}>{mvp && mvp.mvp > 0 ? mvp.nazwa : "Brak głosów"}</div>
                  <div className="mut3" style={{ fontSize: 12 }}>{mvp && mvp.mvp > 0 ? `${mvp.mvp} ${odm(mvp.mvp, "wyróżnienie", "wyróżnienia", "wyróżnień")}` : ""}</div>
                </div>
                <div><div className="mut3" style={{ fontSize: 12 }}>Składki</div><div className="num" style={{ fontSize: 24, lineHeight: 1.2 }}>{zl(z.skladki)}</div></div>
              </div>
            )
          })}
        </div>
      ) : null}
      {karta && <KartaZawodnika karta={karta} zamknij={() => setKarta(null)} />}
    </>
  )
}

/** Podium z podpisami (imię, mecze i frekwencja, MVP) jak w prototypie. */
function PodiumPelne({ s, ja, otworz }: { s: SezonStat; ja: string; otworz: (w: WierszRankingu) => void }) {
  const top = s.ranking.filter((w) => w.mecze > 0).slice(0, 3)
  if (!top.length) return null
  // Przy dwóch osobach trzecie miejsce zostawało puste i podium wisiało przy lewej krawędzi —
  // wtedy rysujemy tylko dwie bryły i przycinamy viewBox (klasa p2 zwęża i centruje całość).
  const dwa = top.length === 2
  const kolejnosc = dwa ? [top[1], top[0]] : [top[1], top[0], top[2]]
  const nazwa = (w: WierszRankingu) => w.nazwa + (w.id === ja ? " (Ty)" : "")
  return (
    <section className={`card pod ${dwa ? "p2" : ""}`} aria-label={"Podium frekwencji: " + top.map((w, i) => `${i + 1}. ${nazwa(w)}`).join(", ")}>
      <div className="podw">
        <svg className="podsvg" viewBox={dwa ? "0 0 324.5 236" : "0 0 520 236"} aria-hidden="true">
          {kolejnosc.map((w, k) => { if (!w) return null; const sh = pp(PODB[k].cx + 0.5, PODB[k].cy + 0.5, 0); return <ellipse key={"c" + k} cx={r1(sh[0])} cy={r1(sh[1])} rx="62" ry="22" className="psh" /> })}
          {/* Klawiatura i czytnik korzystają z przycisków pod podium. */}
          {kolejnosc.map((w, k) => w && (
            <g key={w.id} className="kz-podium" onClick={() => otworz(w)}>
              <Bryla k={k} w={w} ja={w.id === ja} />
            </g>
          ))}
        </svg>
      </div>
      <div className="podl">
        {kolejnosc.map((w, k) => (
          <div key={k}>
            {w ? (
              <button type="button" onClick={() => otworz(w)} aria-label={`Karta zawodnika — ${nazwa(w)}`}>
                <span className="pdn">{nazwa(w)}</span>
                <span>{`${w.mecze}/${s.rozegrane} · ${proc(w.mecze, s.rozegrane)}`}</span>
                <span>MVP: {w.mvp}</span>
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  )
}
