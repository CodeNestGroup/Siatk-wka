"use client";

/**
 * Co to jest: pokaz tworzenia serii meczów z finałem w kalendarzu.
 * Eksportuje: KreatorPokaz — pięć scen, podpis i sterowanie odtwarzaniem.
 * Używany przez: app/o-aplikacji/page.tsx w sekcji #kreator.
 * Uwagi: współrzędne przycisków to procenty zrzutu. Pokazujemy wersje 1600×1000 (oryginały 3200 px leżą obok),
 * bo pięć pełnych zrzutów zajmowało ponad 100 MB pamięci. Cały pokaz działa lokalnie.
 */
import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";

const SCENY = [
  {
    plik: "szablon", margines: 7.3, tytul: "Szablon", x: 78.5, y: 87,
    opis: <><strong>Szablon</strong> uzupełnia godziny, halę i składkę.</>,
  },
  {
    plik: "termin", margines: 19.4, tytul: "Termin", x: 78.5, y: 74.9,
    opis: <>Ustawiasz <strong>cztery piątki</strong> o 19.00.</>,
  },
  {
    plik: "sklad", margines: 6.55, tytul: "Składka i skład", x: 78.5, y: 87.9,
    opis: <><strong>Stały skład</strong> trafia na listę każdego meczu.</>,
  },
  {
    plik: "miejsce", margines: 17.4, tytul: "Miejsce", x: 78.5, y: 76.9,
    opis: <>Wybierasz <strong>halę z listy</strong>.</>,
  },
  {
    plik: "podsumowanie", margines: 2.15, tytul: "Podsumowanie", x: 74.9, y: 92.2,
    opis: <>Sprawdzasz szczegóły i <strong>zatwierdzasz całą serię</strong>.</>,
  },
];
const FINAL = SCENY.length;
const WIDOKI = [...SCENY.map(s => s.tytul), "Kalendarz"];

// Zrzut „Termin” pokazuje cztery piątki od 8 stycznia 2027, 19.00–21.00.
const PIATKI = [8, 15, 22, 29];

