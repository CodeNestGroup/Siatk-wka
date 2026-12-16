"use client"

/**
 * Rozdział „Rezerwa i składki” (/o-aplikacji, #mecz) — widok meczu organizatora w laptopie, sterowany przewijaniem
 *
 * Co to jest: przypięta scena na ciemnym tle. Najpierw pełny skład i rezerwa, potem ktoś się wypisuje
 *   i pierwsza osoba z rezerwy wskakuje na jego miejsce (z powiadomieniem jak w appce), na koniec
 *   kursor przechodzi do „Rozliczenie” i odhacza wpłaty, a pasek „Zebrano” rośnie.
 * Eksportuje: RozdzialMecz().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Działa w obie strony; wspólne klocki i zasady w components/vm/oferta/scena-admina.tsx.
 * - Treść powiadomienia o awansie jak w lib/mecze.ts („Jesteś w składzie — mecz …”). Dwie osoby mają
 *   składkę z depozytu — tak działa player_credit_ledger / paid_from_credit w appce.
 * - Przystanek piłki [data-pilka="mecz"] siedzi przy laptopie.
 */
import { useEffect, useRef, useState } from "react"
import { Check, Search } from "lucide-react"
import { AppPasek, Inicjaly, Kursor, Laptop, MIESIACE, PIATKI_STARTOWE, REZERWA, SKLAD, WierszMeczu, dlugo, dm, piatki, ruchKursora, usePostep, ustawZoom, type Klatka, type Zoom } from "./scena-admina"

const PODPISY = [
  { h: "Cały mecz na jednym ekranie.", p: "Skład, rezerwa i wolne miejsca. Bez przewijania czatu." },
  { h: "Ktoś się wypisał? Rezerwa wskakuje sama.", p: "Pierwsza osoba z rezerwy wchodzi do składu i dostaje powiadomienie." },
  { h: "Wiesz, kto zapłacił.", p: "Gotówka albo depozyt. Jedno kliknięcie przy nazwisku." },
]
const KLATKI: Klatka[] = [
  [0, [1060, 680]], [0.55, [1060, 680]], [0.59, "tab-rozl"], [0.62, "tab-rozl"],
  [0.65, "pl-0"], [0.67, "pl-0"], [0.71, "pl-1"], [0.73, "pl-1"], [0.77, "pl-2"], [0.79, "pl-2"],
  [0.83, "pl-3"], [0.87, "pl-3"], [0.93, [1060, 680]], [1, [1060, 680]],
]
// Najazdy: na skład przy zamianie z rezerwy, potem na rozliczenie przy odhaczaniu wpłat.
const ZOOM: Zoom[] = [
  [0, 1, 560, 350], [0.3, 1, 560, 350], [0.35, 1.32, 760, 360], [0.52, 1.32, 760, 360], [0.56, 1, 560, 350],
  [0.6, 1, 560, 350], [0.64, 1.18, 880, 400], [0.9, 1.18, 880, 400], [0.95, 1, 560, 350], [1, 1, 560, 350],
]
const KLIKI = [0.6, 0.66, 0.72, 0.78, 0.845]
const Z_DEPOZYTU = new Set([6, 9])
const WYPISANY = 4

function stan(t: number) {
  return {
    podpis: t < 0.3 ? 0 : t < 0.555 ? 1 : 2,
    wypis: t >= 0.34,
    awans: t >= 0.41,
    push: t >= 0.44 && t < 0.58,
    rozl: t >= 0.605,
    wplaty: KLIKI.slice(1).filter((k) => t >= k).length,
    wcisk: KLIKI.findIndex((k) => t >= k && t < k + 0.012),
  }
}
type Stan = ReturnType<typeof stan>

