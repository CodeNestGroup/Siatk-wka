"use client"

/**
 * Okno „Zgłoś nieobecność” — wybór okresu i meczów (nowy wygląd)
 *
 * Co to jest: okno z prototypu Claude Design (ekran „Zgłoszenie nieobecności”): długość nieobecności
 * (1 tydzień / 2 tygodnie / 1 miesiąc / własne daty), pola Od–Do, podsumowanie i lista meczów
 * w okresie; kliknięcie meczu przełącza „Nieobecność” ↔ „Zostaje”.
 * Eksportuje: OknoNieobecnosci({ otwarte, mecze, dzis, teraz, trwa, onZglos, onZamknij }),
 * PrzyciskNieobecnosci({ m, trwa, onNieobecnosc? }) — „Cofnij nieobecność” dla jednego meczu, plural().
 * Używany przez: app/pulpit/pulpit-ekran.tsx (przycisk przy terminarzu, karta najbliższego meczu),
 * components/vm/szczegoly-meczu.tsx.
 * Uwagi:
 * - Na liście są wszystkie mecze w okresie, na które da się jeszcze zgłosić nieobecność (nieodwołane,
 *   nierozliczone, nierozpoczęte) — także te bez zapisu, bo admin dopisuje stały skład sam i ma wiedzieć,
 *   kogo pominąć. W prototypie były tylko mecze z zapisem; zapisane są oznaczone „Wypisanie”.
 * - Mecze z już zgłoszoną nieobecnością są widoczne, ale nieaktywne. Wysyłkę robi rodzic (onZglos).
 */
import { useState } from "react"
import { Undo2 } from "lucide-react"
import type { MeczPulpitu } from "@/lib/mecze"
import { MON, WD, WDS, addDays, dzienTyg, fmtD, godziny, tytulMeczu } from "./mecz-format"
import { Okno, PrzyciskGlowny, Segmenty } from "./ui"

type Dlugosc = "7" | "14" | "30" | "0"
const DLUGOSCI: { id: Dlugosc; l: string }[] = [
  { id: "7", l: "1 tydzień" },
  { id: "14", l: "2 tygodnie" },
  { id: "30", l: "1 miesiąc" },
  { id: "0", l: "Własne daty" },
]

export const plural = (n: number, a: string, b: string, c: string) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c)

type Props = {
  otwarte: boolean
  mecze: MeczPulpitu[]
  dzis: string
  teraz: number
  trwa: boolean
  onZglos: (ids: string[]) => void
  onZamknij: () => void
}

export function OknoNieobecnosci(props: Props) {
  // Osobny środek, żeby stan (okres, „Zostaje”) startował od nowa przy każdym otwarciu.
  return <Okno otwarte={props.otwarte} onZamknij={props.onZamknij} tytul="Zgłoś nieobecność" szerokosc={640}>{props.otwarte ? <Tresc {...props} /> : null}</Okno>
}