function Kalendarz({ zakoncz }: { zakoncz: () => void }) {
  return (
    <div className="os-film-miesiac">
      <div className="os-film-data">
        <h3>Styczeń 2027</h3>
        <span>Hala Sportowa ESCO Jaworze</span>
      </div>
      <div className="os-film-siatka">
        {["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Niedz"].map(d => <span key={d}>{d}</span>)}
        {Array.from({ length: 31 }, (_, i) => {
          const dzien = i + 1;
          const mecz = PIATKI.indexOf(dzien);
          return (
            <div key={dzien}>
              <time dateTime={`2027-01-${String(dzien).padStart(2, "0")}`}>{dzien}</time>
              {mecz >= 0 && (
                <strong
                  style={{ animationDelay: `${320 + mecz * 180}ms` }}
                  onAnimationEnd={mecz === PIATKI.length - 1 ? zakoncz : undefined}
                >
                  19:00–21:00
                </strong>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function KreatorPokaz() {
  const kadr = useRef<HTMLDivElement>(null);
  const pauzaRef = useRef<HTMLButtonElement>(null);
  const powtorkaRef = useRef<HTMLButtonElement>(null);
  const [widac, ustawWidac] = useState(false);
  const [spokoj, ustawSpokoj] = useState(false);
  const [pauza, ustawPauze] = useState(false);
  const [koniec, ustawKoniec] = useState(false);
  const [{ scena, poprzednia, wersja }, ustawWidok] = useState({ scena: 0, poprzednia: -1, wersja: 0 });

  useEffect(() => {
    // Bez obserwatora wszystkie kroki, w tym kalendarz, są dostępne ręcznie.
    if (typeof IntersectionObserver !== "function") {
      ustawSpokoj(true);
      return;
    }
    const ruch = window.matchMedia("(prefers-reduced-motion: reduce)");
    const odczytaj = () => ustawSpokoj(ruch.matches);
    odczytaj();
    ruch.addEventListener("change", odczytaj);
    const obserwator = new IntersectionObserver(wpisy => {
      ustawWidac(wpisy[wpisy.length - 1].intersectionRatio >= 0.65);
    }, { threshold: 0.65, rootMargin: "-68px 0px 0px" });
    obserwator.observe(kadr.current!);
    return () => {
      obserwator.disconnect();
      ruch.removeEventListener("change", odczytaj);
    };
  }, []);

  useEffect(() => {
    if (spokoj && scena === FINAL) ustawKoniec(true);
  }, [spokoj, scena]);

  // Nowy klucz restartuje animacje także po wybraniu bieżącego kroku.
  // Pauza zatrzymuje animacje CSS razem z paskiem, którego koniec wyznacza zmianę sceny.
  function skocz(n: number) {
    // Nie gubimy fokusu, gdy pokaz dobiega końca podczas obsługi klawiaturą.
    if (n === FINAL && document.activeElement === pauzaRef.current) {
      powtorkaRef.current?.focus({ preventScroll: true });
    }
    ustawWidok({ scena: n, poprzednia: scena, wersja: wersja + 1 });
    ustawPauze(false);
    ustawKoniec(spokoj && n === FINAL);
  }

  const s = SCENY[scena];
  const gra = widac && !pauza && !spokoj && !koniec;
  const dodano = scena === FINAL && (koniec || spokoj);

  return (
    <div className="os-film-pokaz" data-spokoj={spokoj || koniec ? "" : undefined} data-gra={gra ? "" : undefined}>
      <div className="os-film-kadr" ref={kadr}>
        <div className="os-film-warstwa" key={wersja}>
          {SCENY.map((k, n) => (
            // Wszystkie zrzuty ładują się przy zbliżeniu do kadru, przed kolejnymi scenami.
            <div
              key={k.plik}
              className={n === scena ? "aktualny" : n === poprzednia ? "poprzedni" : undefined}
              style={{ "--margines": `${k.margines}%` } as CSSProperties}
            >
              <img
                src={`/img/oferta/kreator-${k.plik}-1600.webp`}
                alt={n === scena ? `Kreator meczu — ${k.tytul}` : ""}
                width={1600} height={1000} loading="lazy" decoding="async"
              />
            </div>
          ))}
          {s && !spokoj && (
            <span className="os-film-kursor" aria-hidden="true"
              style={{ "--x": `${s.x}%`, "--y": `${s.y}%` } as CSSProperties}>
              <i />
              <svg viewBox="0 0 24 24"><path d="M5 3l14 8.2-6.3 1.4L9.6 19z" /></svg>
            </span>
          )}
        </div>
        {!s && <Kalendarz zakoncz={() => ustawKoniec(true)} />}
      </div>

      <p className="os-film-krok" aria-live="polite" aria-atomic="true">
        {s ? s.opis : dodano ? <strong>Dodano 4 mecze.</strong> : <>Mecze pojawiają się <strong>w kalendarzu</strong>.</>}
      </p>
      <div className="os-film-dol">
        {!spokoj && scena === FINAL && <span aria-hidden="true" />}
        {!spokoj && scena !== FINAL && (
          <button ref={pauzaRef} type="button" aria-label={pauza ? "Wznów" : "Pauza"}
            onClick={() => ustawPauze(p => !p)}>
            {pauza ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          </button>
        )}
        <ol>
          {WIDOKI.slice(0, spokoj ? FINAL + 1 : FINAL).map((tytul, n) => (
            <li key={tytul}>
              <button type="button" aria-current={n === scena ? "step" : undefined}
                onClick={() => skocz(n)}>
                {tytul}
                {n === scena && n !== FINAL && !spokoj && (
                  <i key={wersja} onAnimationEnd={() => skocz(n + 1)} />
                )}
              </button>
            </li>
          ))}
        </ol>
        <button ref={powtorkaRef} type="button" aria-label="Powtórz od szablonu" onClick={() => skocz(0)}>
          <RotateCcw aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
