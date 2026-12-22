/**
 * Co to jest: publiczna strona prezentująca VolleyManager organizatorom (sprzedażowa).
 * Eksportuje: stronę i metadane. Używany przez: App Router, przekierowanie z /.
 * Uwagi:
 * - Bez sesji. Przykładowy mecz wypada w najbliższy piątek według czasu warszawskiego.
 *   Z bazy tylko najbliższy mecz do biletu w sekcji #zawodnik (lib/oferta-mecz.ts, zawodnicy
 *   jako inicjały). Bez meczu pokazujemy komunikat. Demo zawsze korzysta z przykładu.
 * - AktywnaSekcja obserwuje sekcje [data-sekcja] i steruje wyglądem nagłówka.
 * - Otwarcie (#start) to komponent Wejscie: hasło i okno, w którym same wpisują się problemy organizatora.
 * - Cała strona to jedno niebo od świtu do zmierzchu. Zmianę koloru między sekcjami zasłaniają pasma <Chmury>.
 * - data-wejdz oznacza elementy, które wchodzą przy przewijaniu (AktywnaSekcja).
 * - Style w ./strona.css (klasy os-*; .of-* to klocki pokazu zapisu i ramka telefonu).
 */
import type { CSSProperties } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight, MapPin, Wallet } from "lucide-react"
import { EscoLogo } from "@/components/vm/esco-logo"
import { AktywnaSekcja } from "@/components/vm/oferta/aktywna-sekcja"
import { godziny, zl } from "@/components/vm/mecz-format"
import { ADRES_APK } from "@/lib/adres-apk"
import type { MeczPulpitu } from "@/lib/mecze"
import { pobierzNajblizszyMeczPubliczny } from "@/lib/oferta-mecz"
import { PokazZapisu } from "@/components/vm/oferta/pokaz-zapisu"
import { APLIKACJA, CENA_OD, CZAS_ODPOWIEDZI, PYTANIA } from "@/components/vm/oferta/ekrany-oferty"
import { PokazPrzewijany } from "@/components/vm/oferta/pokaz-przewijany"
import { Telefon3D } from "@/components/vm/oferta/telefon-3d"
import { KreatorPokaz } from "@/components/vm/oferta/kreator-pokaz"
import { Slowa } from "@/components/vm/oferta/slowa"
import { Wejscie } from "@/components/vm/oferta/wejscie"
import { Chmury, Gwiazdy, Obloki } from "@/components/vm/oferta/chmury"
import { Zapytanie } from "@/components/vm/oferta/zapytanie"
import { Zeszyt } from "@/components/vm/oferta/zeszyt"
import { ZNACZEK } from "@/components/vm/oferta/znaki"
import "./strona.css"

export const metadata: Metadata = {
  title: "ESCO VolleyManager | Zapisy i składki na siatkówkę",
  description:
    "Aplikacja dla organizatorów amatorskiej siatkówki: zawodnicy sami zapisują się na mecze, rezerwa wchodzi na zwolnione miejsca, a składki i ogłoszenia są w jednym miejscu.",
}

// Strona jest statyczna, ale bilet pokazuje prawdziwy najbliższy mecz: Next odświeża ją w tle najwyżej
// raz na minutę (ISR), więc ruch na stronie nie obciąża bazy, a liczba zapisanych jest prawie bieżąca.
export const revalidate = 60

const OFERTA = [
  ["Konfiguracja grupy", "i panelu organizatora"],
  ["Pomoc na start", "przy pierwszych zapisach"],
  ["Aplikacja", "dla wszystkich zawodników"],
  ["Wsparcie", "przy kolejnych meczach"],
]

// W te dni hala jest zamknięta, więc przykładowy mecz przeskakuje na następny piątek.
const swieto = (d: Date) => /-(12-(24|25|26|31)|01-0[16])$/.test(d.toISOString().slice(0, 10))