export function RozdzialMecz() {
  const sekcja = useRef<HTMLElement>(null)
  const app = useRef<HTMLDivElement>(null)
  const kursor = useRef<HTMLDivElement>(null)
  const [s, ustawS] = useState<Stan>(() => stan(0))
  const klucz = useRef("")
  const [daty, ustawDaty] = useState(PIATKI_STARTOWE)

  useEffect(() => {
    ustawDaty(piatki(new Date()))
  }, [])

  usePostep(sekcja, (t) => {
    const n = stan(t)
    const k = JSON.stringify(n)
    if (k !== klucz.current) {
      klucz.current = k
      ustawS(n)
    }
    if (kursor.current && app.current) {
      const widac = t < 0.53 ? 0 : t < 0.9 ? Math.min(1, (t - 0.53) / 0.03) : Math.max(0, 1 - (t - 0.9) / 0.03)
      ruchKursora(kursor.current, app.current, KLATKI, KLIKI, t, widac)
      ustawZoom(app.current, ZOOM, t)
    }
  })

  const [d0, ...nowe] = daty
  const sklad = SKLAD.map((n, i) => (i === WYPISANY && s.awans ? REZERWA[0] : n))
  const rezerwa = s.awans ? REZERWA.slice(1) : REZERWA
  const wSkladzie = s.wypis && !s.awans ? 11 : 12
  const zaplacil = (i: number) => Z_DEPOZYTU.has(i) || i < s.wplaty
  const zebrano = sklad.filter((_, i) => zaplacil(i)).length * 25

  return (
    <section className="of-roz of-ciemna" id="mecz" ref={sekcja} aria-labelledby="mecz-tytul">
      <div className="of-roz-scena">
        <div className="of-roz-teksty">
          <h2 id="mecz-tytul" className="of-sr">Widok meczu w panelu organizatora</h2>
          {PODPISY.map((p, i) => (
            <div key={p.h} className={i === s.podpis ? "jest" : undefined} aria-hidden={i !== s.podpis}>
              <p className="of-h2">{p.h}</p>
              <p className="of-pod">{p.p}</p>
            </div>
          ))}
          <ol className="of-roz-postep" aria-hidden="true">
            {PODPISY.map((p, i) => <li key={p.h} data-stan={i < s.podpis ? "byl" : i === s.podpis ? "jest" : undefined} />)}
          </ol>
        </div>

        <div className="of-roz-lap" aria-hidden="true">
          <div className="of-pilka-stacja of-pilka-mala of-pilka-roz" data-pilka="mecz" data-pilka-obrot="10,300" />
          <Laptop
            nad={
              <div className={`of-pow${s.push ? " jest" : ""}`}>
                <span className="of-pow-ikona" />
                <span className="of-pow-gora"><b>ESCO VolleyManager</b><span>teraz</span></span>
                <b className="of-pow-tyt">Jesteś w składzie — mecz {dm(d0)}</b>
                <span className="of-pow-tresc">Zwolniło się miejsce i z rezerwy wchodzisz do składu.</span>
              </div>
            }
          >
            <div className="of-app" ref={app}>
              <AppPasek />
              <div className="of-app-tresc">
                <div className="of-app-tytul"><h3>Mecze</h3><span className="of-app-btn">Nowy mecz<i>+</i></span></div>
                <div className="of-app-kol">
                  <div className="of-app-karta of-app-lista">
                    <div className="of-app-zakl"><b>Nadchodzące 5</b><span>Archiwum</span></div>
                    <div className="of-app-szukaj"><Search />Szukaj meczu</div>
                    <p className="of-app-mies">{MIESIACE[d0.getMonth()]} {d0.getFullYear()}</p>
                    <WierszMeczu d={d0} opis={s.wypis && !s.awans ? "1 wolne miejsce" : `Rezerwa · ${rezerwa.length}`} ile={`${wSkladzie}/12`} wyb />
                    {nowe.map((d, i) => (
                      <div key={d.toISOString()}>
                        {d.getMonth() !== (i === 0 ? d0 : nowe[i - 1]).getMonth() ? <p className="of-app-mies">{MIESIACE[d.getMonth()]} {d.getFullYear()}</p> : null}
                        <WierszMeczu d={d} opis="4 wolne miejsca" ile="8/12" />
                      </div>
                    ))}
                  </div>
                  <div className="of-app-karta of-app-szczegol">
                    <p className="of-app-data">{dlugo(d0).replace("pt,", "Piątek,")}</p>
                    <h4>Trening siatkówki</h4>
                    <p className="of-app-meta">19:00–21:00 · Hala Sportowa ESCO Jaworze · 25 zł/os.</p>
                    <div className="of-app-taby">
                      <span className={s.rozl ? undefined : "jest"}>Skład i rezerwa</span>
                      <span>Drużyny</span>
                      <span className={s.rozl ? "jest" : undefined} data-c="tab-rozl" data-wcisk={s.wcisk === 0}>Rozliczenie</span>
                    </div>
                    <div className="of-app-panele">
                      <div className={`of-app-panel${s.rozl ? "" : " jest"}`}>
                        <p className="of-app-sklh">Skład główny <b>{wSkladzie}/12</b></p>
                        <div className="of-app-paski">{Array.from({ length: 12 }, (_, i) => <i key={i} className={i >= wSkladzie ? "pusty" : undefined} />)}</div>
                        <div className="of-app-osoby">
                          {SKLAD.map((n, i) => (
                            <div className="of-app-os" key={n}>
                              <em>{i + 1}</em>
                              {i === WYPISANY ? (
                                <span className="of-app-zamiana" data-wypis={s.wypis} data-awans={s.awans}>
                                  <span className="stary"><Inicjaly nazwa={n} /><span>{n}</span><small>Wypisał się</small></span>
                                  <span className="nowy"><Inicjaly nazwa={REZERWA[0]} /><span>{REZERWA[0]}</span><small>Z rezerwy</small></span>
                                </span>
                              ) : (
                                <><Inicjaly nazwa={n} /><span>{n}</span></>
                              )}
                            </div>
                          ))}
                        </div>
                        <p className="of-app-sklh of-app-rezh">Rezerwa <b>{rezerwa.length}</b></p>
                        <div className="of-app-osoby of-app-rezl">
                          {REZERWA.map((n, i) => (
                            <div className={`of-app-os of-app-rez${s.awans && i === 0 ? " zniknal" : ""}`} key={n} style={{ ["--przes" as string]: s.awans && i === 1 ? "-1" : "0" }}>
                              <em>R{s.awans && i === 1 ? 1 : i + 1}</em><Inicjaly nazwa={n} /><span>{n}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className={`of-app-panel${s.rozl ? " jest" : ""}`}>
                        <p className="of-app-sklh">Zebrano <b>{zebrano} zł</b> z 300 zł</p>
                        <div className="of-app-zebrano"><i style={{ transform: `scaleX(${zebrano / 300})` }} /></div>
                        <div className="of-app-osoby">
                          {sklad.map((n, i) => (
                            <div className="of-app-os of-app-wplata" key={n}>
                              <Inicjaly nazwa={n} /><span>{n}</span>
                              {Z_DEPOZYTU.has(i) ? (
                                <small className="dep">Z depozytu</small>
                              ) : (
                                <small className={zaplacil(i) ? "ok" : "do"} data-c={i < 4 ? `pl-${i}` : undefined} data-wcisk={s.wcisk === i + 1}>
                                  {zaplacil(i) ? <><Check />Zapłacone</> : "Do zapłaty"}
                                </small>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <Kursor ref={kursor} />
            </div>
          </Laptop>
        </div>
      </div>
    </section>
  )
}
