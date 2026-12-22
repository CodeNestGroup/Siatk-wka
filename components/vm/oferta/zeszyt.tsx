/**
 * Co to jest: scena „zeszyt zmienia się w aplikację” na stronie /o-aplikacji. Kartka stoi w miejscu, a przewijanie
 *   najpierw dopisuje na niej poprawki, a potem wiersz po wierszu zamienia pismo w listę z appki.
 * Eksportuje: Zeszyt. Używany przez: app/o-aplikacji/page.tsx, zaraz po otwarciu.
 * Uwagi:
 * - Bez JS: postęp liczy przeglądarka (view-timeline w ./zeszyt.css). Bez obsługi i przy „ogranicz ruch” scena
 *   nie jest przypięta i od razu widać gotową listę leżącą na kartce.
 * - Osoby i kwoty są te same co w otwarciu (wejscie.tsx): 12 miejsc po 25 zł, Tomek nie zapłacił, Igor wchodzi za Marka.
 * - Lista wygląda jak zakładka „Rozliczenie” w panelu organizatora (app/admin/mecze/sklad-admina.tsx): te same awatary,
 *   statusy wpłat i podsumowanie. Style są osobne, bo wszystko skaluje się tu razem z kartką.
 * - Pismo jest ozdobą i czytnik go pomija. Czyta zwykłą listę.
 */
import type { CSSProperties, ReactNode } from "react"
import { Caveat } from "next/font/google"
import { Obloki } from "./chmury"
import { Slowa } from "./slowa"
import { Awatar } from "@/components/vm/ui"
import "./zeszyt.css"

// Pismo wczytuje się tylko na tej stronie i dopiero, gdy jest potrzebne.
const pismo = Caveat({ subsets: ["latin", "latin-ext"], weight: "600", variable: "--font-pismo", display: "swap", preload: false })

/** Kreska długopisem. pathLength=1 pozwala ją rysować niezależnie od długości. Bez non-scaling-stroke,
    bo Chrome liczy wtedy kreskowanie w pikselach ekranu i linia urywa się w połowie. */
function Kreska({ klasa, d, wys }: { klasa: string; d: string; wys: number }) {
  return (
    <svg className={`os-z-kreska ${klasa}`} viewBox={`0 0 100 ${wys}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={d} pathLength={1} />
    </svg>
  )
}

type Wiersz = { pismo: ReactNode; nazwa: string; opis?: string; wplata: "Gotówka" | "Depozyt" | "Brak wpłaty" | null }

const WIERSZE: Wiersz[] = [
  { pismo: <>Kuba <span>✓ 25 zł</span></>, nazwa: "Kuba Mazur", wplata: "Gotówka" },
  { pismo: <>Ania <span>✓ 25</span></>, nazwa: "Ania Dudek", wplata: "Depozyt" },
  {
    pismo: (
      <>
        <span className="os-z-skreslony">
          Marek
          <Kreska klasa="os-z-skresl" wys={20} d="M1 12C18 6 30 14 47 9S80 13 99 6C78 10 40 15 6 9C30 7 62 13 96 14" />
        </span>
        <span className="os-z-dopisek os-z-igor">Igor???</span>
      </>
    ),
    nazwa: "Igor Sowa", opis: "Z rezerwy za Marka", wplata: "Gotówka",
  },
  {
    pismo: (
      <>
        Tomek
        <span className="os-z-obwod">
          odda w środę
          <Kreska klasa="os-z-kolko" wys={26} d="M58 2C24 0 2 6 2 13.5S32 25 60 24 99 18 97 10.5 66 1 36 3.5" />
        </span>
      </>
    ),
    nazwa: "Tomek Wrona", wplata: "Brak wpłaty",
  },
  { pismo: <>Ola <span>✓ chyba</span></>, nazwa: "Ola Baran", wplata: "Gotówka" },
  {
    pismo: <>Paweł <span className="os-z-dopisek os-z-napisac">napisać!!</span></>,
    nazwa: "Paweł Górski", opis: "Pierwszy na rezerwie", wplata: null,
  },
]

const nr = (i: number) => ({ "--i": i }) as CSSProperties

/** data: dzień przykładowego meczu, np. „Piątek, 8 stycznia”. */
export function Zeszyt({ data }: { data: string }) {
  return (
    <section
      id="zeszyt" tabIndex={-1} className={`os-sekcja os-zeszyt ${pismo.variable}`} data-sekcja aria-labelledby="h-zeszyt"
    >
      <i id="w-zeszycie" className="os-z-kotwica" />
      <i id="w-aplikacji" className="os-z-kotwica" />
      <Obloki uklad="zeszyt" />
      <div className="os-z-scena">
        <div className="os-z-napis">
          <Slowa id="h-zeszyt" tekst="Ten sam mecz. Bez kreślenia." />
          <p className="os-lead" data-wejdz="">Skład, rezerwa i&nbsp;wpłaty pilnują się same.</p>
          <nav className="os-z-przelacznik" aria-label="Porównaj zeszyt i aplikację">
            <a href="#w-zeszycie">W&nbsp;zeszycie</a>
            <a href="#w-aplikacji">W&nbsp;aplikacji</a>
          </nav>
        </div>

        <div className="os-z-wejazd">
          <div className="os-z-kartka">
            <div className="os-z-papier">
              {/* eslint-disable-next-line @next/next/no-img-element -- kartka z przezroczystymi dziurkami */}
              <img src="/img/oferta/zeszyt.webp" width={1240} height={1500} alt="" loading="lazy" decoding="async" />
            </div>
            <div className="os-z-karta" />

            <div className="os-z-para os-z-glowa" style={nr(0)}>
              <p className="os-z-pismo" aria-hidden="true">
                <span className="os-z-tytul">
                  Piątek 18:00
                  <Kreska klasa="os-z-podkresl" wys={8} d="M1 3C24 1.4 58 3.4 99 1.4C70 3.6 36 4.4 9 6C34 5 62 6.6 90 5" />
                </span>
                <span className="os-z-hala">tam gdzie zawsze</span>
              </p>
              <div className="os-z-czysto">
                <p><em>{data}</em><b>Trening siatkówki</b><span>18:00–20:00 · Hala Parkowa · 25&nbsp;zł/os.</span></p>
                <p className="os-z-licznik"><span>Wpłaty</span><b>11/12</b></p>
              </div>
            </div>

            <ol className="os-z-lista">
              {WIERSZE.map((w, i) => (
                <li key={w.nazwa} className="os-z-para" style={nr(i + 1)}>
                  <p className="os-z-pismo" aria-hidden="true"><em>{i + 1}.</em>{w.pismo}</p>
                  <div className="os-z-czysto">
                    <i className="os-z-nr" data-rezerwa={w.wplata ? undefined : ""}>{w.wplata ? i + 1 : "R1"}</i>
                    <Awatar nazwa={w.nazwa} />
                    <p><b>{w.nazwa}</b>{w.opis && <span>{w.opis}</span>}</p>
                    <span className="os-z-stan" data-stan={w.wplata ?? "Rezerwa"}>{w.wplata ?? "Rezerwa"}</span>
                  </div>
                </li>
              ))}
            </ol>

            <div className="os-z-para os-z-stopka" style={nr(7)}>
              <p className="os-z-pismo" aria-hidden="true">
                razem 250? 275? <span className="os-z-dopisek os-z-policz">policzyć!</span>
              </p>
              <div className="os-z-czysto">
                <p><span>Gotówka</span><b>200 zł</b></p>
                <p><span>Depozyty</span><b>75 zł</b></p>
                <p className="os-z-brak"><span>Brakuje</span><b>25 zł</b></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