function przykladowyMecz(teraz: Date) {
  const koniec = "21:00"
  const timeZone = "Europe/Warsaw"
  const czesci = new Intl.DateTimeFormat("pl-PL", {
    timeZone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23",
  }).formatToParts(teraz)
  const liczba = (typ: Intl.DateTimeFormatPartTypes) => Number(czesci.find(c => c.type === typ)?.value)

  // Liczymy dni kalendarzowe w UTC, żeby zmiana czasu nie przesunęła daty. Południe UTC w Warszawie
  // zawsze wypada tego samego dnia.
  const piatek = new Date(Date.UTC(liczba("year"), liczba("month") - 1, liczba("day"), 12))
  const dni = (5 - piatek.getUTCDay() + 7) % 7
  piatek.setUTCDate(piatek.getUTCDate() + (dni === 0 && liczba("hour") >= Number(koniec.slice(0, 2)) ? 7 : dni))
  while (swieto(piatek)) piatek.setUTCDate(piatek.getUTCDate() + 7)
  const opis = new Intl.DateTimeFormat("pl-PL", {
    timeZone, weekday: "long", day: "numeric", month: "long",
  }).format(piatek)
  return {
    data: piatek.toISOString().slice(0, 10), opis: opis[0].toUpperCase() + opis.slice(1),
    start: "19:00", koniec, miejsce: "Hala Parkowa", skladka: 25, pojemnosc: 12, zapisani: 9,
  }
}

// Mecz z otwarcia dopiero powstaje, więc bierzemy piątek po dzisiejszym dniu i omijamy święta.
function terminWejscia(piatek: string, teraz: Date) {
  const dzis = teraz.toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" })
  const d = new Date(piatek + "T12:00:00Z")
  while (d.toISOString().slice(0, 10) <= dzis || swieto(d)) {
    d.setUTCDate(d.getUTCDate() + 7)
  }
  return `pt. ${d.toLocaleDateString("pl-PL", { day: "numeric", month: "long", timeZone: "UTC" })}, 18:00`
}

function BiletEsco({ mecz }: { mecz: MeczPulpitu | null }) {
  const wolne = mecz ? mecz.pojemnosc - mecz.sklad.length : 0
  const forma = new Intl.PluralRules("pl").select(wolne)
  const miejsca = forma === "one" ? "wolne miejsce" : forma === "few" ? "wolne miejsca" : "wolnych miejsc"
  return (
    <div className="os-esco" data-wejdz="karta">
      <div>
        <h2 id="h-zawodnik">Najbliższy mecz ESCO</h2>
        {mecz && <small>Aktualizowane co minutę</small>}
      </div>
      {mecz ? (
        <>
          <div className="os-esco-dane">
            <strong>
              <time dateTime={mecz.data}>
                {new Date(mecz.data + "T12:00:00Z").toLocaleDateString("pl-PL", {
                  weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Warsaw",
                })}
              </time> <span>{godziny(mecz)}</span>
            </strong>
            <p><span><MapPin aria-hidden="true" />{mecz.miejsce}</span> <span><Wallet aria-hidden="true" />Składka {zl(mecz.skladka)} zł</span></p>
            {mecz.sklad.length > 0 && (
              <ul aria-label="W składzie">
                {mecz.sklad.map(z => <li key={z.id}>{z.nazwa}</li>)}
              </ul>
            )}
          </div>
          <p className="os-esco-wolne">
            <b>{wolne || "Komplet"}</b>{" "}
            <small>{wolne ? miejsca : `Rezerwa: ${mecz.rezerwa.length}`}</small>
          </p>
        </>
      ) : <p>Najbliższy mecz pojawi się tutaj, gdy organizator go doda.</p>}
    </div>
  )
}

