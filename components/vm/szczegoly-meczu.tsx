"use client"

/**
 * Szczegóły meczu — pełnoekranowe okno nad pulpitem (nowy wygląd)
 *
 * Co to jest: okno z prototypu (Main.dc.html, „md”): po lewej karta meczu (rodzaj, tytuł, data,
 * hala z mapą, składka, miejsca, uwaga o zapisach, zapis/wypis, kalendarz, WhatsApp), po prawej
 * „Skład główny” z podziałem na drużyny, listą miejsc i rezerwą. Przy rozegranym meczu lista pokazuje, kto zapłacił,
 * a nad nią podsumowanie składek, pod nią głosowanie na MVP; przy odwołanym zamiast listy jest informacja.
 * Eksportuje: SzczegolyMeczu({ mecz, najblizszy, przeszly, wToku?, trwa, ok?, onPrzelacz, onGlosMvp?, onZamknij }).
 * Używany przez: app/pulpit/pulpit-ekran.tsx (kliknięcie wiersza terminarza, ?mecz=<id>).
 * Uwagi:
 * - Zapis/wypis robi rodzic (ten sam przelacz co w karcie i terminarzu) — okno dostaje świeży
 *   obiekt meczu po każdej zmianie, więc lista od razu pokazuje nowy skład.
 * - Esc i tło zamykają okno, fokus trafia na „Zamknij”, a po zamknięciu wraca na wiersz terminarza.
 * - Przy rozegranym meczu pod listą jest głosowanie na MVP (components/vm/glosowanie-mvp.tsx).
 * - „Zapłać” (rozegrany, nieopłacony mecz) prowadzi do /finanse?zaplac=<id> — tam jest okno płatności.
 * - Bez „Nie będę” / „Cofnij nieobecność”: wystarczy „Wypisz się”, a „Zapisz się” kasuje zgłoszoną nieobecność.
 */
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, Banknote, CalendarPlus, Clock, Info, Send, UserMinus, UserPlus, X } from "lucide-react"
import type { MeczPulpitu } from "@/lib/mecze"
import { GlosowanieMvp } from "./glosowanie-mvp"
import { PodzialDruzyn } from "./podzial-druzyn"
import { ListaSkladu } from "./sklad-boisko"
import { PrzyciskOdRazu } from "./przycisk-akcji"
import { tabWOknie, zamknijPoAnimacji, TrescZapisano, klasaZapisu, useBlokadaPrzewijania } from "./ui"
import { GODZ_WYPISU, infoAwansPoTerminie, koniecWypisu, stanZapisu, MONG, WD, godziny, krotkieMiejsce, mapy, doKalendarza, tekstSkladu, tytulMeczu, zl } from "./mecz-format"

type Props = {
  mecz: MeczPulpitu
  najblizszy: boolean
  /** Mecz trwa (od startu do końca z godzin) — nagłówek „Mecz trwa” zamiast „Mecz rozegrany”. */
  wToku?: boolean
  /** Czy administrator podał dane do płatności; bez nich nie ma „Zapłać”. */
  platnosci?: boolean
  przeszly: boolean
  trwa: boolean
  /** Świeżo zapisany — przycisk pokazuje ptaszek „Zapisano” (rodzic czyści po chwili). */
  ok?: { rezerwa: boolean; wypis?: boolean } | null
  onPrzelacz: () => void
  onGlosMvp?: () => void
  onZamknij: () => void
}

