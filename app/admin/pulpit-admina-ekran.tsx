/**
 * PulpitAdminaEkran — treść pulpitu admina (/admin)
 *
 * Co to jest: „Do zrobienia” (brak graczy na najbliższe dni, mecze do rozliczenia, zgłoszone wpłaty, konta do akceptacji,
 * zaległe składki), obok najbliższy mecz z miejscami w składzie, niżej mniejsze karty „na bieżąco”
 * (kolejne mecze, stan kasy, najnowsze ogłoszenie, sezon).
 * Eksportuje: PulpitAdminaEkran. Props: `dane` (PulpitAdmina z lib/admin.ts).
 * Używany przez: app/admin/page.tsx.
 * Uwagi:
 * - Bez stanu i efektów — komponent serwerowy, cała treść liczy się na serwerze
 *   (nazwiska rozwija zwykłe <details>).
 * - Cały wiersz „Do zrobienia” jest linkiem: przycisk z prawej tylko mówi, co się stanie.
 * - Kolor zawsze coś znaczy: czerwony = pieniądze do zebrania, pomarańczowy = brakuje graczy,
 *   żółte pole = zajęte miejsce, zielony = załatwione. Bez osobnych kolorów dla działów
 *   (decyzja Mateusza z 2026-12-22).
 * - „Zarządzaj składem” otwiera mecz na zakładce ze składem, „Edytuj mecz” od razu formularz.
 * - Daty z bazy (ISO) pokazujemy w strefie Europe/Warsaw, niezależnie od strefy serwera.
 */
import Link from "next/link"
import { ArrowRight, ChevronDown } from "lucide-react"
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

// „Rozlicz mecz z soboty”, „na sobotę” — indeks jak w dzienTyg (0 = niedziela).
const Z_DNIA = ["z\u00a0niedzieli", "z\u00a0poniedziałku", "z\u00a0wtorku", "ze\u00a0środy", "z\u00a0czwartku", "z\u00a0piątku", "z\u00a0soboty"]
const NA_DZIEN = ["niedzielę", "poniedziałek", "wtorek", "środę", "czwartek", "piątek", "sobotę"]
const MIES_SKROT = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"]
const dzisWarszawa = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date())
const zaIleDni = (iso: string, dzis: string) => Math.round((Date.parse(iso) - Date.parse(dzis)) / 86_400_000)
const zaDni = (n: number) => (n <= 0 ? "dziś" : n === 1 ? "jutro" : `za ${n} dni`)

type Zadanie = { k: string; n: number; j: string; ton?: "bad" | "wait"; t: string; d: string; ok?: boolean; href: string; przycisk: string }
const MAX_MECZOW = 3
const DNI_NA_UZUPELNIENIE = 3 // wcześniej wolne miejsca to nic pilnego — zapisy jeszcze trwają

