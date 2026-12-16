/**
 * Co to jest: publiczna strona prezentująca VolleyManager organizatorom (sprzedażowa).
 * Eksportuje: stronę i metadane. Używany przez: App Router, przekierowanie z /.
 * Uwagi:
 * - Bez sesji i bazy. Wszystkie ekrany to prawdziwa appka: zrzuty z działającej wersji
 *   (public/img/oferta/*.webp) i prawdziwy komponent biletu z pulpitu (PokazZapisu), na zmyślonych danych.
 * - Sekcje [data-sekcja] na cały ekran — RuchStrony przewija je jedna po drugiej i nie mogą być wyższe
 *   od ekranu (patrz ruch-strony.tsx). Wyjątek: Kreator meczu (KreatorPokaz) ma ekran na każdy krok,
 *   każdy ze swoim punktem przyciągania [data-krok].
 * - Style: ./strona.css (klasy os-*; .of-* to klocki pokazu zapisu i ramka telefonu).
 */
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowDown, ArrowUpRight } from "lucide-react"
import type { CSSProperties } from "react"
import { EscoLogo } from "@/components/vm/esco-logo"
import { RuchStrony } from "@/components/vm/oferta/ruch-strony"
import { HeroUrzadzenia } from "@/components/vm/oferta/hero-urzadzenia"
import { PokazZapisu } from "@/components/vm/oferta/pokaz-zapisu"
import { PokazEkranow } from "@/components/vm/oferta/pokaz-ekranow"
import { APLIKACJA, NAW_PANEL, NAW_TEL, PANEL, PYTANIA } from "@/components/vm/oferta/ekrany-oferty"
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

export default function OAplikacji() {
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
          <div className="os-hero-tekst">
            <p className="os-nadtytul os-wejdz-hero" style={d(0)}>Dla organizatorów amatorskiej siatkówki</p>
            <h1 id="h-start">
              <Slowa tekst="Skład na piątek" start />{" "}
              <span className="os-hero-sam">
                <Slowa tekst="zbiera się sam." od={3} start />
              </span>
            </h1>
            <p className="os-lead os-wejdz-hero" style={d(2)}>
              Zawodnicy sami zapisują się na mecze, rezerwa wchodzi na zwolnione miejsca, a składki i ogłoszenia są
              w jednym miejscu, nie w pięciu rozmowach na komunikatorze.
            </p>
            <div className="os-hero-cta os-wejdz-hero" style={d(3)}>
              <a className="os-btn os-btn-duzy" href="#cena">
                Zapytaj o cenę <span className="os-btn-ikona"><ArrowUpRight aria-hidden="true" /></span>
              </a>
              <a className="os-btn os-btn-duzy os-btn-drugi" href="#zawodnik">
                Przeklikaj demo <ArrowDown aria-hidden="true" />
              </a>
            </div>
            <ul className="os-hero-fakty os-wejdz-hero" style={d(4)}>
              <li>Przeglądarka, Android i iPhone</li>
              <li>Powiadomienia o meczach</li>
              <li>Jasny i ciemny motyw</li>
            </ul>
          </div>
          <HeroUrzadzenia />
        </section>

        <section id="zawodnik" className="os-sekcja os-zawodnik" data-sekcja aria-labelledby="h-zawodnik">
          <div className="os-sekcja-gora">
            <p className="os-nadtytul os-wejdz" style={d(0)}>01 · Zawodnik</p>
            <h2 id="h-zawodnik">
              <Slowa tekst="Tak to widzi zawodnik." />
            </h2>
            <p className="os-lead os-wejdz" style={d(1)}>
              To prawdziwy bilet z aplikacji. Kliknij „Zapisz się” i zobacz, co dzieje się, gdy ktoś zwalnia miejsce.
            </p>
          </div>
          <div className="os-wejdz os-zawodnik-pokaz" style={d(2)}>
            <PokazZapisu />
          </div>
        </section>

        <section id="organizator" className="os-sekcja os-dwa" data-sekcja aria-labelledby="h-organizator">
          <div className="os-sekcja-gora">
            <p className="os-nadtytul os-wejdz" style={d(0)}>02 · Organizator</p>
            <h2 id="h-organizator">
              <Slowa tekst="Ty ustawiasz mecze. Resztę robi aplikacja." />
            </h2>
            <p className="os-lead os-wejdz" style={d(1)}>Prawdziwy panel organizatora. Klikaj w zakładki i przyciski na ekranie laptopa albo wybierz z listy.</p>
          </div>
          <PokazEkranow ekrany={PANEL} nawigacja={NAW_PANEL} urzadzenie="laptop" podpis="Panel organizatora" />
        </section>

        <KreatorPokaz />

        <section id="aplikacja" className="os-sekcja os-dwa os-dwa-tel" data-sekcja aria-labelledby="h-aplikacja">
          <div className="os-sekcja-gora">
            <p className="os-nadtytul os-wejdz" style={d(0)}>03 · Aplikacja</p>
            <h2 id="h-aplikacja">
              <Slowa tekst="W telefonie każdego zawodnika." />
            </h2>
            <p className="os-lead os-wejdz" style={d(1)}>Przypomina o meczu, pokazuje skład i to, ile kto ma do zapłaty. Dolny pasek w telefonie działa.</p>
          </div>
          <PokazEkranow ekrany={APLIKACJA} nawigacja={NAW_TEL} urzadzenie="telefon" podpis="Aplikacja zawodnika" />
        </section>

        <section id="cena" className="os-sekcja os-cena" data-sekcja aria-labelledby="h-cena">
          <div className="os-cena-tekst">
            <p className="os-nadtytul os-wejdz" style={d(0)}>04 · Cena</p>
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
