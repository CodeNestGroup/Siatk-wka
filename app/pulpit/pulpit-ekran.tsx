"use client"

/**
 * Pulpit zawodnika — ekran (nowy wygląd)
 *
 * Co to jest: zakładka „Mecze” z prototypu: karta „Najbliższy mecz” (tytuł, data, odliczanie, hala
 * z linkiem do map, składka, liczba miejsc, zapis/wypis, plik do kalendarza) ze składem na boisku
 * oraz „Terminarz” z zakładkami Kolejne / Rozegrane / Odwołane i wyborem okresu.
 * Eksportuje: PulpitEkran({ poczatkoweMecze, terazSerwera }).
 * Używany przez: app/pulpit/page.tsx (dane pierwszego widoku liczy serwer).
 * Uwagi:
 * - Zapis/wypis idzie do /api/mecze/[id]/zapis, który zwraca świeżą listę meczów — ekran nie
 *   zgaduje składu, tylko pokazuje to, co zapisała baza. Toast ma „Cofnij” (odwrotna operacja).
 * - Odliczanie liczy od czasu serwera (różnica zegarów), żeby źle ustawiony zegar w telefonie
 *   nie pokazywał bzdur. „Dziś/jutro” i zakresy terminarza liczone w strefie Europe/Warsaw.
 * - Jeszcze nie ma: szczegółów meczu po kliknięciu wiersza, płacenia („Zapłać”), zgłaszania
 *   nieobecności — wejdą w kolejnych krokach, dlatego tych przycisków tu nie ma.
 */
import { useEffect, useMemo, useRef, useState } from "react"
import { CalendarPlus, Check, ChevronDown, CircleAlert, Info, UserMinus, UserPlus } from "lucide-react"
import type { MeczPulpitu } from "@/lib/mecze"
import { SkladBoisko } from "@/components/vm/sklad-boisko"
import { useToast } from "@/components/vm/ui"

const MON = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"]
const MONG = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"]
const WD = ["Niedziela", "Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota"]
const WDS = ["nd", "pn", "wt", "śr", "czw", "pt", "sob"]
const ADJ = ["niedzielny", "poniedziałkowy", "wtorkowy", "środowy", "czwartkowy", "piątkowy", "sobotni"]

const pad2 = (n: number) => String(n).padStart(2, "0")
const dzienTyg = (iso: string) => new Date(iso + "T12:00:00").getDay()
const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00")
  d.setDate(d.getDate() + n)
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate())
}
const addM = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00")
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate())
}
const fmtD = (iso: string) => {
  const d = new Date(iso + "T12:00:00")
  return d.getDate() + "." + pad2(d.getMonth() + 1)
}
const dzisWarszawa = (ms: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date(ms))
const tytulMeczu = (m: MeczPulpitu) => m.tytul || "Mecz " + ADJ[dzienTyg(m.data)]
const godziny = (m: MeczPulpitu) => (m.start ? m.start + (m.koniec ? "–" + m.koniec : "") : "")
// Jak w prototypie: w karcie krótko „Hala ESCO”, pełna nazwa w podpowiedzi i w linku do map.
const krotkieMiejsce = (s: string) => (/esco/i.test(s) ? "Hala ESCO" : s.replace(/^Hala Sportowa /, "Hala "))
const mapy = (s: string) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s)
const zl = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","))

type Zakres = { id: "week" | "month" | "quarter" | "year"; n: string; s: string; d?: number; m?: number }
const ZAKRESY: Zakres[] = [
  { id: "week", n: "Tydzień", s: "tydzień", d: 7 },
  { id: "month", n: "Miesiąc", s: "miesiąc", m: 1 },
  { id: "quarter", n: "Kwartał", s: "kwartał", m: 3 },
  { id: "year", n: "Rok", s: "rok", m: 12 },
]
type Rodzaj = "next" | "past" | "cancel"

