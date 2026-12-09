/**
 * PulpitAdminaEkran — treść pulpitu admina (/admin)
 *
 * Co to jest: najbliższy mecz ze składem i rezerwą oraz sześć widżetów (konta do akceptacji,
 * najnowsze ogłoszenie, do rozliczenia, zapisy na kolejne mecze, stan kasy, sezon) — 1:1
 * z prototypu Claude Design (Admin.dc.html, zakładka „Pulpit”).
 * Eksportuje: PulpitAdminaEkran. Props: `dane` (PulpitAdmina z lib/admin.ts).
 * Używany przez: app/admin/page.tsx.
 * Uwagi:
 * - Bez stanu i efektów — komponent serwerowy, cała treść liczy się na serwerze.
 * - Widżet staje się linkiem („Przejdź do…”) dopiero, gdy jego ekran admina istnieje;
 *   do tego czasu jest samą kartą z informacją (decyzja: brakujące sekcje ukryte).
 *   „Do rozliczenia” i „Zapisy…” prowadzą na /admin/mecze (rozliczenie jest na ekranie Meczów),
 *   „Edytuj mecz” otwiera najbliższy mecz od razu w edycji.
 * - Daty z bazy (ISO) pokazujemy w strefie Europe/Warsaw, niezależnie od strefy serwera.
 */
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Awatar } from "@/components/vm/ui"
import { MONG, WD, WDS, dzienTyg, fmtD, krotkieMiejsce, zl } from "@/components/vm/mecz-format"
import type { PulpitAdmina } from "@/lib/admin"

