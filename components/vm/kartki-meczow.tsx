"use client"

/**
 * Kartki meczów — najbliższy miesiąc na pulpicie (nowy wygląd)
 *
 * Co to jest: domyślny widok meczów. Każdy mecz to kartka jak z kalendarza (miesiąc, duży dzień, godzina,
 * status zalogowanego i przycisk zapisu), a tydzień bez meczu ma pustą kartkę „bez meczu”.
 * Eksportuje: KartkiMeczow, typ Odznaka.
 * Używany przez: app/pulpit/pulpit-ekran.tsx (przełącznik Najbliższe / Terminarz).
 * Uwagi:
 * - Zakres to miesiąc od dziś (`doDnia`); dalsze i rozegrane mecze są w terminarzu — prowadzi tam przycisk pod kartkami.
 * - Komponent nie zna zasad zapisu: status liczy `odznaka`, a przycisk rysuje `akcja` — te same co w terminarzu.
 * - Bieżący tydzień, w którym mecz już się odbył, nie dostaje kartki „bez meczu” (byłaby nieprawdą).
 */
import type { ReactNode } from "react"
import { ArrowRight, Check, Clock, Users } from "lucide-react"
import type { MeczPulpitu } from "@/lib/mecze"
import { MON, MONG, WD, addDays, addM, dzienTyg, godziny } from "@/components/vm/mecz-format"

/** [tekst, klasa koloru, ikona] — status zalogowanego przy meczu. */
export type Odznaka = [string, string, "ok" | "alert" | null]

const MIESIACE = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"]

type Kartka = { mecz: MeczPulpitu } | { od: string; do: string }

const dzienMies = (iso: string) => Number(iso.slice(8))
const nrMies = (iso: string) => Number(iso.slice(5, 7)) - 1

function zakresDni(od: string, doDnia: string) {
  if (od === doDnia) return `${dzienMies(od)} ${MON[nrMies(od)]}`
  return `${dzienMies(od)}${nrMies(od) === nrMies(doDnia) ? "" : " " + MON[nrMies(od)]}–${dzienMies(doDnia)} ${MON[nrMies(doDnia)]}`
}

export function KartkiMeczow({ mecze, dzis, doDnia, zakonczony, odznaka, akcja, onOtworz, onTerminarz }: {
  mecze: MeczPulpitu[]
  dzis: string
  doDnia: string
  zakonczony: (m: MeczPulpitu) => boolean
  odznaka: (m: MeczPulpitu) => Odznaka
  akcja: (m: MeczPulpitu) => ReactNode
  onOtworz: (id: string) => void
  onTerminarz: (saDalsze: boolean) => void
}) {
  const kolejne = mecze.filter((m) => !zakonczony(m)).sort((a, b) => (a.poczatekIso < b.poczatekIso ? -1 : 1))
  const bliskie = kolejne.filter((m) => m.data <= doDnia)
  // Najwyżej rok, bo tyle sięga najdłuższy okres terminarza — licznik nie może obiecywać więcej.
  const dalsze = kolejne.filter((m) => m.data > doDnia && m.data <= addM(dzis, 12) && !m.odwolany).length

  const poniedzialek = addDays(dzis, -((dzienTyg(dzis) + 6) % 7))
  // Niedzielny mecz, który trwa po północy, należy do poprzedniego tygodnia — pętla by go pominęła.
  const kartki: Kartka[] = bliskie.filter((m) => m.data < poniedzialek).map((mecz) => ({ mecz }))
  for (let pn = poniedzialek; pn <= doDnia; pn = addDays(pn, 7)) {
    const nd = addDays(pn, 6)
    const wTygodniu = bliskie.filter((m) => m.data >= pn && m.data <= nd)
    if (wTygodniu.length) kartki.push(...wTygodniu.map((mecz) => ({ mecz })))
    else if (!mecze.some((m) => m.data >= pn && m.data <= nd && !m.odwolany && zakonczony(m))) kartki.push({ od: pn < dzis ? dzis : pn, do: nd > doDnia ? doDnia : nd })
  }

  return (
    <div className="mk">
      {bliskie.length ? (
        <ul className="mk-lista">
          {kartki.map((k) => {
            if (!("mecz" in k)) return <li key={k.od} className="mk-k mk-brak"><span className="mk-pas">{zakresDni(k.od, k.do)}</span><span className="mk-nic">bez meczu</span></li>
            const m = k.mecz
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
      ) : <p className="mut3 mk-pusto">Brak meczów w najbliższym miesiącu.</p>}
      <button type="button" className="b2 mk-wiecej" onClick={() => onTerminarz(dalsze > 0)}>
        {dalsze ? `Dalsze mecze w terminarzu (${dalsze})` : "Cały terminarz"}<ArrowRight className="i" aria-hidden="true" />
      </button>
    </div>
  )
}