function plikIcs(m: MeczPulpitu) {
  const start = new Date(m.poczatekIso)
  const czas = m.start && m.koniec ? (Number(m.koniec.slice(0, 2)) * 60 + Number(m.koniec.slice(3))) - (Number(m.start.slice(0, 2)) * 60 + Number(m.start.slice(3))) : 120
  const koniec = new Date(start.getTime() + (czas > 0 ? czas : 120) * 60000)
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => "\\" + c)
  const tresc = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ESCO VolleyManager//PL", "BEGIN:VEVENT",
    `UID:${m.id}@volleymanager`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(koniec)}`,
    `SUMMARY:${esc(tytulMeczu(m))}`, `LOCATION:${esc(m.miejsce)}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n")
  const url = URL.createObjectURL(new Blob([tresc], { type: "text/calendar;charset=utf-8" }))
  const a = document.createElement("a")
  a.href = url
  a.download = `mecz-${m.data}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function PulpitEkran({ poczatkoweMecze, terazSerwera }: { poczatkoweMecze: MeczPulpitu[]; terazSerwera: string }) {
  const toast = useToast()
  const [mecze, setMecze] = useState(poczatkoweMecze)
  const [roznica, setRoznica] = useState(() => new Date(terazSerwera).getTime() - Date.now())
  const [teraz, setTeraz] = useState(() => Date.now() + roznica)
  const [trwa, setTrwa] = useState<string | null>(null)
  const [rodzaj, setRodzaj] = useState<Rodzaj>("next")
  const [zakres, setZakres] = useState<Zakres["id"]>("month")
  const [zakresOtwarty, setZakresOtwarty] = useState(false)
  const przyciskZakresu = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const t = window.setInterval(() => setTeraz(Date.now() + roznica), 1000)
    return () => window.clearInterval(t)
  }, [roznica])

  const DZIS = dzisWarszawa(teraz)
  const najblizszy = useMemo(() => mecze.find((m) => !m.odwolany && new Date(m.poczatekIso).getTime() > teraz) ?? null, [mecze, teraz])

  async function przelacz(m: MeczPulpitu, cofanie = false) {
    if (trwa) return
    const wypis = m.moj !== null
    setTrwa(m.id)
    try {
      const r = await fetch(`/api/mecze/${m.id}/zapis`, { method: wypis ? "DELETE" : "POST" })
      const dane = (await r.json().catch(() => null)) as { blad?: string; mecze?: MeczPulpitu[]; teraz?: string; wynik?: { miejsce?: "sklad" | "rezerwa"; zDepozytu?: boolean; zwrot?: boolean } } | null
      if (!r.ok || !dane?.mecze) {
        toast("err", dane?.blad ?? "Nie udało się zapisać zmiany. Spróbuj ponownie.")
        if (r.status === 401) window.location.assign("/logowanie?dalej=/pulpit")
        return
      }
      setMecze(dane.mecze)
      if (dane.teraz) setRoznica(new Date(dane.teraz).getTime() - Date.now())
      if (cofanie) return
      const po = dane.mecze.find((x) => x.id === m.id)
      const kiedy = fmtD(m.data)
      let tekst: string
      if (wypis) tekst = `Wypisanie z meczu ${kiedy} zostało zarejestrowane.` + (dane.wynik?.zwrot ? " Składka wróciła do depozytu." : "")
      else if (dane.wynik?.miejsce === "rezerwa") tekst = `Jesteś na rezerwie R${(po?.rezerwa.findIndex((z) => z.ja) ?? -1) + 1} meczu ${kiedy}.`
      else tekst = `Zapis na mecz ${kiedy} został przyjęty.` + (dane.wynik?.zDepozytu ? " Składkę pokrył depozyt." : "")
      const odwrotny = po
      toast("ok", tekst, odwrotny ? { cofnij: () => void przelacz(odwrotny, true) } : undefined)
    } catch {
      toast("err", "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.")
    } finally {
      setTrwa(null)
    }
  }

  // ── Terminarz ──
  const zk = ZAKRESY.find((z) => z.id === zakres) ?? ZAKRESY[1]
  const wPrzod = (z: Zakres) => (z.d ? addDays(DZIS, z.d) : addM(DZIS, z.m ?? 1))
  const wTyl = (z: Zakres) => (z.d ? addDays(DZIS, -z.d) : addM(DZIS, -(z.m ?? 1)))
  const czyPrzeszly = (m: MeczPulpitu) => new Date(m.poczatekIso).getTime() <= teraz
  const RODZAJE: { id: Rodzaj; l: string; e: string; od: string; do: string; f: (m: MeczPulpitu) => boolean }[] = [
    { id: "next", l: "Kolejne", e: "Brak meczów w wybranym okresie. Wybierz dłuższy zakres.", od: DZIS, do: wPrzod(zk), f: (m) => !m.odwolany && !czyPrzeszly(m) },
    { id: "past", l: "Rozegrane", e: "Brak rozegranych meczów w wybranym okresie.", od: wTyl(zk), do: DZIS, f: (m) => !m.odwolany && czyPrzeszly(m) },
    { id: "cancel", l: "Odwołane", e: "Brak odwołanych meczów w wybranym okresie.", od: wTyl(zk), do: wPrzod(zk), f: (m) => m.odwolany },
  ]
  const wZakresie = (x: (typeof RODZAJE)[number], m: MeczPulpitu) => x.f(m) && m.data >= x.od && m.data <= x.do
  const biezacy = RODZAJE.find((x) => x.id === rodzaj) ?? RODZAJE[0]
  const lista = mecze.filter((m) => wZakresie(biezacy, m)).sort((a, b) => (a.poczatekIso < b.poczatekIso ? -1 : 1))
  if (rodzaj === "past") lista.reverse()
  const fmtR = (iso: string) => {
    const d = new Date(iso + "T12:00:00")
    return d.getDate() + " " + MON[d.getMonth()] + (iso.slice(0, 4) !== DZIS.slice(0, 4) ? " " + iso.slice(0, 4) : "")
  }
  const naglowekZakresu = { next: "Pokaż mecze z najbliższego", past: "Pokaż mecze z ostatniego", cancel: "Pokaż odwołane z ostatniego i najbliższego" }[rodzaj]
  const zakresAB = (z: Zakres) => (rodzaj === "next" ? [DZIS, wPrzod(z)] : rodzaj === "past" ? [wTyl(z), DZIS] : [wTyl(z), wPrzod(z)])

  function zamknijZakres(wroc: boolean) {
    setZakresOtwarty(false)
    if (wroc) window.setTimeout(() => przyciskZakresu.current?.focus(), 0)
  }

  return (
    <>
      {najblizszy ? <KartaNajblizszego m={najblizszy} teraz={teraz} dzis={DZIS} trwa={trwa === najblizszy.id} onPrzelacz={() => void przelacz(najblizszy)} /> : <BrakNajblizszego />}

      <section id="terminarz" className="card" aria-labelledby="km" style={{ marginTop: 40, padding: 0, overflow: "hidden" }}>
        <div className="tmh">
          <h2 id="km" className="h2" style={{ fontSize: 28 }}>Terminarz</h2>
          <div className="tbar">
            <div role="tablist" aria-label="Rodzaj meczów" className="ttabs">
              {RODZAJE.map((x) => (
                <button key={x.id} type="button" role="tab" aria-selected={x.id === rodzaj} className={`ttab ${x.id === rodzaj ? "on" : ""}`} onClick={() => setRodzaj(x.id)}>
                  {x.l}<span className="sgn">{mecze.filter((m) => wZakresie(x, m)).length}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="tsc" style={{ minHeight: zakresOtwarty ? 300 : undefined }}>
          <div role="table" aria-label="Terminarz meczów" style={{ minWidth: 760 }}>
            <div role="row" className="tmr tmhd">
              <span role="columnheader" className="thd">
                <button
                  ref={przyciskZakresu}
                  type="button"
                  className="rsel"
                  aria-haspopup="true"
                  aria-expanded={zakresOtwarty}
                  aria-label={`Okres: ${zk.s}. Zmień okres`}
                  onClick={() => setZakresOtwarty((v) => !v)}
                >
                  Data<span className="rsv">· {zk.s}</span>
                  <ChevronDown className="i" aria-hidden="true" />
                </button>
                {zakresOtwarty ? (
                  <>
                    <button type="button" className="rngc" tabIndex={-1} aria-label="Zamknij wybór okresu" onClick={() => zamknijZakres(false)} />
                    <div className="rpop" role="group" aria-label={naglowekZakresu} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); zamknijZakres(true) } }}>
                      <p className="rpoh">{naglowekZakresu}</p>
                      {ZAKRESY.map((z, i) => {
                        const [a, b] = zakresAB(z)
                        return (
                          <button
                            key={z.id}
                            type="button"
                            className={`rpi ${z.id === zakres ? "on" : ""}`}
                            aria-pressed={z.id === zakres}
                            autoFocus={z.id === zakres || (i === 0 && !ZAKRESY.some((q) => q.id === zakres))}
                            onClick={() => { setZakres(z.id); zamknijZakres(true) }}
                          >
                            <span className="rpl">{z.n}</span>
                            <span className="rpd">{fmtR(a)} – {fmtR(b)}</span>
                            {z.id === zakres ? <Check className="i" aria-hidden="true" /> : null}
                          </button>
                        )
                      })}
                    </div>
                  </>
                ) : null}
              </span>
              <span role="columnheader">Tytuł</span>
              <span role="columnheader">Status</span>
              <span role="columnheader">Zapis</span>
            </div>
            {lista.map((m, i) => (
              <WierszTerminarza key={m.id} m={m} pierwszy={i === 0} przeszly={czyPrzeszly(m)} trwa={trwa === m.id} onPrzelacz={() => void przelacz(m)} />
            ))}
            {lista.length === 0 ? <p className="mut3" style={{ margin: 0, padding: "20px 24px" }}>{biezacy.e}</p> : null}
          </div>
        </div>
      </section>
    </>
  )
}

function KartaNajblizszego({ m, teraz, dzis, trwa, onPrzelacz }: { m: MeczPulpitu; teraz: number; dzis: string; trwa: boolean; onPrzelacz: () => void }) {
  const d = new Date(m.data + "T12:00:00")
  const dataDluga = WD[d.getDay()] + ", " + d.getDate() + " " + MONG[d.getMonth()]
  const przedrostek = m.data === dzis ? "Dziś, " : m.data === addDays(dzis, 1) ? "Jutro, " : ""
  const data = przedrostek ? przedrostek + dataDluga.charAt(0).toLowerCase() + dataDluga.slice(1).replace(",", "") : dataDluga
  const zostalo = Math.max(0, new Date(m.poczatekIso).getTime() - teraz)
  const h = Math.floor(zostalo / 3600000)
  const min = Math.floor((zostalo % 3600000) / 60000)
  const s = Math.floor((zostalo % 60000) / 1000)
  const moj = m.moj !== null
  const pelny = m.sklad.length >= m.pojemnosc
  const tglTxt = moj ? "Wypisz się" : pelny ? "Zapisz się na rezerwę" : "Zapisz się"
  const krotkie = krotkieMiejsce(m.miejsce)

  return (
    <section id="najblizszy" className="hcard" aria-labelledby="nm">
      <div className="tkc">
        <div className="tk">
          <p className="tkl">Najbliższy mecz</p>
          <h2 id="nm" className="tkh">{tytulMeczu(m)}</h2>
          <p className="tkd"><span>{data}</span>{godziny(m) ? <span className="tm">{godziny(m)}</span> : null}</p>
          <div className="tkcd" role="timer" aria-label={`Do meczu ${h} godz. ${min} min`}>
            <span className="mut3" style={{ fontSize: 13, marginRight: 4 }}>Do meczu</span>
            <span className="cdb"><span className="num">{h}</span><span className="cdl">godz.</span></span>
            <span className="cdb"><span className="num">{pad2(min)}</span><span className="cdl">min</span></span>
            <span className="cdb" aria-hidden="true"><span className="num">{pad2(s)}</span><span className="cdl">sek.</span></span>
          </div>
        </div>
        <dl className="hdl">
          <div className="hdc lnk">
            <dt>Gdzie</dt>
            <dd className="num big txt" title={m.miejsce}>
              <a className="hdla" href={mapy(m.miejsce)} target="_blank" rel="noopener noreferrer" aria-label={`${m.miejsce}. Otwiera Mapy Google w nowej karcie.`}>{krotkie}</a>
            </dd>
            <dd className="sub">Kliknij, aby przejść do map</dd>
          </div>
          <div className="hdc">
            <dt>Składka</dt>
            <dd className="num big">{zl(m.skladka)}<span className="unit">zł</span></dd>
            <dd className="sub">za mecz</dd>
          </div>
          <div className="hdc">
            <dt>Ilość miejsc</dt>
            <dd className="num big">{m.sklad.length}<span className="unit">/{m.pojemnosc}</span></dd>
            <dd className="sub">{m.rezerwa.length ? `Rezerwa: ${m.rezerwa.length}` : "Bez rezerwy"}</dd>
          </div>
        </dl>
        <div className="tkb">
          <p className="mut3" style={{ margin: 0, fontSize: 14, display: "flex", alignItems: "center", gap: 8 }}>
            <Info className="i" aria-hidden="true" />Zapis i wypisanie możliwe do rozpoczęcia meczu.
          </p>
          <div className="hact">
            <button type="button" className={`tgl ${moj ? "tgl-out" : "tgl-in"}`} onClick={onPrzelacz} disabled={trwa} aria-live="polite">
              {moj ? <UserMinus className="i i18" aria-hidden="true" /> : <UserPlus className="i i18" aria-hidden="true" />}
              <span>{trwa ? "Zapisywanie…" : tglTxt}</span>
            </button>
            <button type="button" className="b2" onClick={() => plikIcs(m)}>
              <CalendarPlus className="i" aria-hidden="true" />Do kalendarza
            </button>
          </div>
        </div>
      </div>
      <SkladBoisko mecz={m} />
    </section>
  )
}

function BrakNajblizszego() {
  return (
    <section className="hcard" aria-labelledby="nm" style={{ padding: "40px 48px" }}>
      <div className="tk" style={{ gap: 0 }}>
        <p className="tkl">Najbliższy mecz</p>
        <h2 id="nm" className="tkh">Brak zaplanowanych meczów</h2>
        <p className="mut" style={{ margin: "12px 0 0" }}>Gdy administrator doda kolejny termin, pojawi się tutaj razem ze składem.</p>
      </div>
    </section>
  )
}

function WierszTerminarza({ m, pierwszy, przeszly, trwa, onPrzelacz }: { m: MeczPulpitu; pierwszy: boolean; przeszly: boolean; trwa: boolean; onPrzelacz: () => void }) {
  const w = dzienTyg(m.data)
  const d = new Date(m.data + "T12:00:00")
  const moj = m.moj !== null
  const wSkladzie = m.sklad.find((z) => z.ja)
  let odznaka: [string, string, "ok" | "alert" | null]
  if (m.odwolany) odznaka = ["Odwołany", "bd-off", null]
  else if (przeszly) odznaka = !wSkladzie ? ["Nieobecność", "bd-abs", null] : wSkladzie.zaplacone ? ["Opłacone", "bd-paid", "ok"] : ["Do zapłaty", "bd-due", "alert"]
  else if (m.moj === "sklad") odznaka = ["Zapisany", "bd-in", "ok"]
  else if (m.moj === "rezerwa") odznaka = ["Rezerwa R" + (m.rezerwa.findIndex((z) => z.ja) + 1), "bd-res", null]
  else odznaka = ["Niezapisany", "bd-none", null]
  const mozna = !m.odwolany && !przeszly && !m.rozliczony
  const tglTxt = moj ? "Wypisz się" : m.sklad.length >= m.pojemnosc ? "Zapisz się na rezerwę" : "Zapisz się"
  const dl = WD[w] + " " + fmtD(m.data)

  return (
    <div role="row" className={`tmr ${m.odwolany ? "cx" : "rowc"}`} style={{ borderTop: pierwszy ? "0" : "1px solid var(--ln)" }}>
      <span role="cell" className="tmd">
        <span className="tmdn">{d.getDate()}</span>
        <span className="tmdw">{WDS[w]}<br />{MON[d.getMonth()]}</span>
      </span>
      <span role="cell" style={{ minWidth: 0 }}>
        <span className={`ell tmt ${m.tytul ? "" : "auto"}`}>{tytulMeczu(m)}</span>
        <span className="ell mut3" style={{ fontSize: 13 }}>{godziny(m)}</span>
      </span>
      <span role="cell">
        <span className={`bd ${odznaka[1]}`}>
          {odznaka[2] === "ok" ? <Check className="i" aria-hidden="true" /> : odznaka[2] === "alert" ? <CircleAlert className="i" aria-hidden="true" /> : null}
          {odznaka[0]}
        </span>
      </span>
      <span role="cell" className="za">
        {mozna ? (
          <button type="button" className={`tgl sm ${moj ? "tgl-out" : "tgl-in"}`} onClick={onPrzelacz} disabled={trwa} aria-label={`${tglTxt}: ${dl}`}>
            {trwa ? "…" : tglTxt}
          </button>
        ) : m.odwolany ? (
          <button type="button" className="tgl sm dis" disabled aria-label="Mecz odwołany, zapis jest niedostępny"><span>Zapisz się</span></button>
        ) : (
          <span className="mut3">—</span>
        )}
      </span>
    </div>
  )
}