const plural = (n: number, one: string, few: string, many: string) => {
  if (n === 1) return one
  const d = n % 10, s = n % 100
  return d >= 2 && d <= 4 && (s < 12 || s > 14) ? few : many
}
const kwota = (n: number) => (n < 0 ? "−" : "") + zl(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " zł"
const dlong = (iso: string) => { const d = new Date(iso + "T12:00:00"); return WD[d.getDay()] + ", " + d.getDate() + " " + MONG[d.getMonth()] }
const dfull = (iso: string) => { const d = new Date(iso + "T12:00:00"); return d.getDate() + " " + MONG[d.getMonth()] + " " + d.getFullYear() }
const MIESIAC_MIEJSCOWNIK = ["styczniu", "lutym", "marcu", "kwietniu", "maju", "czerwcu", "lipcu", "sierpniu", "wrześniu", "październiku", "listopadzie", "grudniu"]
// „10.12, 07:55” — format z prototypu, w czasie polskim.
const kiedy = (iso: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", day: "numeric", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return `${p.day}.${p.month}, ${p.hour}:${p.minute}`
}

type Widzet = { k: string; n: number; t: string; linie: { a: string; b: string }[]; href?: string; dalej?: string }

export function PulpitAdminaEkran({ dane }: { dane: PulpitAdmina }) {
  const { nadchodzace, doRozliczenia, oczekujacy, ogloszenie, kasa, sezon } = dane
  const nx = nadchodzace[0]
  const pend = oczekujacy.length, due = doRozliczenia.length

  const widzety: Widzet[] = [
    { k: "Konta do akceptacji", n: pend, t: pend ? pend + " " + plural(pend, "osoba czeka", "osoby czekają", "osób czeka") : "Nikt nie czeka", linie: oczekujacy.slice(0, 3).map((o) => ({ a: o.nazwa, b: kiedy(o.od) })), href: pend ? "/admin/zawodnicy?widok=pend" : "/admin/zawodnicy", dalej: pend ? "Przejdź do akceptacji" : "Zobacz zawodników" },
    {
      k: "Najnowsze ogłoszenie", n: 0, t: ogloszenie ? ogloszenie.tytul : "Brak ogłoszeń",
      linie: ogloszenie
        ? [{ a: ogloszenie.komentarze + " " + plural(ogloszenie.komentarze, "komentarz", "komentarze", "komentarzy"), b: kiedy(ogloszenie.od) }].concat(ogloszenie.ostatni ? [{ a: ogloszenie.ostatni.autor + ": " + ogloszenie.ostatni.tresc, b: kiedy(ogloszenie.ostatni.od) }] : [])
        : [],
      href: ogloszenie ? "/admin/ogloszenia?og=" + ogloszenie.id : "/admin/ogloszenia", dalej: ogloszenie ? "Otwórz ogłoszenie" : "Przejdź do ogłoszeń",
    },
    { k: "Do rozliczenia", n: due, t: due ? due + " " + plural(due, "mecz czeka", "mecze czekają", "meczów czeka") + " na rozliczenie" : "Wszystko rozliczone", linie: doRozliczenia.slice(0, 3).map((m) => ({ a: "Mecz " + fmtD(m.data), b: m.zalegle + " " + plural(m.zalegle, "zaległa składka", "zaległe składki", "zaległych składek") })), href: "/admin/mecze?filtr=due", dalej: "Przejdź do meczów" },
    { k: "Zapisy na kolejne mecze", n: 0, t: nadchodzace.length + " " + plural(nadchodzace.length, "mecz w planie", "mecze w planie", "meczów w planie"), linie: nadchodzace.slice(0, 3).map((m) => ({ a: WDS[dzienTyg(m.data)] + " " + fmtD(m.data) + (m.tytul ? ", " + m.tytul : ""), b: m.sklad.length + "/" + m.pojemnosc + (m.rezerwa.length ? " + " + m.rezerwa.length : "") })), href: "/admin/mecze?filtr=up", dalej: "Przejdź do meczów" },
    { k: "Stan kasy", n: 0, t: kwota(kasa.saldo), linie: [{ a: "Wpływy w " + MIESIAC_MIEJSCOWNIK[kasa.miesiac], b: kwota(kasa.wplywy) }, { a: "Wydatki w " + MIESIAC_MIEJSCOWNIK[kasa.miesiac], b: kwota(-kasa.wydatki) }], href: "/admin/finanse", dalej: "Przejdź do finansów" },
    { k: "Sezon", n: 0, t: sezon ? sezon.nazwa : "Brak aktywnego sezonu", linie: sezon ? [{ a: "Rozegrane mecze", b: String(sezon.rozegrane) }].concat(sezon.od ? [{ a: "Trwa od", b: dfull(sezon.od) }] : []) : [], href: "/admin/sezon", dalej: "Przejdź do sezonu" },
  ]

  return (
    <>
      <h1 className="sr">Panel admina: Pulpit</h1>
      {nx ? (
        <section className="hc" aria-labelledby="puh">
          <div className="hcl">
            <div className="tk">
              <p className="tkl">Najbliższy mecz</p>
              <h2 id="puh" className="tkh">{nx.tytul || dlong(nx.data)}</h2>
              <p className="tkd">
                {nx.tytul ? <span>{dlong(nx.data)}</span> : null}
                {nx.start ? <span className="tm">{nx.start + (nx.koniec ? "–" + nx.koniec : "")}</span> : null}
              </p>
            </div>
            <dl className="hdl">
              <div className="hdc"><dt>Gdzie</dt><dd className="num big txt" title={nx.miejsce}>{krotkieMiejsce(nx.miejsce)}</dd><dd className="sub">{nx.miejsce}</dd></div>
              <div className="hdc"><dt>Składka</dt><dd className="num big">{zl(nx.skladka)}<span className="unit">zł</span></dd><dd className="sub">za mecz</dd></div>
              <div className="hdc"><dt>Zapisani</dt><dd className="num big">{nx.sklad.length}<span className="unit">/{nx.pojemnosc}</span></dd><dd className="sub">{nx.rezerwa.length ? "Rezerwa: " + nx.rezerwa.length : "Bez rezerwy"}</dd></div>
            </dl>
            <div><Link className="b1" href={`/admin/mecze?mecz=${nx.id}&edycja=1`}>Edytuj mecz<span className="bw"><ArrowRight className="i" aria-hidden="true" /></span></Link></div>
          </div>
          <div className="hcr">
            <div className="rth"><h3 className="h3">Skład</h3><span className="num">{nx.sklad.length}<span className="mut3">/{nx.pojemnosc}</span></span></div>
            <div className={`rlist ${nx.sklad.length + nx.rezerwa.length > 8 ? "rl2" : ""}`} role="list" aria-label="Skład najbliższego meczu">
              {nx.sklad.map((z, i) => (
                <div role="listitem" className="trw" key={z.id}><span className="tno">{i + 1}</span><Awatar nazwa={z.nazwa} rozmiar="sm" /><span className="trn"><b>{z.nazwa}</b></span></div>
              ))}
              {nx.sklad.length === 0 ? <p className="mut3" style={{ margin: 0, fontSize: 14 }}>Nikt się jeszcze nie zapisał.</p> : null}
              {nx.rezerwa.length ? <div role="listitem" className="trw hd"><span className="rsh">Rezerwa</span><span className="rshn">{nx.rezerwa.length}</span></div> : null}
              {nx.rezerwa.map((z, i) => (
                <div role="listitem" className="trw res" key={z.id}><span className="tno res">R{i + 1}</span><Awatar nazwa={z.nazwa} rozmiar="sm" /><span className="trn"><b>{z.nazwa}</b></span></div>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="hcard" aria-labelledby="puh" style={{ padding: "40px 48px" }}>
          <div className="tk" style={{ gap: 0 }}>
            <p className="tkl">Najbliższy mecz</p>
            <h2 id="puh" className="tkh">Brak zaplanowanych meczów</h2>
          </div>
        </section>
      )}

      <div className="wg">
        {widzety.map((w) => {
          const tresc = (
            <>
              <span className="wh"><span className="lbl">{w.k}</span>{w.n > 0 ? <span className="cnt">{w.n}</span> : null}</span>
              <span className="wt">{w.t}</span>
              <span className="wls">
                {w.linie.map((l, i) => <span className="wl" key={i}><span className="wl1" title={l.a}>{l.a}</span><span className="wl2">{l.b}</span></span>)}
              </span>
              {w.href ? <span className="wgo">{w.dalej}<ArrowRight className="i" aria-hidden="true" /></span> : null}
            </>
          )
          return w.href
            ? <Link key={w.k} href={w.href} className="card wdg">{tresc}</Link>
            : <div key={w.k} className="card wdg">{tresc}</div>
        })}
      </div>
    </>
  )
}