export function SzczegolyMeczu({ mecz: m, najblizszy, przeszly, trwa, ok = null, onPrzelacz, onGlosMvp, onZamknij, wToku = false, platnosci = false }: Props) {
  const zamknij = useRef<HTMLButtonElement>(null)
  const [info, setInfo] = useState(false)
  const [mvp, setMvp] = useState<string[]>([])
  useBlokadaPrzewijania(true)

  // Esc nasłuchujemy na dokumencie, nie na oknie: przycisk zapisu jest na chwilę wyłączany
  // (disabled), fokus spada wtedy na <body> i zdarzenie z klawiatury nie trafia do okna.
  // Gdy nad szczegółami jest drugie okno (pytanie o wypis), Esc zamyka tylko tamto.
  const okno = useRef<HTMLDivElement>(null)
  const zamknijRef = useRef(onZamknij)
  function zakoncz() {
    zamknijPoAnimacji(okno.current, onZamknij)
  }
  zamknijRef.current = zakoncz
  useEffect(() => {
    const naKlawisz = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".vm .ov:not(.mdo)")) zamknijRef.current() }
    // Faza capture: React też słucha na document i zdążyłby zdjąć okno z pytaniem, a Esc zamknąłby oba naraz.
    document.addEventListener("keydown", naKlawisz, true)
    return () => document.removeEventListener("keydown", naKlawisz, true)
  }, [])

  useEffect(() => {
    const poprzedni = document.activeElement as HTMLElement | null
    const t = window.setTimeout(() => zamknij.current?.focus({ preventScroll: true }), 40)
    return () => {
      window.clearTimeout(t)
      poprzedni?.focus?.({ preventScroll: true })
    }
  }, [])

  const d = new Date(m.data + "T12:00:00")
  const data = WD[d.getDay()] + ", " + d.getDate() + " " + MONG[d.getMonth()]
  const rodzaj = m.odwolany ? "Mecz odwołany" : wToku ? "Mecz trwa" : przeszly ? "Mecz rozegrany" : najblizszy ? "Najbliższy mecz" : "Kolejny mecz"
  // Rezerwowy (albo ktoś, kto przy pełnym składzie trafi na rezerwę) musi wiedzieć, że awans po terminie wypisów jest wiążący.
  const dotyczyRezerwy = m.moj === "rezerwa" || (!m.moj && m.sklad.length >= m.pojemnosc)
  const uwaga = m.odwolany
    ? "Mecz został odwołany. Składka nie zostanie naliczona."
    : wToku
      ? "Mecz trwa. Zapisy i wypisy są zamknięte, składki rozlicza administrator po meczu."
    : przeszly
      ? "Mecz rozegrany. Składki rozlicza administrator po meczu."
      : (m.wypisZamkniety
        ? "Wypisy ze składu zamknięte. Zapis i wypis z rezerwy do rozpoczęcia meczu."
        : `Wypisanie ze składu możliwe do ${koniecWypisu(m.wypisDoMs)} (${GODZ_WYPISU} godz. przed meczem), zapis do rozpoczęcia meczu.`)
        + (dotyczyRezerwy ? ` ${infoAwansPoTerminie(m.skladka)}` : "")
  const moj = m.moj !== null
  const aktywny = !m.odwolany && !przeszly && !m.rozliczony
  const { blokada, tekst: tglTxt } = stanZapisu(m)
  const oplaceni = m.skladka <= 0 ? m.sklad.length : m.sklad.filter((z) => z.zaplacone).length
  const ja = m.sklad.find((z) => z.ja)
  const doZaplaty = platnosci && przeszly && !m.odwolany && !!ja && !ja.zaplacone && !ja.wyslane && m.skladka > 0
  const tytul = tytulMeczu(m)

  return (
    <div
      ref={okno}
      className="ov mdo"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mdh"
      onKeyDown={tabWOknie}
    >
      <button type="button" className="ovb" aria-label="Zamknij szczegóły meczu" tabIndex={-1} onClick={zakoncz} style={{ position: "fixed" }} />
      <button ref={zamknij} type="button" className="xb xbf" onClick={zakoncz} aria-label="Zamknij szczegóły meczu (Esc)" title="Zamknij (Esc)">
        <X className="i i24" aria-hidden="true" />
      </button>
      <div className="mdw">
        <div className="mdk">
          <section className="card mdl" aria-labelledby="mdh">
            <div className="tk">
              <p className="tkl">{rodzaj}</p>
              <h2 id="mdh" className="tkh">{tytul}</h2>
              <p className="tkd" style={{ textDecoration: m.odwolany ? "line-through" : "none" }}>
                <span>{data}</span>{godziny(m) ? <span className="tm">{godziny(m)}</span> : null}
              </p>
            </div>
            <dl className="hdl">
              <div className="hdc lnk">
                <dt>Gdzie</dt>
                <dd className="num big txt" title={m.miejsce}>
                  <a className="hdla" href={mapy(m.miejsce)} target="_blank" rel="noopener noreferrer" aria-label={`${m.miejsce}. Otwiera Mapy Google w nowej karcie.`}>{krotkieMiejsce(m.miejsce)}</a>
                </dd>
                <dd className="sub">Kliknij, aby przejść do map</dd>
              </div>
              <div className="hdc">
                <dt>Składka</dt>
                <dd className="num big">{zl(m.skladka)}<span className="unit">zł</span></dd>
                <dd className="sub">za mecz</dd>
              </div>
              <div className="hdc">
                <dt>Liczba miejsc</dt>
                <dd className="num big">{m.odwolany ? 0 : m.sklad.length}<span className="unit">/{m.pojemnosc}</span></dd>
                <dd className="sub">{m.odwolany ? "Mecz odwołany" : m.rezerwa.length ? `Rezerwa: ${m.rezerwa.length}` : "Bez rezerwy"}</dd>
              </div>
            </dl>
            <p className="mut" style={{ margin: 0, fontSize: 14, display: "flex", gap: 8, alignItems: "flex-start" }}>
              <Clock className="i" aria-hidden="true" style={{ marginTop: 3 }} />{uwaga}
            </p>
            {doZaplaty ? (
              <div className="hact">
                <Link href={`/finanse?zaplac=${m.id}`} className="b1">
                  Zapłać {zl(m.skladka)} zł<span className="bw"><ArrowRight className="i" aria-hidden="true" /></span>
                </Link>
              </div>
            ) : przeszly && ja?.wyslane && !ja.zaplacone ? (
              <p className="mut" style={{ margin: 0, fontSize: 14 }}>Twoja wpłata czeka na potwierdzenie administratora.</p>
            ) : null}
            {aktywny ? (
              <div className="hact">
                <button type="button" className={`tgl ${ok ? klasaZapisu(ok) : moj ? "tgl-out" : "tgl-in"}`} onClick={onPrzelacz} disabled={trwa || !!ok || blokada} aria-live="polite">
                  {ok ? <TrescZapisano zapis={ok} /> : <>
                    {moj ? <UserMinus className="i i18" aria-hidden="true" /> : <UserPlus className="i i18" aria-hidden="true" />}
                    <span>{trwa ? "Zapisywanie…" : tglTxt}</span>
                  </>}
                </button>
                <PrzyciskOdRazu wariant="b2" ikona={CalendarPlus} gotowe="Otwarto" onWykonaj={() => doKalendarza(m)}>Do kalendarza</PrzyciskOdRazu>
                <a className="lk" href={"https://wa.me/?text=" + encodeURIComponent(tekstSkladu(m))} target="_blank" rel="noopener noreferrer">
                  <Send className="i" aria-hidden="true" />Udostępnij w WhatsApp
                </a>
              </div>
            ) : null}
          </section>

          <section className="card mdr" aria-labelledby="sk">
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <h2 id="sk" className="h3">Skład główny</h2>
              <span className="num" style={{ fontSize: 22 }}>{m.odwolany ? 0 : m.sklad.length}<span className="mut3">/{m.pojemnosc}</span></span>
              <button type="button" className="ib" style={{ marginLeft: "auto" }} onClick={() => setInfo((v) => !v)} aria-expanded={info} aria-label="Zasada kolejności powołań">
                <Info className="i i18" aria-hidden="true" />
              </button>
            </div>
            {info ? (
              <p className="mut" style={{ margin: "12px 0 0", fontSize: 14, whiteSpace: "normal" }}>
                Zawodnicy stałego składu są powoływani automatycznie według kolejności #1–#{m.pojemnosc}. Po wypisaniu się zawodnika jego miejsce zajmuje pierwsza osoba z rezerwy (R1). Pozostali zawodnicy mogą zapisać się na wolne miejsca lub na listę rezerwową.
              </p>
            ) : null}
            {przeszly && !m.odwolany ? (
              <p className="mut" style={{ margin: "12px 0 0", fontSize: 14, display: "flex", alignItems: "center", gap: 8 }}>
                <Banknote className="i" aria-hidden="true" />
                Opłacono {oplaceni} z {m.sklad.length}, zebrano {zl(oplaceni * m.skladka)} zł z {zl(m.sklad.length * m.skladka)} zł
              </p>
            ) : null}
            {m.odwolany ? (
              <p className="mut3" style={{ margin: "16px 0 0", padding: 16, border: "1.5px dashed var(--ln2)", borderRadius: 10, fontSize: 15 }}>
                Mecz został odwołany, skład nie jest zbierany.
              </p>
            ) : (
              <div className="mtab">
                <PodzialDruzyn sklad={m.sklad} />
                <ListaSkladu mecz={m} etykieta="Lista zawodników" platnosci={przeszly} mvp={mvp} />
                <div className="leg" aria-hidden="true">
                  <span><i className="lg me" />Ty</span>
                  <span><i className="lg pl" />Zajęte miejsce</span>
                  <span><i className="lg free" />Wolne miejsce</span>
                  <span><i className="lg res" />Rezerwa</span>
                </div>
              </div>
            )}
            {przeszly && !m.odwolany ? <GlosowanieMvp idMeczu={m.id} wToku={wToku} onMvp={setMvp} onGlos={onGlosMvp} /> : null}
          </section>
        </div>
      </div>
    </div>
  )
}
