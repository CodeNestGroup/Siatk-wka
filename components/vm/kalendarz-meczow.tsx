"use client"

/**
 * Kalendarz meczów — siatka miesiąca (nowy wygląd)
 *
 * Co to jest: domyślny widok meczów na pulpicie. Dni z meczem są przyciskami z godziną i statusem
 * zalogowanego, a pod siatką pojawia się wiersz meczu z wybranego dnia (z zapisem / wypisem / płatnością).
 * Eksportuje: KalendarzMeczow, typ Odznaka.
 * Używany przez: app/pulpit/pulpit-ekran.tsx (przełącznik Kalendarz / Terminarz).
 * Uwagi:
 * - Komponent nie zna zasad zapisu: status liczy `odznaka`, a wiersz pod siatką rysuje `wiersz` — te same
 *   co w terminarzu, żeby oba widoki nigdy nie pokazywały czegoś innego.
 * - Start: miesiąc i dzień z `start` (mecz z karty najbliższego), inaczej bieżący miesiąc. Po zmianie miesiąca
 *   zaznacza się najbliższy nadchodzący mecz, a w minionych miesiącach ostatni — nigdy nie ma pustego wyboru.
 * - Strzałki kończą się na miesiącach, w których są wczytane mecze (lib/mecze.ts: ostatni rok i wszystkie przyszłe).
 * - Na telefonie w komórce zostaje kolorowy znacznik, a jego znaczenie podaje legenda i aria-label dnia.
 */
import { useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import type { MeczPulpitu } from "@/lib/mecze"
import { MONG, WD, WDS, addM, dzienTyg, godziny, pad2, tytulMeczu } from "@/components/vm/mecz-format"

/** [tekst, klasa koloru, ikona] — status zalogowanego przy meczu. */
export type Odznaka = [string, string, "ok" | "alert" | null]

const MIESIACE = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"]
const TYDZIEN = [1, 2, 3, 4, 5, 6, 0] // od poniedziałku
const W_KOMORCE = 2

export function KalendarzMeczow({ mecze, dzis, start, zakonczony, odznaka, wiersz, akcja }: {
  mecze: MeczPulpitu[]
  dzis: string
  start: string | null
  zakonczony: (m: MeczPulpitu) => boolean
  odznaka: (m: MeczPulpitu) => Odznaka
  wiersz: (m: MeczPulpitu, i: number) => ReactNode
  akcja?: ReactNode
}) {
  const [miesiac, setMiesiac] = useState(() => (start ?? dzis).slice(0, 7))
  const [wybrany, setWybrany] = useState<string | null>(start)

  const wMiesiacu = mecze.filter((m) => m.data.startsWith(miesiac)).sort((a, b) => (a.poczatekIso < b.poczatekIso ? -1 : 1))
  const dni = new Map<string, MeczPulpitu[]>()
  for (const m of wMiesiacu) dni.set(m.data, [...(dni.get(m.data) ?? []), m])
  const domyslny = (wMiesiacu.find((m) => !m.odwolany && !zakonczony(m)) ?? wMiesiacu.at(-1))?.data ?? null
  const dzien = wybrany && dni.has(wybrany) ? wybrany : domyslny

  const biezacy = dzis.slice(0, 7)
  const krance = [biezacy, ...mecze.map((m) => m.data.slice(0, 7))].sort()
  const przesun = (n: number) => setMiesiac(addM(miesiac + "-01", n).slice(0, 7))

  const [rok, nr] = miesiac.split("-").map(Number)
  const puste = (dzienTyg(miesiac + "-01") + 6) % 7
  const ileDni = new Date(rok, nr, 0).getDate()
  const komorki = Array.from({ length: Math.ceil((puste + ileDni) / 7) * 7 }, (_, i) => {
    const d = i - puste + 1
    return d >= 1 && d <= ileDni ? `${miesiac}-${pad2(d)}` : null
  })
  const tygodnie = Array.from({ length: komorki.length / 7 }, (_, t) => komorki.slice(t * 7, t * 7 + 7))
  // Jeden kolor = jeden wpis; „Rezerwa R1” i „Rezerwa R3” to w legendzie po prostu „Rezerwa”.
  const legenda = new Map(wMiesiacu.map((m) => { const [t, k] = odznaka(m); return [k + t.replace(/ R\d+$/, ""), { t: t.replace(/ R\d+$/, ""), k }] }))

  const opisDnia = (iso: string, lista: MeczPulpitu[]) =>
    `${WD[dzienTyg(iso)]}, ${Number(iso.slice(8))} ${MONG[nr - 1]}: ` + lista.map((m) => [tytulMeczu(m), godziny(m), odznaka(m)[0]].filter(Boolean).join(", ")).join("; ")

  return (
    <>
      <div className="kal-pasek">
        <div className="kal-nav">
          <button type="button" className="ib" aria-label="Poprzedni miesiąc" disabled={miesiac <= krance[0]} onClick={() => przesun(-1)}>
            <ChevronLeft className="i i20" aria-hidden="true" />
          </button>
          <h3 className="h3 kal-mies" aria-live="polite">{MIESIACE[nr - 1]} {rok}</h3>
          <button type="button" className="ib" aria-label="Następny miesiąc" disabled={miesiac >= krance[krance.length - 1]} onClick={() => przesun(1)}>
            <ChevronRight className="i i20" aria-hidden="true" />
          </button>
          {miesiac !== biezacy ? <button type="button" className="b2 sm" onClick={() => setMiesiac(biezacy)}>Dziś</button> : null}
        </div>
        {akcja}
      </div>

      <table className="kal" aria-label={`Kalendarz meczów: ${MIESIACE[nr - 1]} ${rok}`}>
        <thead>
          <tr>{TYDZIEN.map((d) => <th key={d} scope="col" abbr={WD[d]}>{WDS[d]}</th>)}</tr>
        </thead>
        <tbody>
          {tygodnie.map((tydz, t) => (
            <tr key={t}>
              {tydz.map((iso, i) => {
                if (!iso) return <td key={i} />
                const lista = dni.get(iso)
                const numer = <span className="kal-nr">{Number(iso.slice(8))}</span>
                return (
                  <td key={i} aria-current={iso === dzis ? "date" : undefined}>
                    {lista ? (
                      <button type="button" className={`kal-d mecz ${iso === dzien ? "on" : ""} ${iso === dzis ? "dzis" : ""}`} aria-pressed={iso === dzien} aria-label={opisDnia(iso, lista)} onClick={() => setWybrany(iso)}>
                        {numer}
                        <span className="kal-ms">
                          {lista.slice(0, W_KOMORCE).map((m) => {
                            const [tekst, klasa] = odznaka(m)
                            return (
                              <span key={m.id} className="kal-m">
                                <span className="kal-g">{m.start}</span>
                                <span className={`bd ${klasa}`}><span className="ell">{tekst}</span></span>
                              </span>
                            )
                          })}
                          {lista.length > W_KOMORCE ? <span className="kal-wiecej">+{lista.length - W_KOMORCE}</span> : null}
                        </span>
                      </button>
                    ) : <span className={`kal-d ${iso === dzis ? "dzis" : ""}`}>{numer}</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {legenda.size ? (
        <ul className="kal-leg" aria-hidden="true">
          {[...legenda.values()].map((x) => <li key={x.k + x.t}><span className={`bd ${x.k}`} />{x.t}</li>)}
        </ul>
      ) : null}

      {dzien ? (
        <div role="table" aria-label="Mecze wybranego dnia" className="kal-dz">{dni.get(dzien)?.map(wiersz)}</div>
      ) : <p className="mut3 kal-brak">Brak meczów w tym miesiącu.</p>}
    </>
  )
}