export function PulpitAdminaEkran({ dane }: { dane: PulpitAdmina }) {
  const { nadchodzace, doRozliczenia, zalegleSkladki, zgloszoneWplaty, oczekujacy, ogloszenie, kasa, sezon } = dane
  const nx = nadchodzace[0], kolejne = nadchodzace.slice(1, 4)
  const dzis = dzisWarszawa()
  const pend = oczekujacy.length, due = doRozliczenia.length
  const rok = (iso: string) => (iso.slice(0, 4) !== dzis.slice(0, 4) ? " (" + iso.slice(0, 4) + ")" : "")
  const niepelne = nadchodzace.filter((m) => m.sklad.length < m.pojemnosc && zaIleDni(m.data, dzis) <= DNI_NA_UZUPELNIENIE)

  const zadania: Zadanie[] = [
    ...niepelne.map((m) => {
      const brak = m.pojemnosc - m.sklad.length, dni = zaIleDni(m.data, dzis)
      return {
        k: "b" + m.id, n: brak, j: plural(brak, "osoba", "osoby", "osób"), ton: "wait" as const,
        t: `Brakuje graczy na\u00a0${dni <= 1 ? zaDni(dni) : NA_DZIEN[dzienTyg(m.data)]}`,
        d: `Zapisani: ${m.sklad.length} z ${m.pojemnosc}` + (m.start ? `, początek o ${m.start}` : ""),
        href: `/admin/mecze?mecz=${m.id}&filtr=up`, przycisk: "Uzupełnij",
      }
    }),
    ...doRozliczenia.slice(0, MAX_MECZOW).map((m) => ({
      k: "m" + m.id, n: Number(m.data.slice(8)), j: MIES_SKROT[Number(m.data.slice(5, 7)) - 1], ton: "bad" as const,
      t: "Rozlicz mecz " + Z_DNIA[dzienTyg(m.data)] + rok(m.data),
      d: m.zalegle ? m.zalegle + " " + plural(m.zalegle, "osoba nie zapłaciła", "osoby nie zapłaciły", "osób nie zapłaciło") : "Wszyscy zapłacili",
      ok: !m.zalegle, href: `/admin/mecze?mecz=${m.id}&filtr=due`, przycisk: "Rozlicz",
    })),
    ...(due > MAX_MECZOW ? [{ k: "mx", n: due - MAX_MECZOW, j: plural(due - MAX_MECZOW, "mecz", "mecze", "meczów"), ton: "bad" as const, t: "Kolejne mecze do rozliczenia", d: "Pełna lista jest w Meczach", href: "/admin/mecze?filtr=due", przycisk: "Pokaż" }] : []),
    ...(zgloszoneWplaty ? [{ k: "w", n: zgloszoneWplaty, j: plural(zgloszoneWplaty, "wpłata", "wpłaty", "wpłat"), t: "Potwierdź " + plural(zgloszoneWplaty, "zgłoszoną wpłatę", "zgłoszone wpłaty", "zgłoszone wpłaty"), d: "Zawodnicy oznaczyli je jako wysłane", href: "/admin/finanse", przycisk: "Sprawdź" }] : []),
    ...(pend ? [{ k: "p", n: pend, j: plural(pend, "konto", "konta", "kont"), t: "Zaakceptuj " + plural(pend, "nowe konto", "nowe konta", "nowe konta"), d: oczekujacy.slice(0, 3).map((o) => o.nazwa).join(", ") + (pend > 3 ? "…" : ""), href: "/admin/zawodnicy?widok=pend", przycisk: "Sprawdź" }] : []),
    ...(zalegleSkladki ? [{ k: "z", n: zalegleSkladki, j: plural(zalegleSkladki, "wpłata", "wpłaty", "wpłat"), ton: "bad" as const, t: "Zaległe składki", d: "Potwierdź wpłaty albo wyślij przypomnienie", href: "/admin/finanse", przycisk: "Otwórz" }] : []),
  ]
  const ile = niepelne.length + due + (zgloszoneWplaty ? 1 : 0) + (pend ? 1 : 0) + (zalegleSkladki ? 1 : 0)

  return (
    <>
      <h1 className="sr">Panel admina: Pulpit</h1>
      <div className="pa-gora">
        <section className="card pa-zad" aria-labelledby="pa-zad-h">
          <div className="pa-nag"><h2 id="pa-zad-h" className="h2 sm">Do zrobienia</h2>{ile ? <span className="mut3">{ile} {plural(ile, "sprawa", "sprawy", "spraw")}</span> : null}</div>
          {zadania.length ? (
            <ul>
              {zadania.map((z) => (
                <li key={z.k}>
                  <Link className="pa-wiersz" href={z.href}>
                    <span className="pa-ile" data-ton={z.ton}><b className="num">{z.n}</b><small>{z.j}</small></span>
                    <span className="pa-opis"><b>{z.t}</b><small className={z.ok ? "ok" : undefined}>{z.d}</small></span>
                    <span className="b2 sm">{z.przycisk}<ArrowRight className="i" aria-hidden="true" /></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="pa-gotowe">
              <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" /><path d="M14.5 24.5l6.5 6.5 13-14" /></svg>
              <p><b>Wszystko załatwione</b><span>Nic nie czeka na Twoją decyzję.</span></p>
            </div>
          )}
        </section>

        <section className="card pa-mecz" aria-labelledby="pa-mecz-h">
          {nx ? <NajblizszyMecz m={nx} za={zaDni(zaIleDni(nx.data, dzis))} /> : (
            <>
              <p className="tkl">Najbliższy mecz</p>
              <h2 id="pa-mecz-h" className="pa-kiedy">Brak zaplanowanych meczów</h2>
              <p className="pa-gdzie">Dodaj termin, żeby zawodnicy mogli się zapisać.</p>
              <div className="pa-akcje"><Link className="b1" href="/admin/mecze">Przejdź do meczów<span className="bw"><ArrowRight className="i" aria-hidden="true" /></span></Link></div>
            </>
          )}
        </section>
      </div>

      <div className="pa-karty">
        <Karta href="/admin/mecze?filtr=up" nazwa="Kolejne mecze">
          {kolejne.length ? kolejne.map((m) => (
            <span className="pa-zapisy" key={m.id}>
              <span>{WDS[dzienTyg(m.data)]} {fmtD(m.data)}</span>
              <span className="pa-pasek" aria-hidden="true"><i style={{ width: Math.min(100, (m.sklad.length / Math.max(1, m.pojemnosc)) * 100) + "%" }} /></span>
              <span className="tn">{m.sklad.length}/{m.pojemnosc}</span>
            </span>
          )) : <span className="mut3">Nie ma więcej terminów.</span>}
        </Karta>
        <Karta href="/admin/finanse" nazwa="Stan kasy" tytul={kwota(kasa.saldo)}>
          <Linia a={"Wpływy w " + MIESIAC_MIEJSCOWNIK[kasa.miesiac]} b={(kasa.wplywy > 0 ? "+" : "") + kwota(kasa.wplywy)} ton={kasa.wplywy > 0 ? "ok" : undefined} />
          <Linia a={"Wydatki w " + MIESIAC_MIEJSCOWNIK[kasa.miesiac]} b={kwota(-kasa.wydatki)} />
        </Karta>
        <Karta href={ogloszenie ? "/admin/ogloszenia?og=" + ogloszenie.id : "/admin/ogloszenia"} nazwa="Najnowsze ogłoszenie" tytul={ogloszenie ? ogloszenie.tytul : "Brak ogłoszeń"}>
          {ogloszenie ? <Linia a={ogloszenie.komentarze + " " + plural(ogloszenie.komentarze, "komentarz", "komentarze", "komentarzy")} b={kiedy(ogloszenie.od)} /> : null}
          {ogloszenie?.ostatni ? <Linia a={ogloszenie.ostatni.autor + ": " + ogloszenie.ostatni.tresc} b={kiedy(ogloszenie.ostatni.od)} /> : null}
        </Karta>
        <Karta href="/admin/sezon" nazwa="Sezon" tytul={sezon ? sezon.nazwa : "Brak aktywnego sezonu"}>
          {sezon ? <Linia a="Rozegrane mecze" b={String(sezon.rozegrane)} /> : null}
          {sezon?.od ? <Linia a="Trwa od" b={dfull(sezon.od)} /> : null}
        </Karta>
      </div>
    </>
  )
}

function NajblizszyMecz({ m, za }: { m: PulpitAdmina["nadchodzace"][number]; za: string }) {
  const wolne = Math.max(0, m.pojemnosc - m.sklad.length)
  const godziny = m.start ? m.start + (m.koniec ? "–" + m.koniec : "") : ""
  return (
    <>
      <p className="tkl">Najbliższy mecz <span>{za}</span></p>
      <h2 id="pa-mecz-h" className="pa-kiedy">{m.tytul || dlong(m.data)}</h2>
      <p className="pa-gdzie" title={m.miejsce}>{[m.tytul ? dlong(m.data) : "", godziny, krotkieMiejsce(m.miejsce), zl(m.skladka) + " zł"].filter(Boolean).join(" · ")}</p>
      <div className="pa-stan">
        <span className="num">{m.sklad.length}<small>/{m.pojemnosc}</small></span>
        <b data-ton={wolne ? "wait" : "ok"}>{wolne ? `Brakuje ${wolne} ${plural(wolne, "osoby", "osób", "osób")}` : "Komplet"}</b>
        {m.rezerwa.length ? <span className="pa-rez">Rezerwa: {m.rezerwa.length}</span> : null}
      </div>
      {/* Miejsca w składzie: żółte = zajęte, puste = wolne. Dla czytnika to samo mówi tekst wyżej i lista nazwisk. */}
      <div className="pa-miejsca" aria-hidden="true">
        {Array.from({ length: m.pojemnosc }, (_, i) => {
          const z = m.sklad[i]
          return z
            ? <span key={i} className="zaj" title={z.nazwa} style={{ animationDelay: Math.min(i, 11) * 25 + "ms" }}><Awatar nazwa={z.nazwa} rozmiar="sm" /></span>
            : <span key={i} />
        })}
      </div>
      {m.sklad.length ? (
        <details className="pa-nazwiska">
          <summary><ChevronDown className="i" aria-hidden="true" />Lista nazwisk</summary>
          <ol>{m.sklad.map((z) => <li key={z.id}>{z.nazwa}</li>)}</ol>
          {m.rezerwa.length ? <><p className="pa-rez">Rezerwa</p><ol>{m.rezerwa.map((z) => <li key={z.id}>{z.nazwa}</li>)}</ol></> : null}
        </details>
      ) : null}
      <div className="pa-akcje">
        <Link className="b1" href={`/admin/mecze?mecz=${m.id}&filtr=up`}>Zarządzaj składem<span className="bw"><ArrowRight className="i" aria-hidden="true" /></span></Link>
        <Link className="b2" href={`/admin/mecze?mecz=${m.id}&edycja=1`}>Edytuj mecz</Link>
      </div>
    </>
  )
}

function Karta({ href, nazwa, tytul, children }: { href: string; nazwa: string; tytul?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="card pa-karta">
      <span className="pa-knag">{nazwa}<ArrowRight className="i" aria-hidden="true" /></span>
      {tytul ? <span className="pa-ktyt">{tytul}</span> : null}
      {children}
    </Link>
  )
}

function Linia({ a, b, ton }: { a: string; b: string; ton?: "ok" }) {
  return <span className="pa-linia"><span title={a}>{a}</span><span data-ton={ton}>{b}</span></span>
}