function Tresc({ mecze, dzis, teraz, trwa, onZglos, onZamknij }: Props) {
  const [dl, setDl] = useState<Dlugosc>("14")
  const [od, setOd] = useState(dzis)
  const [doD, setDoD] = useState(addDays(dzis, 13))
  const [zostaja, setZostaja] = useState<Record<string, boolean>>({})

  const wybierzDl = (d: Dlugosc) => {
    setDl(d)
    if (d !== "0") setDoD(addDays(od, Number(d) - 1))
  }
  const zmienOd = (v: string) => {
    if (!v) return
    setOd(v)
    setDoD(dl !== "0" ? addDays(v, Number(dl) - 1) : doD < v ? v : doD)
  }
  const zmienDo = (v: string) => {
    if (!v) return
    setDoD(v < od ? od : v)
    setDl("0")
  }

  const wOkresie = mecze
    .filter((m) => !m.odwolany && !m.rozliczony && !m.rozpoczety && new Date(m.poczatekIso).getTime() > teraz && m.data >= od && m.data <= doD)
    .sort((a, b) => (a.poczatekIso < b.poczatekIso ? -1 : 1))
  const doZgloszenia = wOkresie.filter((m) => !m.nieobecny && !zostaja[m.id])
  const n = doZgloszenia.length
  const wypisy = doZgloszenia.filter((m) => m.moj !== null).length
  const dni = Math.round((new Date(doD + "T12:00:00").getTime() - new Date(od + "T12:00:00").getTime()) / 864e5) + 1

  return (
    <div className="abs">
      <div className="absp">
        <Segmenty opcje={DLUGOSCI} wartosc={dl} onZmiana={wybierzDl} etykieta="Długość nieobecności" />
        <div className="absd">
          <label><span className="lbl">Od</span><input className="in" type="date" value={od} min={dzis} onChange={(e) => zmienOd(e.target.value)} /></label>
          <label><span className="lbl">Do</span><input className="in" type="date" value={doD} min={od} onChange={(e) => zmienDo(e.target.value)} /></label>
        </div>
      </div>
      <dl className="abss" aria-live="polite">
        <div><dt className="lbl">Okres</dt><dd>{fmtD(od)}–{fmtD(doD)}</dd><dd className="mut3">{dni} {plural(dni, "dzień", "dni", "dni")}</dd></div>
        <div><dt className="lbl">Mecze</dt><dd>{wOkresie.length}</dd><dd className="mut3">w wybranym okresie</dd></div>
        <div><dt className="lbl">Do zgłoszenia</dt><dd>{n}</dd><dd className="mut3">{wypisy ? `w tym wypis z ${wypisy}` : "bez wypisów"}</dd></div>
      </dl>
      <div className="absl" role="list" aria-label="Mecze w wybranym okresie">
        {wOkresie.map((m) => {
          const w = dzienTyg(m.data)
          const d = new Date(m.data + "T12:00:00")
          const zostaje = !!zostaja[m.id]
          const stan = m.nieobecny ? ["Zgłoszona", "bd-abs"] : zostaje ? ["Zostaje", "bd-in"] : m.moj ? ["Wypisanie", "bd-due"] : ["Nieobecność", "bd-abs"]
          const sub = m.moj === "sklad" ? "skład główny" : m.moj === "rezerwa" ? "lista rezerwowa" : "bez zapisu"
          return (
            <div role="listitem" key={m.id}>
              <button
                type="button"
                className={`absm ${zostaje ? "kp" : ""}`}
                aria-pressed={!zostaje && !m.nieobecny}
                disabled={m.nieobecny}
                onClick={() => setZostaja((z) => ({ ...z, [m.id]: !zostaje }))}
                aria-label={`${tytulMeczu(m)}, ${WD[w]} ${fmtD(m.data)}: ${stan[0]}`}
              >
                <span className="absdt" aria-hidden="true"><span className="tmdn">{d.getDate()}</span><span className="tmdw">{WDS[w]}<br />{MON[d.getMonth()]}</span></span>
                <span className="absmt"><span className="ell">{tytulMeczu(m)}</span><span className="ell mut3">{WD[w]}{godziny(m) ? ", " + godziny(m) : ""} · {sub}</span></span>
                <span className={`bd ${stan[1]}`}>{stan[0]}</span>
              </button>
            </div>
          )
        })}
        {wOkresie.length === 0 ? <p className="mut3" style={{ margin: 0 }}>W wybranym okresie nie ma meczów, na które można zgłosić nieobecność.</p> : null}
      </div>
      <div className="absf">
        <button type="button" className="b2" onClick={onZamknij}>Anuluj</button>
        <PrzyciskGlowny disabled={n === 0 || trwa} onClick={() => onZglos(doZgloszenia.map((m) => m.id))}>
          {trwa ? "Zgłaszanie…" : n ? `Zgłoś nieobecność (${n} ${plural(n, "mecz", "mecze", "meczów")})` : "Brak meczów do zgłoszenia"}
        </PrzyciskGlowny>
      </div>
    </div>
  )
}

/** „Cofnij nieobecność” dla jednego meczu (szczegóły meczu); bez zgłoszonej nieobecności nic. */
export function PrzyciskNieobecnosci({ m, trwa, onNieobecnosc }: { m: MeczPulpitu; trwa: boolean; onNieobecnosc?: (cofnij: boolean) => void }) {
  if (!onNieobecnosc) return null
  // „Nie będę” usunięte (decyzja Mateusza): zapisany ma „Wypisz się”, niezapisany — okno „Zgłoś nieobecność”.
  // Zostaje samo cofnięcie, bo w oknie mecze ze zgłoszoną nieobecnością są nieaktywne.
  if (!m.nieobecny) return null
  return (
    <button type="button" className="lk" onClick={() => onNieobecnosc(true)} disabled={trwa}>
      <Undo2 className="i" aria-hidden="true" />Cofnij nieobecność
    </button>
  )
}
