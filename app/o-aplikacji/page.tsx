/**
 * Co to jest: publiczna strona prezentująca VolleyManager organizatorom (sprzedażowa).
 * Eksportuje: stronę i metadane. Używany przez: App Router, przekierowanie z /.
 * Uwagi:
 * - Bez sesji. Przykład w #start pokazuje najbliższy piątek według czasu warszawskiego.
 *   Z bazy tylko najbliższy mecz do biletu w sekcji #zawodnik (lib/oferta-mecz.ts, zawodnicy
 *   jako inicjały). Bez meczu pokazujemy komunikat. Demo zawsze korzysta z przykładu z hero.
 * - AktywnaSekcja obserwuje sekcje [data-sekcja] i steruje wyglądem nagłówka.
 * - Otwarcie (#start) pokazuje stałe hasło i statyczny fragment przykładowego biletu.
 * - Style w ./strona.css (klasy os-*; .of-* to klocki pokazu zapisu i ramka telefonu).
 */
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowDown, ArrowUpRight, MapPin, Users, Wallet } from "lucide-react"
import type { CSSProperties } from "react"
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
import { Zapytanie } from "@/components/vm/oferta/zapytanie"
import "./strona.css"

export const metadata: Metadata = {
  title: "ESCO VolleyManager | Zapisy i składki na siatkówkę",
  description:
    "Aplikacja dla organizatorów amatorskiej siatkówki: zawodnicy sami zapisują się na mecze, rezerwa wchodzi na zwolnione miejsca, a składki i ogłoszenia są w jednym miejscu.",
}

const d = (n: number) => ({ "--d": n }) as CSSProperties

// Strona jest statyczna, ale bilet pokazuje prawdziwy najbliższy mecz: Next odświeża ją w tle najwyżej
// raz na minutę (ISR), więc ruch na stronie nie obciąża bazy, a liczba zapisanych jest prawie bieżąca.
export const revalidate = 60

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
  const opis = new Intl.DateTimeFormat("pl-PL", {
    timeZone, weekday: "long", day: "numeric", month: "long",
  }).format(piatek)
  return {
    data: piatek.toISOString().slice(0, 10), opis: opis[0].toUpperCase() + opis.slice(1),
    start: "19:00", koniec, miejsce: "Hala Parkowa", skladka: 25, pojemnosc: 12, zapisani: 9,
  }
}

