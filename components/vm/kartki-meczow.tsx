"use client"

/**
 * Kartki meczów — cztery najbliższe mecze na pulpicie (nowy wygląd)
 *
 * Co to jest: domyślny widok meczów, skrót terminarza. Każdy mecz to kartka jak z kalendarza (miesiąc,
 * duży dzień, godzina, status zalogowanego i przycisk zapisu).
 * Eksportuje: KartkiMeczow, typ Odznaka.
 * Używany przez: app/pulpit/pulpit-ekran.tsx (przełącznik Najbliższe / Terminarz).
 * Uwagi:
 * - Kartek jest najwyżej ILE: cztery dają jeden rząd na komputerze i 2×2 na telefonie. Dalsze i rozegrane
 *   mecze są w terminarzu — prowadzi tam przycisk pod kartkami.
 * - Komponent nie zna zasad zapisu: status liczy `odznaka`, a przycisk rysuje `akcja` — te same co w terminarzu.
 */
import type { ReactNode } from "react"
import { ArrowRight, Check, Clock, Users } from "lucide-react"
import type { MeczPulpitu } from "@/lib/mecze"
import { MONG, WD, addDays, addM, dzienTyg, godziny } from "@/components/vm/mecz-format"

/** [tekst, klasa koloru, ikona] — status zalogowanego przy meczu. */
export type Odznaka = [string, string, "ok" | "alert" | null]

const MIESIACE = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"]

const ILE = 4

const dzienMies = (iso: string) => Number(iso.slice(8))
const nrMies = (iso: string) => Number(iso.slice(5, 7)) - 1

export function KartkiMeczow({ mecze, dzis, zakonczony, odznaka, akcja, onOtworz, onTerminarz }: {
  mecze: MeczPulpitu[]
  dzis: string
  zakonczony: (m: MeczPulpitu) => boolean
  odznaka: (m: MeczPulpitu) => Odznaka
  akcja: (m: MeczPulpitu) => ReactNode
  onOtworz: (id: string) => void
  onTerminarz: () => void
}) {
  const kolejne = mecze.filter((m) => !zakonczony(m)).sort((a, b) => (a.poczatekIso < b.poczatekIso ? -1 : 1))
  const bliskie = kolejne.slice(0, ILE)
  // Najwyżej rok, bo tyle sięga najdłuższy okres terminarza — licznik nie może obiecywać więcej.
  const dalsze = kolejne.slice(ILE).filter((m) => m.data <= addM(dzis, 12) && !m.odwolany).length

  return (
    <div className="mk">
      {bliskie.length ? (
        <ul className="mk-lista">
          {bliskie.map((m) => {
            const [tekst, klasa] = odznaka(m)
            const w = WD[dzienTyg(m.data)].toLowerCase()
            const kiedy = m.data === dzis ? "dziś, " + w : m.data === addDays(dzis, 1) ? "jutro, " + w : w
            return (
              <li key={m.id} className={`mk-k ${m.odwolany ? "mk-odw" : ""}`}>
                <button type="button" className="tmo" onClick={() => onOtworz(m.id)} aria-label={`Szczegóły meczu: ${[m.tytul, `${w}, ${dzienMies(m.data)} ${MONG[nrMies(m.data)]}`, godziny(m), tekst].filter(Boolean).join(", ")}`} />
                <span className="mk-pas">{MIESIACE[nrMies(m.data)]}</span>
                <span className="mk-dzien">{dzienMies(m.data)}</span>
                <span className="mk-wd">{kiedy}</span>
                <span className="mk-godz">{godziny(m) || "godzina nieznana"}</span>
                {m.tytul ? <span className="ell mk-tyt">{m.tytul}</span> : null}
                <span className={`mk-st ${klasa.replaceAll("bd-", "mk-s-")}`}>
                  {klasa === "bd-in" ? <Check className="i" aria-hidden="true" /> : klasa === "bd-res" ? <Clock className="i" aria-hidden="true" /> : null}{tekst}
                </span>
                {m.odwolany ? null : <span className="mk-ile"><Users className="i" aria-hidden="true" /><span className="sr">Zajęte miejsca: </span>{m.sklad.length}/{m.pojemnosc}</span>}
                {m.odwolany ? null : <span className="mk-akcja">{akcja(m)}</span>}
              </li>
            )
          })}
        </ul>
      ) : <p className="mut3 mk-pusto">Nie ma zaplanowanych meczów.</p>}
      <button type="button" className="b2 mk-wiecej" onClick={onTerminarz}>
        {dalsze ? `Dalsze mecze w terminarzu (${dalsze})` : "Cały terminarz"}<ArrowRight className="i" aria-hidden="true" />
      </button>
    </div>
  )
}
