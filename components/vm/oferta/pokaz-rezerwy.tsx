"use client"

/**
 * Pokaz rezerwy na boisku (/o-aplikacji, sekcja „Rezerwa”)
 *
 * Co to jest: interaktywna symulacja najważniejszej reguły appki — ktoś ze składu się wypisuje,
 *   pierwsza osoba z rezerwy sama wchodzi na jego miejsce, a kolejka przesuwa się o jedno.
 * Eksportuje: PokazRezerwy().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Nic nie trafia na serwer, osoby są fikcyjne (stały podpis „Symulacja”).
 * - Koszulki stoją absolutnie w procentach planszy; zmiana miejsca to zmiana left/top z przejściem
 *   w CSS, więc ruch „sam się liczy” i działa na każdej szerokości.
 * - Na koszulkach inicjały, nie numery: w appce numer to kolejność zapisów i po wypisie by się
 *   przesuwał, a tu chodzi o jedno zdarzenie.
 * - Powiadomienie dla Oli jest prawdziwą funkcją: lib/mecze.ts wysyła push osobom, które
 *   awansowały z rezerwy (gdy mają włączone powiadomienia).
 * - Stan opisuje też tekst w aria-live, a przy „ogranicz ruch” przejścia są wyłączone w CSS.
 */
import { useEffect, useRef, useState } from "react"
import { KROJ, LAMOWKI } from "@/components/vm/koszulka"

const SKLAD = ["AK", "BW", "CM", "DP", "EN", "FZ", "MS", "HL", "IT", "JR", "KB", "LG"]
const MAREK = 6 // „MS” — ten się wypisuje

const KOL_L = [13, 27, 41]
const KOL_P = [59, 73, 87]
const WIER = [22, 56]
const R1 = { x: 41, y: 90 }
const R2 = { x: 55, y: 90 }

function miejsce(i: number) {
  const pol = i < 6 ? KOL_L : KOL_P
  return { x: pol[i % 3], y: WIER[Math.floor((i % 6) / 3)] }
}

function Koszulka({ tekst, rezerwa }: { tekst: string; rezerwa?: boolean }) {
  return (
    <svg viewBox="0 0 100 94" aria-hidden="true" className={rezerwa ? "of-kosz of-kosz-rez" : "of-kosz"}>
      <path d={KROJ} />
      <path d={LAMOWKI} className="of-kosz-lam" />
      <text x="50" y="66" textAnchor="middle">{tekst}</text>
    </svg>
  )
}

const OPISY = [
  "Skład 12 na 12, na rezerwie Ola i Kuba. Kliknij, żeby zobaczyć, co się stanie, gdy ktoś się wypisze.",
  "Marek wypisuje się z piątkowego meczu…",
  "Ola wchodzi do składu i dostaje powiadomienie. Kuba jest teraz pierwszy na rezerwie. Skład nadal 12 na 12.",
]

export function PokazRezerwy() {
  const [etap, ustawEtap] = useState<0 | 1 | 2>(0)
  const czasy = useRef<number[]>([])

  useEffect(() => () => czasy.current.forEach(clearTimeout), [])

  function graj() {
    czasy.current.forEach(clearTimeout)
    if (etap === 2) {
      ustawEtap(0)
      return
    }
    ustawEtap(1)
    czasy.current = [window.setTimeout(() => ustawEtap(2), 650)]
  }

  const ola = etap === 2 ? miejsce(MAREK) : R1
  const kuba = etap === 2 ? R1 : R2

  return (
    <div className="of-rez">
      <div className="of-rez-pasek">
        <span className="of-rez-sym">Symulacja · dane przykładowe</span>
        <span className="of-rez-licz">
          Skład <b>12/12</b> · Rezerwa <b key={etap === 2 ? "1" : "2"} className="of-rez-zmiana">{etap === 2 ? 1 : 2}</b>
        </span>
      </div>

      <div className="of-rez-plansza">
        <div className="of-rez-boisko" aria-hidden="true">
          <i className="of-rez-siatka" />
          <i className="of-rez-linia of-rez-linia-l" />
          <i className="of-rez-linia of-rez-linia-p" />
        </div>
        <span className="of-rez-lawka" aria-hidden="true">Rezerwa</span>

        {SKLAD.map((t, i) => {
          const m = miejsce(i)
          const wychodzi = i === MAREK && etap >= 1
          return (
            <span
              key={t}
              className={`of-rez-gracz${wychodzi ? " of-rez-wyszedl" : ""}`}
              style={{ left: `${m.x}%`, top: `${m.y}%` }}
            >
              <Koszulka tekst={t} />
            </span>
          )
        })}
        {etap >= 1 && (
          <span className="of-rez-gracz of-rez-puste" style={{ left: `${miejsce(MAREK).x}%`, top: `${miejsce(MAREK).y}%` }} aria-hidden="true" />
        )}
        <span className="of-rez-gracz of-rez-r of-rez-ola" style={{ left: `${ola.x}%`, top: `${ola.y}%` }}>
          <Koszulka tekst={etap === 2 ? "OL" : "R1"} rezerwa={etap !== 2} />
          <em>Ola</em>
        </span>
        <span className="of-rez-gracz of-rez-r" style={{ left: `${kuba.x}%`, top: `${kuba.y}%` }}>
          <Koszulka tekst={etap === 2 ? "R1" : "R2"} rezerwa />
          <em>Kuba</em>
        </span>

        <div className={`of-rez-push${etap === 2 ? " of-rez-push-jest" : ""}`} aria-hidden={etap !== 2}>
          <b>VolleyManager</b><small>teraz</small>
          <p>Ola, wchodzisz do składu na piątek 19:00. Do zobaczenia na boisku!</p>
        </div>
      </div>

      <p className="of-rez-opis" aria-live="polite">{OPISY[etap]}</p>
      <button type="button" className="of-btn of-btn-zolty" onClick={graj} disabled={etap === 1}>
        {etap === 2 ? "Powtórz od początku" : "Marek się wypisuje"}
      </button>
    </div>
  )
}