function BiletEsco({ mecz }: { mecz: MeczPulpitu | null }) {
  const wolne = mecz ? mecz.pojemnosc - mecz.sklad.length : 0
  const forma = new Intl.PluralRules("pl").select(wolne)
  const miejsca = forma === "one" ? "wolne miejsce" : forma === "few" ? "wolne miejsca" : "wolnych miejsc"
  return (
    <div className="os-esco">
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
              </time> {godziny(mecz)}
            </strong>
            <p><MapPin aria-hidden="true" />{mecz.miejsce} <Wallet aria-hidden="true" />Składka {zl(mecz.skladka)} zł</p>
            {mecz.sklad.length > 0 && (
              <ul aria-label="W składzie">
                {mecz.sklad.map(z => <li key={z.id}>{z.nazwa}</li>)}
              </ul>
            )}
          </div>
          <p className="os-esco-wolne">
            {wolne ? <><b>{wolne}</b> {miejsca}</> : <><b>Komplet</b> · rezerwa: {mecz.rezerwa.length}</>}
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
      <a className="os-skip" href="#zawodnik">Przejdź do treści</a>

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
      </header>

      <main>
        <section id="start" className="os-sekcja os-hero" data-sekcja aria-labelledby="h-start">
          <svg className="os-hero-boisko" viewBox="0 0 1200 600" preserveAspectRatio="none" fill="none" aria-hidden="true">
            <path d="M330 60H870L1410 780H-210Z M240 180H960 M105 360H1095" />
            <path stroke="var(--zolty)" d="M134 260H1066 M134 251V269 M1066 251V269" />
          </svg>
          <div className="os-hero-napis">
            <h1 id="h-start">Skład na piątek<br /> <strong className="os-hero-sam">zbiera się sam.</strong></h1>
            <p>Zapisy, rezerwa i składki Twojej grupy siatkarskiej w jednej aplikacji.</p>
            <div className="os-hero-akcje">
              <a className="os-btn os-btn-duzy" href="#cena">
                Zapytaj o cenę <span className="os-btn-ikona"><ArrowUpRight aria-hidden="true" /></span>
              </a>
              <a href="#zawodnik">Zobacz, jak działa <ArrowDown aria-hidden="true" /></a>
            </div>
          </div>

          {/* Tylko górna część KartyNajblizszego — bez zegara, akcji i identyfikatorów pełnego biletu. */}
          <div className="os-hero-pokaz" aria-hidden="true">
            <span className="os-hero-pytanie">„kto gra w piątek?”</span>
            <span className="os-hero-plus">„+1”</span>
            <span className="os-hero-wypis">„ja chyba odpadam”</span>
            <div className="os-hero-bilet vm">
              <div className="hcard bilet">
                <div className="tkc">
                  <div className="tk">
                    <p className="tkl">Najbliższy mecz</p>
                    <p className="tkh">Trening siatkówki</p>
                    <p className="tk-termin">
                      <time dateTime={przyklad.data}>{przyklad.opis}</time>
                      <time dateTime={przyklad.start}>{przyklad.start}–{przyklad.koniec}</time>
                    </p>
                  </div>
                  <dl className="tk-dane">
                    <div><dt><MapPin className="i" />Miejsce</dt><dd className="num">{przyklad.miejsce}</dd></div>
                    <div><dt><Wallet className="i" />Składka</dt><dd className="num">{przyklad.skladka} <span>zł</span></dd></div>
                    <div><dt><Users className="i" />Wolne miejsca</dt><dd className="num">{przyklad.pojemnosc - przyklad.zapisani} <span>/ {przyklad.pojemnosc}</span></dd></div>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="zawodnik" className="os-sekcja os-zawodnik" data-sekcja aria-labelledby="h-zawodnik">
          <BiletEsco mecz={najblizszy} />
          <PokazZapisu przyklad={przyklad} />
        </section>

        <PokazPrzewijany
          id="organizator"
          tytul="Cała grupa pod kontrolą."
          lead="W jednym panelu ustalasz skład, wysyłasz ogłoszenia i sprawdzasz wpłaty."
          podpis="Panel organizatora"
        />

        <section id="kreator" className="os-sekcja os-film" data-sekcja aria-labelledby="h-kreator">
          <div className="os-film-wstep">
            <h2 id="h-kreator">Cały miesiąc za jednym razem.</h2>
            <p>Wybierz szablon i zaplanuj cztery piątkowe mecze w jednym kreatorze.</p>
          </div>
          <KreatorPokaz />
        </section>

        <section id="aplikacja" className="os-sekcja os-apka" data-sekcja aria-labelledby="h-aplikacja">
          <div className="os-sekcja-gora">
            <h2 id="h-aplikacja">
              <Slowa tekst="W telefonie każdego zawodnika." />
            </h2>
            <p className="os-lead os-wejdz" style={d(1)}>Przypomina o meczu, pokazuje skład i to, ile kto ma do zapłaty.</p>
          </div>
          <Telefon3D ekrany={APLIKACJA} />
        </section>

        <section id="pytania" className="os-sekcja os-pytania" data-sekcja aria-labelledby="h-pytania">
          <div className="os-pytania-uklad">
            <div className="os-sekcja-gora">
              <h2 id="h-pytania">Pytania</h2>
              <p className="os-lead">To, o co organizatorzy pytają najczęściej, zanim zaczną.</p>
            </div>
            <div className="os-faq">
              {PYTANIA.map(([p, o]) => (
                <details key={p}>
                  <summary>{p}</summary>
                  <p>{o}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="cena" className="os-sekcja os-cena" data-sekcja aria-labelledby="h-cena">
          <div className="os-cena-tekst">
            <h2 id="h-cena">
              <Slowa tekst="Policzymy to dla Twojej grupy." />
            </h2>
            <p>Przygotujemy <strong>indywidualną wycenę</strong>. Co obejmuje oferta?</p>
            <ul className="os-cena-lista">
              <li><strong>Konfiguracja grupy</strong> i panelu organizatora</li>
              <li><strong>Pomoc na start</strong> przy pierwszych zapisach</li>
              <li><strong>Aplikacja</strong> dla wszystkich zawodników</li>
              <li><strong>Wsparcie</strong> przy kolejnych meczach</li>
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
