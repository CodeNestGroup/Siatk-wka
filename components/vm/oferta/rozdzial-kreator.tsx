"use client"

/**
 * Rozdział „Nowy mecz” (/o-aplikacji, #tworzenie) — kreator meczu w laptopie, sterowany przewijaniem
 *
 * Co to jest: przypięta scena. Przewijanie prowadzi kursor przez prawdziwy przebieg kreatora z panelu
 *   admina: Nowy mecz → szablon → co tydzień, 4 terminy → stały skład → hala → Utwórz 4 mecze →
 *   nowe mecze na liście i powiadomienie u zawodnika. Po lewej cztery krótkie podpisy.
 * Eksportuje: RozdzialKreator().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Działa w obie strony (przewinięcie w górę cofa kreator). Stan sceny liczy `stan(t)`; React renderuje
 *   tylko jego zmiany, kursor jedzie co klatkę (components/vm/oferta/scena-admina.tsx).
 * - Kroki i napisy jak w app/admin/mecze/kreator-meczu.tsx; treść powiadomienia jak w lib/admin-mecze.ts
 *   („Dodano N nowe mecze”).
 * - Przystanek piłki [data-pilka="tworzenie"] siedzi przy laptopie (scena 3D: pilka-scena.ts).
 */
import { useEffect, useRef, useState } from "react"
import { ArrowRight, Bell, Check, Minus, Plus, Search, X } from "lucide-react"
import { AppPasek, Inicjaly, Kursor, Laptop, MIESIACE, PIATKI_STARTOWE, SKLAD, WierszMeczu, dlugo, dm, piatki, ruchKursora, usePostep, ustawZoom, type Klatka, type Zoom } from "./scena-admina"

const SZABLONY = [
  { t: "Poniedziałek, mecz 19:00", o: "19:00–21:00, Hala Sportowa ESCO Jaworze, 25 zł, 12 miejsc" },
  { t: "Piątek, mecz 19:00", o: "19:00–21:00, Hala Sportowa ESCO Jaworze, 25 zł, 12 miejsc" },
  { t: "Sobota, mecz 10:00", o: "10:00–12:00, Hala Sportowa ESCO Jaworze, 25 zł, 12 miejsc" },
]
const STALY = ["Tomasz Wrona", "Jakub Malinowski", "Paweł Pawlak", "Michał Mazur", "Łukasz Kowalczyk", "Adam Nowicki", "Anna Zielińska", "Piotr Lis"]
const KROKI = ["Szablon", "Termin", "Składka i skład", "Miejsce", "Podsumowanie"]
const PODPISY = [
  { h: "Nowy mecz w pół minuty.", p: "Wybierasz szablon. Hala, godzina i składka wpisują się same." },
  { h: "Cały miesiąc za jednym razem.", p: "Zaznaczasz „co tydzień” i liczbę terminów. Daty liczą się same." },
  { h: "Stały skład wpisany od razu.", p: "Wolne miejsca zostają dla reszty grupy." },
  { h: "Gotowe. Zawodnicy już wiedzą.", p: "Każdy dostaje powiadomienie o nowych meczach." },
]

const KLATKI: Klatka[] = [
  [0, [1010, 640]], [0.05, "nowy"], [0.08, "nowy"],
  [0.13, "tpl"], [0.17, "tpl"],
  [0.21, "dalej"], [0.25, "dalej"],
  [0.29, "w1"], [0.32, "w1"],
  [0.39, "dalej"], [0.45, "dalej"],
  [0.51, "lista"], [0.57, "dalej"], [0.66, "dalej"],
  [0.72, "terminy"], [0.77, "dalej"], [0.81, "dalej"],
  [0.88, [1060, 680]], [1, [1060, 680]],
]
// Najazdy: na „Nowy mecz”, potem całe okno kreatora, na koniec lista z nowymi meczami.
const ZOOM: Zoom[] = [
  [0, 1, 560, 350], [0.015, 1, 560, 350], [0.055, 1.4, 990, 80], [0.075, 1.4, 990, 80], [0.11, 1, 560, 350],
  [0.8, 1, 560, 350], [0.845, 1.2, 240, 380], [1, 1.2, 240, 380],
]
const KLIKI = [0.065, 0.15, 0.23, 0.3, 0.43, 0.6, 0.65, 0.785]

function stan(t: number) {
  const wcisk = KLIKI.findIndex((k) => t >= k && t < k + 0.012)
  return {
    modal: t >= 0.075 && t < 0.8,
    krok: t < 0.235 ? 1 : t < 0.435 ? 2 : t < 0.605 ? 3 : t < 0.655 ? 4 : 5,
    tpl: t >= 0.15,
    w1: t >= 0.3,
    chipy: t < 0.305 ? 1 : Math.min(4, 1 + Math.floor((t - 0.305) / 0.014)),
    osoby: Math.max(0, Math.min(8, Math.floor((t - 0.455) / 0.009))),
    nowe: t < 0.82 ? 0 : Math.min(4, 1 + Math.floor((t - 0.82) / 0.018)),
    toast: t >= 0.86 && t < 0.98,
    push: t >= 0.89,
    wcisk,
    podpis: t < 0.235 ? 0 : t < 0.435 ? 1 : t < 0.655 ? 2 : 3,
  }
}
type Stan = ReturnType<typeof stan>

