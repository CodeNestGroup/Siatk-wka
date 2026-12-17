/**
 * Co to jest: publiczna strona prezentująca VolleyManager organizatorom (sprzedażowa).
 * Eksportuje: stronę i metadane. Używany przez: App Router, przekierowanie z /.
 * Uwagi:
 * - Bez sesji. Przykład w #start pokazuje najbliższy piątek według czasu warszawskiego.
 *   Z bazy tylko najbliższy mecz do biletu w sekcji #zawodnik (lib/oferta-mecz.ts, zawodnicy
 *   jako inicjały); strona odświeża się co minutę (revalidate), bez meczu pokazuje przykład.
 *   Wszystkie ekrany to prawdziwa appka: zrzuty z działającej wersji
 *   (public/img/oferta/*.webp) i prawdziwy komponent biletu z pulpitu (PokazZapisu), na zmyślonych danych.
 * - Sekcje [data-sekcja] na cały ekran — RuchStrony przewija je jedna po drugiej i nie mogą być wyższe
 *   od ekranu (patrz ruch-strony.tsx). Wyjątek: Kreator meczu (KreatorPokaz) ma ekran na każdy krok,
 *   każdy ze swoim punktem przyciągania [data-krok].
 * - Otwarcie (#start) pokazuje stałe hasło i statyczny fragment przykładowego biletu.
 *   Kolory nagłówka zależą od aktywnej sekcji na szynie (strona.css).
 * - Style: ./strona.css (klasy os-*; .of-* to klocki pokazu zapisu i ramka telefonu).
 */
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowDown, ArrowUpRight, MapPin, Users, Wallet } from "lucide-react"
import type { CSSProperties } from "react"
import { EscoLogo } from "@/components/vm/esco-logo"
import { RuchStrony } from "@/components/vm/oferta/ruch-strony"
import { pobierzNajblizszyMeczPubliczny } from "@/lib/oferta-mecz"
import { PokazZapisu } from "@/components/vm/oferta/pokaz-zapisu"
import { APLIKACJA, KROKI_PANEL, PYTANIA } from "@/components/vm/oferta/ekrany-oferty"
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

const SEKCJE = [
  ["start", "Start"],
  ["zawodnik", "Zawodnik"],
  ["organizator", "Organizator"],
  ["kreator", "Kreator meczu"],
  ["aplikacja", "Aplikacja"],
  ["cena", "Cena"],
  ["pytania", "Pytania"],
]

const d = (n: number) => ({ "--d": n }) as CSSProperties

// Strona jest statyczna, ale bilet pokazuje prawdziwy najbliższy mecz: Next odświeża ją w tle najwyżej
// raz na minutę (ISR), więc ruch na stronie nie obciąża bazy, a liczba zapisanych jest prawie bieżąca.
export const revalidate = 60

function najblizszyPiatek(teraz: Date) {
  const timeZone = "Europe/Warsaw"
  const czesci = new Intl.DateTimeFormat("pl-PL", {
    timeZone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23",
  }).formatToParts(teraz)
  const liczba = (typ: Intl.DateTimeFormatPartTypes) => Number(czesci.find(c => c.type === typ)?.value)

  // Liczymy dni kalendarzowe w UTC, żeby zmiana czasu nie przesunęła daty. Południe UTC w Warszawie
  // zawsze wypada tego samego dnia.
  const piatek = new Date(Date.UTC(liczba("year"), liczba("month") - 1, liczba("day"), 12))
  const dni = (5 - piatek.getUTCDay() + 7) % 7
  piatek.setUTCDate(piatek.getUTCDate() + (dni === 0 && liczba("hour") >= 21 ? 7 : dni))
  const opis = new Intl.DateTimeFormat("pl-PL", {
    timeZone, weekday: "long", day: "numeric", month: "long",
  }).format(piatek)
  return { iso: piatek.toISOString().slice(0, 10), opis: opis[0].toUpperCase() + opis.slice(1) }
}

