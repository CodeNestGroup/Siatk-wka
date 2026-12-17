/**
 * Co to jest: publiczna strona prezentująca VolleyManager organizatorom (sprzedażowa).
 * Eksportuje: stronę i metadane. Używany przez: App Router, przekierowanie z /.
 * Uwagi:
 * - Bez sesji. Z bazy tylko najbliższy mecz do biletu w sekcji #zawodnik (lib/oferta-mecz.ts, zawodnicy
 *   jako inicjały); strona odświeża się co minutę (revalidate), bez meczu pokazuje przykład.
 *   Wszystkie ekrany to prawdziwa appka: zrzuty z działającej wersji
 *   (public/img/oferta/*.webp) i prawdziwy komponent biletu z pulpitu (PokazZapisu), na zmyślonych danych.
 * - Sekcje [data-sekcja] na cały ekran — RuchStrony przewija je jedna po drugiej i nie mogą być wyższe
 *   od ekranu (patrz ruch-strony.tsx). Wyjątek: Kreator meczu (KreatorPokaz) ma ekran na każdy krok,
 *   każdy ze swoim punktem przyciągania [data-krok].
 * - Otwarcie (#start) to nakładka na cały ekran z samym napisem na tle (HasloKaruzela, zmienia się co 5 s); nagłówek i kropki
 *   sekcji wjeżdżają dopiero po zjechaniu z niej (strona.css, animation-timeline).
 * - Style: ./strona.css (klasy os-*; .of-* to klocki pokazu zapisu i ramka telefonu).
 */
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowDown, ArrowUpRight } from "lucide-react"
import type { CSSProperties } from "react"
import { EscoLogo } from "@/components/vm/esco-logo"
import { RuchStrony } from "@/components/vm/oferta/ruch-strony"
import { pobierzNajblizszyMeczPubliczny } from "@/lib/oferta-mecz"
import { PokazZapisu } from "@/components/vm/oferta/pokaz-zapisu"
import { APLIKACJA, KROKI_PANEL, PYTANIA } from "@/components/vm/oferta/ekrany-oferty"
import { PokazPrzewijany } from "@/components/vm/oferta/pokaz-przewijany"
import { Telefon3D } from "@/components/vm/oferta/telefon-3d"
import { HasloKaruzela } from "@/components/vm/oferta/haslo-karuzela"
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

export default async function OAplikacji() {
  const najblizszy = await pobierzNajblizszyMeczPubliczny()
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
        {/* Nakładka na cały ekran: sam napis na rozmytym zdjęciu hali i strzałka w dół (uwaga Mateusza) — hasła zmieniają się co 5 s. Funkcje pokazują sekcje
            niżej; nagłówek strony z „Zaloguj się” pojawia się dopiero po zjechaniu (strona.css). */}
        <section id="start" className="os-sekcja os-hero" data-sekcja aria-labelledby="h-start">
          {/* Tło: rozmyte zdjęcie hali (ozdoba, więc alt=""); przyciemnia je .os-hero::before. */}
          <img className="os-hero-tlo" src="/img/oferta/hala-rozmyta.webp" alt="" fetchPriority="high" />
          <HasloKaruzela />
          <a className="os-hero-dalej" href="#zawodnik">
            <span className="os-wejdz-hero" style={d(8)}>
              Zobacz, jak działa <ArrowDown aria-hidden="true" />
            </span>
          </a>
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