function Pole({ l, v, licznik }: { l: string; v: string; licznik?: boolean }) {
  return (
    <div className="of-kr-pole">
      <span>{l}</span>
      <div>{licznik ? <><Minus aria-hidden /><b>{v}</b><Plus aria-hidden /></> : v}</div>
    </div>
  )
}

export function RozdzialKreator() {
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
      const widac = t < 0.86 ? 1 : Math.max(0, 1 - (t - 0.86) / 0.03)
      ruchKursora(kursor.current, app.current, KLATKI, KLIKI, t, widac)
      ustawZoom(app.current, ZOOM, t)
    }
  })

  const [d0, ...nowe] = daty
  const wcDalej = [2, 4, 5, 6, 7].includes(s.wcisk)
  const klasaKroku = (k: number) => (k === s.krok ? "jest" : k < s.krok ? "byl" : undefined)

  return (
    <section className="of-roz" id="tworzenie" ref={sekcja} aria-labelledby="tworzenie-tytul">
      <div className="of-roz-scena">
        <div className="of-roz-teksty">
          <h2 id="tworzenie-tytul" className="of-sr">Tworzenie meczu w panelu organizatora</h2>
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
          <div className="of-pilka-stacja of-pilka-mala of-pilka-roz" data-pilka="tworzenie" data-pilka-obrot="-12,260" />
          <Laptop
            nad={
              <div className={`of-pow${s.push ? " jest" : ""}`}>
                <span className="of-pow-ikona" />
                <span className="of-pow-gora"><b>ESCO VolleyManager</b><span>teraz</span></span>
                <b className="of-pow-tyt">Dodano 4 nowe mecze</b>
                <span className="of-pow-tresc">Od {dm(nowe[0])}, 19:00 • Hala Sportowa ESCO Jaworze</span>
              </div>
            }
          >
            <div className="of-app" ref={app} data-modal={s.modal} data-toast={s.toast}>
              <AppPasek />
              <div className="of-app-tresc">
                <div className="of-app-tytul">
                  <h3>Mecze</h3>
                  <span className="of-app-btn" data-c="nowy" data-wcisk={s.wcisk === 0}>Nowy mecz<i><Plus /></i></span>
                </div>
                <div className="of-app-kol">
                  <div className="of-app-karta of-app-lista">
                    <div className="of-app-zakl"><b>Nadchodzące {1 + s.nowe}</b><span>Archiwum</span></div>
                    <div className="of-app-szukaj"><Search />Szukaj meczu</div>
                    <p className="of-app-mies">{MIESIACE[d0.getMonth()]} {d0.getFullYear()}</p>
                    <WierszMeczu d={d0} opis="Komplet" ile="12/12" wyb />
                    {nowe.map((d, i) => {
                      const naglowek = d.getMonth() !== (i === 0 ? d0 : nowe[i - 1]).getMonth()
                      const klasa = `of-app-nowy${i < s.nowe ? " jest" : ""}`
                      return (
                        <div key={d.toISOString()} className={klasa}>
                          {naglowek ? <p className="of-app-mies">{MIESIACE[d.getMonth()]} {d.getFullYear()}</p> : null}
                          <WierszMeczu d={d} opis="4 wolne miejsca" ile="8/12" />
                        </div>
                      )
                    })}
                  </div>
                  <div className="of-app-karta of-app-szczegol">
                    <p className="of-app-data">{dlugo(d0).replace("pt,", "Piątek,")}</p>
                    <h4>Trening siatkówki</h4>
                    <p className="of-app-meta">19:00–21:00 · Hala Sportowa ESCO Jaworze · 25 zł/os.</p>
                    <div className="of-app-taby"><span className="jest">Skład i rezerwa</span><span>Drużyny</span><span>Rozliczenie</span></div>
                    <p className="of-app-sklh">Skład główny <b>12/12</b></p>
                    <div className="of-app-paski">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>
                    <div className="of-app-osoby">
                      {SKLAD.map((n, i) => (
                        <div className="of-app-os" key={n}><em>{i + 1}</em><Inicjaly nazwa={n} /><span>{n}</span></div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="of-app-cien" />
              <div className="of-kr">
                <div className="of-kr-gora"><h4>Nowy mecz</h4><X /></div>
                <ol className="of-kr-kroki">
                  {KROKI.map((k, i) => <li key={k} data-stan={klasaKroku(i + 1)}><b>{i < s.krok - 1 ? <Check /> : i + 1}</b>{k}</li>)}
                </ol>
                <div className="of-kr-cialo">
                  <section className={klasaKroku(1)}>
                    <p className="of-kr-lbl">Szablon</p>
                    <div className="of-kr-box">
                      <div className="of-kr-szukaj"><Search />Szukaj szablonu</div>
                      <div className="of-kr-opc"><b>Bez szablonu</b></div>
                      {SZABLONY.map((x, i) => (
                        <div key={x.t} className="of-kr-opc" data-c={i === 1 ? "tpl" : undefined} data-wyb={i === 1 && s.tpl} data-wcisk={i === 1 && s.wcisk === 1}>
                          <b>{x.t}</b><span>{x.o}</span>{i === 1 && s.tpl ? <Check /> : null}
                        </div>
                      ))}
                    </div>
                    <p className="of-kr-lbl">Tytuł (opcjonalnie)</p>
                    <div className="of-kr-in">{s.tpl ? "Trening siatkówki" : <span className="ph">Np. Turniej noworoczny</span>}</div>
                  </section>

                  <section className={klasaKroku(2)}>
                    <div className="of-kr-r3"><Pole l="Data" v={dlugo(nowe[0])} /><Pole l="Początek" v="19:00" /><Pole l="Koniec" v="21:00" /></div>
                    <p className="of-kr-lbl">Powtarzanie</p>
                    <div className="of-kr-seg">
                      {["Jednorazowo", "Co tydzień", "Co 2 tygodnie", "Co miesiąc"].map((x, i) => (
                        <span key={x} data-c={i === 1 ? "w1" : undefined} data-wyb={s.w1 ? i === 1 : i === 0} data-wcisk={i === 1 && s.wcisk === 3}>{x}</span>
                      ))}
                    </div>
                    <div className="of-kr-r2 of-kr-liczba" data-widac={s.w1}><Pole l="Liczba terminów" v="4" licznik /></div>
                    <p className="of-kr-info">{s.w1 ? `4 spotkania, co tydzień, do ${dlugo(nowe[3]).slice(4)}` : `Jedno spotkanie: ${dlugo(nowe[0]).slice(4)}`}</p>
                    <div className="of-kr-chipy">{nowe.map((d, i) => <span key={d.toISOString()} className={i < s.chipy ? "jest" : undefined}>{dm(d)}</span>)}</div>
                  </section>

                  <section className={klasaKroku(3)}>
                    <div className="of-kr-r2"><Pole l="Składka (zł)" v="25" /><Pole l="Limit miejsc" v="12" /></div>
                    <p className="of-kr-lbl">Skład</p>
                    <div className="of-kr-seg"><span data-wyb>Stały skład</span><span>Niestandardowy</span></div>
                    <div className="of-kr-box of-kr-staly" data-c="lista">
                      <p className="of-kr-boxh"><b>Stały skład</b><span>8 w składzie</span></p>
                      <div className="of-kr-osoby">
                        {STALY.map((n, i) => <div key={n} className={i < s.osoby ? "jest" : undefined}><em>{i + 1}</em><Inicjaly nazwa={n} />{n}</div>)}
                      </div>
                    </div>
                  </section>

                  <section className={klasaKroku(4)}>
                    <p className="of-kr-lbl">Hala</p>
                    <div className="of-kr-box">
                      <div className="of-kr-szukaj"><Search />Szukaj hali po nazwie albo adresie</div>
                      <div className="of-kr-opc" data-wyb><b>Hala Sportowa ESCO Jaworze</b><span>z szablonu „Piątek, mecz 19:00”</span><Check /></div>
                      <div className="of-kr-opc"><b>Sala gimnastyczna w szkole</b></div>
                    </div>
                  </section>

                  <section className={klasaKroku(5)}>
                    <dl className="of-kr-pods">
                      <div><dt>Tytuł</dt><dd>Trening siatkówki</dd></div>
                      <div data-c="terminy"><dt>Terminy</dt><dd>4 piątki: {nowe.map(dm).join(", ")}</dd></div>
                      <div><dt>Godziny</dt><dd>19:00–21:00</dd></div>
                      <div><dt>Hala</dt><dd>Hala Sportowa ESCO Jaworze</dd></div>
                      <div><dt>Składka</dt><dd>25 zł</dd></div>
                      <div><dt>Skład</dt><dd>8 ze stałego składu, 4 wolne miejsca</dd></div>
                    </dl>
                    <p className="of-kr-dzwon"><Bell />Zawodnicy dostaną powiadomienie o nowych meczach.</p>
                  </section>
                </div>
                <div className="of-kr-dol">
                  <span className="of-app-btn2">Anuluj</span>
                  <span className="of-app-btn" data-c="dalej" data-wcisk={wcDalej}>{s.krok === 5 ? "Utwórz 4 mecze" : "Dalej"}<i><ArrowRight /></i></span>
                </div>
              </div>
              <div className="of-app-toast"><Check />Dodano 4 mecze.</div>
              <Kursor ref={kursor} />
            </div>
          </Laptop>
        </div>
      </div>
    </section>
  )
}