export default async function OAplikacji() {
  const najblizszy = await pobierzNajblizszyMeczPubliczny()
  const piatek = najblizszyPiatek(new Date())
  return (
    <div className="of os">
      <RuchStrony />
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

      <nav className="os-szyna" aria-label="Sekcje strony" data-szyna>
        {SEKCJE.map(([id, nazwa]) => (
          <a key={id} href={`#${id}`}>
            <span>{nazwa}</span>
          </a>
        ))}
      </nav>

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
                      <time dateTime={piatek.iso}>{piatek.opis}</time>
                      <time dateTime="19:00">19:00–21:00</time>
                    </p>
                  </div>
                  <dl className="tk-dane">
                    <div><dt><MapPin className="i" />Miejsce</dt><dd className="num">Hala Parkowa</dd></div>
                    <div><dt><Wallet className="i" />Składka</dt><dd className="num">25 <span>zł</span></dd></div>
                    <div><dt><Users className="i" />Wolne miejsca</dt><dd className="num">3 <span>/ 12</span></dd></div>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="zawodnik" className="os-sekcja os-zawodnik" data-sekcja aria-labelledby="h-zawodnik">
          <div className="os-sekcja-gora">
            <h2 id="h-zawodnik">
              <Slowa tekst={najblizszy ? "Najbliższy mecz, na żywo." : "Tak to widzi zawodnik."} />
            </h2>
            <p className="os-lead os-wejdz" style={d(1)}>
              {najblizszy
                ? "Prawdziwy bilet z aplikacji: termin i kto już jest zapisany. Zawodników widać tylko jako inicjały."
                : "To prawdziwy bilet z aplikacji. Kliknij „Zapisz się” i zobacz, co dzieje się, gdy ktoś zwalnia miejsce."}
            </p>
          </div>
          <div className="os-wejdz os-zawodnik-pokaz" style={d(2)}>
            <PokazZapisu prawdziwy={najblizszy} />
          </div>
        </section>

        <PokazPrzewijany
          id="organizator"
          tytul="Ty ustawiasz mecze. Resztę robi aplikacja."
          lead="Prawdziwy panel organizatora: mecze, zawodnicy, ogłoszenia, kasa i sezon w jednym miejscu."
          kroki={KROKI_PANEL}
          podpis="Panel organizatora"
        />

        <KreatorPokaz />

        <section id="aplikacja" className="os-sekcja os-apka" data-sekcja aria-labelledby="h-aplikacja">
          <div className="os-sekcja-gora">
            <h2 id="h-aplikacja">
              <Slowa tekst="W telefonie każdego zawodnika." />
            </h2>
            <p className="os-lead os-wejdz" style={d(1)}>Przypomina o meczu, pokazuje skład i to, ile kto ma do zapłaty.</p>
          </div>
          <Telefon3D ekrany={APLIKACJA} />
        </section>

        <section id="cena" className="os-sekcja os-cena" data-sekcja aria-labelledby="h-cena">
          <div className="os-cena-tekst">
            <h2 id="h-cena">
              <Slowa tekst="Zapytaj o cenę dla swojej grupy." />
            </h2>
            <p className="os-lead os-wejdz" style={d(1)}>
              Jedna grupa, jeden panel organizatora i aplikacja dla wszystkich zawodników. Napisz, ile osób gra i jak
              często, a przygotujemy ofertę.
            </p>
            <ul className="os-cena-lista os-wejdz" style={d(2)}>
              <li>Panel organizatora z kreatorem meczów i rozliczeniami</li>
              <li>Aplikacja dla zawodników: przeglądarka, Android i iPhone</li>
              <li>Powiadomienia o meczach i wejściu z rezerwy</li>
              <li>Pomoc przy założeniu grupy i dodaniu zawodników</li>
            </ul>
          </div>
          <Zapytanie />
        </section>

        <section id="pytania" className="os-sekcja os-pytania" data-sekcja aria-labelledby="h-pytania">
          <div className="os-sekcja-gora">
            <h2 id="h-pytania">
              <Slowa tekst="Pytania" />
            </h2>
          </div>
          <div className="os-faq os-wejdz" style={d(1)}>
            {PYTANIA.map(([p, o]) => (
              <details key={p}>
                <summary>{p}</summary>
                <p>{o}</p>
              </details>
            ))}
          </div>
          <footer className="os-stopka">
            <span>© ESCO VolleyManager</span>
            <Link className="os-lnk" href="/logowanie">Zaloguj się</Link>
            <a className="os-lnk" href="#start">Na górę</a>
          </footer>
        </section>
      </main>
    </div>
  )
}