export default async function OAplikacji() {
  const najblizszy = await pobierzNajblizszyMeczPubliczny()
  const teraz = new Date()
  const przyklad = przykladowyMecz(teraz)
  const rok = teraz.toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw", year: "numeric" })
  return (
    <div className="of os">
      <AktywnaSekcja />
      <a className="os-skip" href="#zeszyt">Przejdź do treści</a>

      <header className="os-head">
        <a className="os-logo" href="#start" aria-label="ESCO VolleyManager, początek strony">
          <span className="os-logo-znak"><EscoLogo /></span>
          <span>VolleyManager</span>
        </a>
        <nav aria-label="Na stronie">
          <a href="#zawodnik">Dla zawodnika</a>
          <a href="#organizator">Dla organizatora</a>
          <a href="#aplikacja">Aplikacja</a>
          <a href="#pytania">Pytania</a>
        </nav>
        <div className="os-head-akcje">
          <Link className="os-lnk" href="/logowanie">Zaloguj się</Link>
          <a className="os-btn os-btn-maly" href="#cena">
            Zapytaj o cenę <span className="os-btn-ikona"><ArrowUpRight aria-hidden="true" /></span>
          </a>
        </div>
        <div className="os-postep" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- ta sama piłka co w otwarciu */}
          <span><img src="/img/oferta/wejscie/pilka.webp" width={24} height={24} alt="" /></span>
        </div>
      </header>

      <main>
        <Wejscie termin={terminWejscia(przyklad.data, teraz)} />
        <Chmury uklad="swit" />

        <Zeszyt data={przyklad.opis} />

        <section id="zawodnik" tabIndex={-1} className="os-sekcja os-zawodnik" data-sekcja aria-labelledby="h-zawodnik">
          <Obloki uklad="zawodnik" />
          <BiletEsco mecz={najblizszy} />
          <PokazZapisu przyklad={przyklad} />
        </section>

        <PokazPrzewijany
          id="organizator"
          tytul="Cała grupa pod kontrolą."
          lead="W jednym panelu ustalasz skład, wysyłasz ogłoszenia i sprawdzasz wpłaty."
          podpis="Panel organizatora"
        />
        <Chmury uklad="niebo" />

        <section id="kreator" className="os-sekcja os-film" data-sekcja aria-labelledby="h-kreator">
          <div className="os-film-wstep">
            <Slowa id="h-kreator" tekst="Cały miesiąc za jednym razem." />
            <p data-wejdz="">Wybierz szablon i zaplanuj cztery piątkowe mecze w jednym kreatorze.</p>
          </div>
          <KreatorPokaz />
        </section>
        <Chmury uklad="zloto" />

        <section id="aplikacja" className="os-sekcja os-apka" data-sekcja aria-labelledby="h-aplikacja">
          <Obloki uklad="telefon" />
          <div className="os-sekcja-gora">
            <Slowa id="h-aplikacja" tekst="W telefonie każdego zawodnika." />
            <p className="os-lead" data-wejdz="">Przypomina o meczu, pokazuje skład i to, ile kto ma do zapłaty.</p>
          </div>
          <Telefon3D ekrany={APLIKACJA} />
        </section>

        <section id="pytania" className="os-sekcja os-pytania" data-sekcja aria-labelledby="h-pytania">
          <Obloki uklad="pytania" />
          <div className="os-pytania-uklad">
            <div className="os-sekcja-gora">
              <Slowa id="h-pytania" tekst="Pytania" />
              <p className="os-lead" data-wejdz="">To, o co organizatorzy pytają najczęściej, zanim zaczną.</p>
            </div>
            <div className="os-faq" data-wejdz="karta">
              {PYTANIA.map(([p, o]) => (
                <details key={p}>
                  <summary>{p}</summary>
                  <p>{o}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <Chmury uklad="zmierzch" />

        <section id="cena" className="os-sekcja os-cena" data-sekcja aria-labelledby="h-cena">
          <Gwiazdy />
          <div className="os-cena-tekst">
            <Slowa id="h-cena" tekst="Policzymy to dla Twojej grupy." />
            <p data-wejdz="">Przygotujemy <strong>indywidualną wycenę</strong>. Co obejmuje oferta?</p>
            <ul className="os-cena-lista">
              {OFERTA.map(([co, dalej], i) => (
                <li key={co} data-wejdz="" style={{ "--i": i + 1 } as CSSProperties}>{ZNACZEK}<strong>{co}</strong> {dalej}</li>
              ))}
            </ul>
            {CENA_OD !== null && <p><strong>od {CENA_OD} zł / miesiąc za grupę</strong></p>}
            <p className="os-cena-czas"><strong>{CZAS_ODPOWIEDZI}.</strong></p>
          </div>
          <Zapytanie />
        </section>
      </main>

      <footer className="os-stopka">
        <span>© {rok} ESCO · VolleyManager</span>
        <nav aria-label="Stopka">
          <Link href="/logowanie">Zaloguj się</Link>
          <a href={ADRES_APK}>Android APK</a>
          <Link href="/polityka-prywatnosci">Polityka prywatności</Link>
          <Link href="/rodo">RODO</Link>
          <Link href="/regulamin">Regulamin</Link>
          <a href="#start">Na górę</a>
        </nav>
      </footer>
    </div>
  )
}
