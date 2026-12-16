"use client"

/**
 * KreatorPokaz — sekcja „Kreator meczu” na /o-aplikacji: laptop stoi w miejscu, a przewijanie prowadzi
 * przez kolejne kroki tworzenia meczu w panelu organizatora (jak w pierwszym designie strony dla gości).
 *
 * Co to jest: sekcja wysoka na tyle ekranów, ile kroków. W środku przyklejona (sticky) plansza: lista
 *   kroków i laptop z prawdziwymi zrzutami kreatora (public/img/oferta/panel-mecze.webp, kreator-*.webp).
 * Eksportuje: KreatorPokaz().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Każdy krok ma znacznik [data-krok] wysoki na ekran. RuchStrony dodaje znaczniki do przyciągania
 *   (Lenis Snap), więc jeden ruch kółkiem = jeden krok; bez Lenisa przyciąga natywny scroll-snap z CSS.
 * - Aktywny jest krok, którego znacznik przecina środek ekranu. Lista i strefy na zrzutach to linki do
 *   znaczników (#kreator-N): Lenis (anchors: true) przewija do nich płynnie, bez skryptu skacze przeglądarka.
 * - Zrzuty z kont tymczasowych, na zmyślonych nazwiskach: szablon „Piątek”, 4 terminy co tydzień od
 *   8.01.2027. „Dodaj” nie było klikane, w bazie nic nie powstało. Strefy to procenty zrzutu 1280×800
 *   zmierzone z przycisków w przeglądarce (okno kreatora ma w każdym kroku inną wysokość). Po zmianie
 *   wyglądu kreatora zrobić zrzuty i strefy od nowa.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Laptop } from "@/components/vm/oferta/pokaz-ekranow"
import { Slowa } from "@/components/vm/oferta/slowa"

type Prost = [number, number, number, number] // lewo, góra, szerokość, wysokość — w % zrzutu
type StrefaKroku = { r: Prost; etykieta: string; do: number | string; podpowiedz?: boolean }
type Krok = { plik: string; tytul: string; opis: string; strefy: StrefaKroku[] }

// Zakładki kroków u góry okna kreatora (ten sam rząd, tylko okno ma różną wysokość).
const ZAKLADKI = ["Szablon", "Termin", "Składka i skład", "Miejsce", "Podsumowanie"]
const zakladki = (gora: number): StrefaKroku[] =>
  ZAKLADKI.map((n, k) => ({ r: [17.4 + k * 13.2, gora, 12.4, 4.9], etykieta: `Pokaż krok: ${n}`, do: k + 1 }))
const wstecz = (gora: number, k: number): StrefaKroku => ({ r: [17.4, gora, 6.5, 5.5], etykieta: "Wstecz", do: k })
const dalej = (gora: number, k: number): StrefaKroku => ({ r: [74.6, gora, 7.9, 5.5], etykieta: "Dalej", do: k, podpowiedz: true })

const KROKI: Krok[] = [
  {
    plik: "panel-mecze",
    tytul: "Nowy mecz",
    opis: "Jeden przycisk na ekranie Mecze otwiera kreator.",
    strefy: [{ r: [85.1, 14.1, 11.8, 5.5], etykieta: "Nowy mecz", do: 1, podpowiedz: true }],
  },
  {
    plik: "kreator-szablon",
    tytul: "Szablon",
    opis: "Godziny, hala, składka i limit miejsc z ostatnich meczów. Data sama ustawia się na najbliższy piątek.",
    strefy: [...zakladki(17.6), { r: [17.4, 84.2, 5.9, 5.5], etykieta: "Anuluj", do: 0 }, dalej(84.2, 2)],
  },
  {
    plik: "kreator-termin",
    tytul: "Termin i powtarzanie",
    opis: "Co tydzień, co 2 tygodnie albo co miesiąc. Kreator od razu pokazuje wszystkie daty.",
    strefy: [...zakladki(29.7), wstecz(72.1, 1), dalej(72.1, 3)],
  },
  {
    plik: "kreator-sklad",
    tytul: "Składka i skład",
    opis: "Stały skład wchodzi na listę sam. Kto się nie zmieści, trafia na rezerwę.",
    strefy: [...zakladki(16.8), wstecz(85.1, 2), dalej(85.1, 4)],
  },
  {
    plik: "kreator-miejsce",
    tytul: "Miejsce",
    opis: "Hala z listy, z wyszukiwaniem. Nową dodaje się bez wychodzenia z kreatora.",
    strefy: [...zakladki(27.7), wstecz(74.1, 3), dalej(74.1, 5)],
  },
  {
    plik: "kreator-podsumowanie",
    tytul: "Podsumowanie",
    opis: "Wszystko na jednym ekranie. Po dodaniu skład i rezerwa dostają powiadomienie.",
    strefy: [
      ...zakladki(12.5),
      wstecz(89.4, 4),
      // Prawdziwego dodawania tu nie ma — przycisk prowadzi do appki zawodnika, gdzie te mecze widać.
      { r: [67.3, 89.4, 15.2, 5.5], etykieta: "Dodaj 4 spotkania i zobacz appkę zawodnika", do: "aplikacja", podpowiedz: true },
    ],
  },
]

const d = (n: number) => ({ "--d": n }) as CSSProperties
const cel = (k: number | string) => (typeof k === "number" ? `#kreator-${k + 1}` : `#${k}`)

export function KreatorPokaz() {
  const [akt, ustaw] = useState(0)
  const sekcja = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = sekcja.current
    if (!el) return
    // Pasek w połowie wysokości ekranu: aktywny jest krok, którego znacznik go przecina.
    const io = new IntersectionObserver(
      (wpisy) => {
        for (const w of wpisy) if (w.isIntersecting) ustaw(Number((w.target as HTMLElement).dataset.krok))
      },
      { rootMargin: "-50% 0px -50% 0px" },
    )
    el.querySelectorAll("[data-krok]").forEach((z) => io.observe(z))
    return () => io.disconnect()
  }, [])

  const krok = KROKI[akt]

  return (
    <section
      ref={sekcja}
      id="kreator"
      className="os-sekcja os-kreator"
      data-sekcja
      data-kroki
      aria-labelledby="h-kreator"
      style={{ "--kroki": KROKI.length } as CSSProperties}
    >
      {KROKI.map((k, n) => (
        <span key={k.plik} id={`kreator-${n + 1}`} className="os-kreator-znacznik" data-krok={n} style={{ top: `${n * 100}svh` }} aria-hidden="true" />
      ))}

      <div className="os-kreator-plansza os-dwa os-pokaz-laptop">
        <div className="os-sekcja-gora">
          <p className="os-nadtytul os-wejdz">Kreator meczu</p>
          <h2 id="h-kreator">
            <Slowa tekst="Miesiąc meczów w sześciu krokach." />
          </h2>
          <p className="os-lead os-wejdz" style={d(2)}>
            Organizator wybiera szablon, ustawia powtarzanie i jednym przyciskiem dodaje wszystkie terminy. Stały skład od razu trafia na listę.
          </p>
        </div>

        <ol className="os-kreator-lista os-wejdz" style={d(3)}>
          {KROKI.map((k, n) => (
            <li key={k.plik} className={n < akt ? "byl" : undefined}>
              <a href={cel(n)} aria-current={n === akt ? "step" : undefined}>
                <span className="os-kreator-nr">{String(n + 1).padStart(2, "0")}</span>
                <b>{k.tytul}</b>
                <span className="os-kreator-opis">
                  <span>{k.opis}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>

        <div className="os-pokaz-urz">
          <div className="os-pokaz-rama">
            <Laptop>
              {KROKI.map((k, n) => (
                // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe WebP
                <img
                  key={k.plik}
                  src={`/img/oferta/${k.plik}.webp`}
                  alt={n === akt ? `Panel organizatora, kreator meczu: ${k.tytul}` : ""}
                  aria-hidden={n === akt ? undefined : true}
                  width={1600}
                  height={1000}
                  loading="lazy"
                  decoding="async"
                  className={n === akt ? "os-zrzut jest" : "os-zrzut"}
                />
              ))}
              <div className="os-strefy">
                {krok.strefy.map((s, n) => (
                  <a
                    key={`${krok.plik}-${n}`}
                    className="os-strefa"
                    href={cel(s.do)}
                    aria-label={s.etykieta}
                    style={{ left: `${s.r[0]}%`, top: `${s.r[1]}%`, width: `${s.r[2]}%`, height: `${s.r[3]}%` }}
                  >
                    {s.podpowiedz ? (
                      <span className="os-podpowiedz" aria-hidden="true">
                        <i />
                        Kliknij
                      </span>
                    ) : null}
                  </a>
                ))}
              </div>
            </Laptop>
          </div>
          <p className="os-kreator-licznik">
            Krok {akt + 1} z {KROKI.length} · przewiń albo kliknij na ekranie
          </p>
        </div>
      </div>
    </section>
  )
}
