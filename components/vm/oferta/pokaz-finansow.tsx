"use client"

/**
 * Pokaz rozliczeń (/o-aplikacji, sekcja „Rozliczenia”)
 *
 * Co to jest: klikalny wycinek panelu finansów organizatora — lista składek za przykładowy mecz,
 *   przycisk „Gotówka” oznacza wpłatę, pasek i suma liczą się na żywo. Obok karta „Mój depozyt” gracza.
 * Eksportuje: PokazFinansow().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Osoby i kwoty fikcyjne; nic nie trafia na serwer.
 * - Ola ma składkę „z depozytu” — tak jak w appce (match_registrations.paid_from_credit): opłacona
 *   z wcześniejszej wpłaty, organizator nie liczy jej drugi raz w kasie meczu.
 */
import { useState } from "react"
import { Check } from "lucide-react"

const SKLADKA = 25
const OSOBY = [
  { kto: "Adam K.", start: true },
  { kto: "Bartek W.", start: false },
  { kto: "Celina M.", start: true },
  { kto: "Darek P.", start: false },
  { kto: "Ewa N.", start: false },
]

export function PokazFinansow() {
  const [zaplacone, ustaw] = useState(() => OSOBY.map((o) => o.start))
  const ile = zaplacone.filter(Boolean).length + 1 // + Ola z depozytu
  const razem = OSOBY.length + 1
  const procent = Math.round((ile / razem) * 100)

  return (
    <div className="of-fin">
      <div className="of-okno of-fin-panel">
        <div className="of-okno-gora">
          <span>Rozliczenie · piątek 19:00</span>
          <span className="of-fin-suma" aria-live="polite"><b>{ile * SKLADKA} zł</b> / {razem * SKLADKA} zł</span>
        </div>
        <div className="of-fin-pasek" aria-hidden="true"><i style={{ width: `${procent}%` }} /></div>
        <ul className="of-fin-lista">
          {OSOBY.map((o, i) => (
            <li key={o.kto} className={zaplacone[i] ? "of-fin-ok" : ""}>
              <span className="of-av" aria-hidden="true">{o.kto.slice(0, 1)}{o.kto.split(" ")[1]?.slice(0, 1)}</span>
              <span className="of-fin-kto">{o.kto}</span>
              <span className="of-fin-kw">{SKLADKA} zł</span>
              <button
                type="button"
                className="of-fin-btn"
                aria-pressed={zaplacone[i]}
                onClick={() => ustaw((z) => z.map((v, j) => (j === i ? !v : v)))}
              >
                {zaplacone[i] ? <><Check size={15} strokeWidth={3} aria-hidden="true" />Zapłacone</> : "Gotówka"}
              </button>
            </li>
          ))}
          <li className="of-fin-ok of-fin-dep">
            <span className="of-av" aria-hidden="true">OL</span>
            <span className="of-fin-kto">Ola L.</span>
            <span className="of-fin-kw">{SKLADKA} zł</span>
            <span className="of-fin-tag">Z depozytu</span>
          </li>
        </ul>
        <p className="of-fin-pod">{ile === razem ? "Wszyscy rozliczeni. Hala opłacona bez liczenia w notesie." : `Do zebrania jeszcze ${(razem - ile) * SKLADKA} zł. Kliknij „Gotówka”, gdy ktoś odda pieniądze.`}</p>
      </div>

      <div className="of-okno of-fin-gracz">
        <span className="of-fin-etyk">Widok zawodnika</span>
        <p className="of-fin-dep-kw">50 zł</p>
        <p className="of-fin-dep-op">Mój depozyt · wystarczy na 2 mecze</p>
        <div className="of-fin-wiersz"><span>Do zapłaty</span><b>0 zł</b></div>
        <div className="of-fin-wiersz"><span>Zapłacone w sezonie</span><b>300 zł</b></div>
      </div>
    </div>
  )
}
