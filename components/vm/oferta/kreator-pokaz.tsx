"use client";

/**
 * KreatorPokaz — sekcja „Kreator meczu” na /o-aplikacji jako film na cały ekran: organizator tworzy mecze
 * w kreatorze, kamera robi zbliżenia, a kursor sam klika kolejne przyciski.
 *
 * Co to jest: „film” złożony w przeglądarce z prawdziwych zrzutów kreatora (public/img/oferta/panel-mecze.webp,
 *   kreator-*.webp). Każda scena: zbliżenie na treść kroku → kursor jedzie do przycisku → kamera dojeżdża do
 *   niego → klik → następny zrzut. Na końcu komunikat „Dodano 4 mecze” i film leci od nowa.
 *   Ekran appki widać w całości (kadr na granatowym tle), a pod nim pasek z nagłówkiem, opisem kroku,
 *   postępem (klik = skok do kroku) i pauzą — nic nie zasłania kreatora.
 * Eksportuje: KreatorPokaz().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Zamiast nagrania mp4 (Mateusz 2026-12-17 chciał film ze zbliżeniami): zrzuty są ostre przy każdym
 *   zbliżeniu, ważą po kilkadziesiąt KB, a po zmianie wyglądu kreatora wystarczy podmienić zrzuty i punkty.
 * - Zrzuty 3200×2000 (układ 1280×800 przy DPR 2,5) zrobione 2026-12-17 na tymczasowym koncie (usuniętym zaraz
 *   potem), nazwiska podmienione na zmyślone; „Dodaj” nie było klikane, w bazie nic nie powstało. Poprzednie
 *   (1600×1000) przy zbliżeniu były rozmyte. Punkty (kursor, zbliżenia) to procenty zrzutu, zmierzone z przycisków.
 * - `?v=2` w adresie zrzutu: nowe pliki mają te same nazwy co stare, a przeglądarka trzymała stare w pamięci.
 * - Kamera tylko delikatnie: treść kroku ×1,06, dojazd do przycisku ×1,15 — ma być widać cały ekran i to, jak
 *   mało trzeba kliknąć (Mateusz 2026-12-17: „bez aż takich przybliżeń”).
 * - Gra tylko, gdy sekcja jest na ekranie i nie ma pauzy. Przy „ogranicz ruch” nie gra wcale: widać
 *   pierwszy krok, a kroki zmienia się paskiem postępu.
 * - Kamera: translate + scale warstwy ze zrzutem (procenty jej rozmiaru), z przycięciem, żeby przy
 *   zbliżeniu nie było widać krawędzi. Kursor jest w tej samej warstwie, więc trzyma się przycisku;
 *   skalujemy go odwrotnie (--odwrot), żeby przy zbliżeniu nie rósł.
 */
import { Check, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";

type Kamera = { x: number; y: number; s: number }; // punkt w % zrzutu, który ma być na środku, i powiększenie
type Scena = {
  plik: string;
  tytul: string;
  opis: string;
  tresc: Kamera;
  cel: { x: number; y: number };
};

const SCENY: Scena[] = [
  {
    plik: "panel-mecze",
    tytul: "Nowy mecz",
    opis: "**Jeden przycisk** otwiera kreator.",
    tresc: { x: 50, y: 50, s: 1 },
    cel: { x: 91, y: 16.9 },
  },
  {
    plik: "kreator-szablon",
    tytul: "Szablon",
    opis: "Godziny, hala i składka **wpisują się same**.",
    tresc: { x: 50, y: 48, s: 1.06 },
    cel: { x: 78.5, y: 87 },
  },
  {
    plik: "kreator-termin",
    tytul: "Termin i powtarzanie",
    opis: "**Cały miesiąc** meczów naraz.",
    tresc: { x: 50, y: 48, s: 1.06 },
    cel: { x: 78.5, y: 74.9 },
  },
  {
    plik: "kreator-sklad",
    tytul: "Składka i skład",
    opis: "**Stały skład** wchodzi na listę sam.",
    tresc: { x: 50, y: 50, s: 1.06 },
    cel: { x: 78.5, y: 87.9 },
  },
  {
    plik: "kreator-miejsce",
    tytul: "Miejsce",
    opis: "Hala **z listy**, jednym kliknięciem.",
    tresc: { x: 50, y: 50, s: 1.06 },
    cel: { x: 78.5, y: 76.9 },
  },
  {
    plik: "kreator-podsumowanie",
    tytul: "Podsumowanie",
    opis: "**Jeden klik** i mecze są w appce.",
    tresc: { x: 50, y: 50, s: 1.06 },
    cel: { x: 74.9, y: 92.2 },
  },
];
const OGOL: Kamera = { x: 50, y: 50, s: 1 };
const ZBLIZENIE = 1.15;

// Rytm sceny (ms od jej początku) — spokojnie, ale bez dłużyzn: 4,8 s na krok, ok. 33 s cały film.
// T_DALEJ musi się zgadzać z czasem animacji paska postępu (osFilmPasek w strona.css).
const T_KURSOR = 2100;
const T_DOJAZD = 2500;
const T_KLIK = 4000;
const T_DALEJ = 4800;
const T_KONIEC = 4500;

const przytnij = (v: number, m: number) => Math.max(-m, Math.min(m, v));
function transformKamery(k: Kamera) {
  const m = (k.s - 1) * 50; // tyle % można przesunąć, zanim pokaże się krawędź zrzutu
  return `translate(${przytnij(-k.s * (k.x - 50), m)}%, ${przytnij(-k.s * (k.y - 50), m)}%) scale(${k.s})`;
}

export function KreatorPokaz() {
  const [scena, ustawScene] = useState(0);
  const [kamera, ustawKamere] = useState<Kamera>(OGOL);
  const [kursor, ustawKursor] = useState({ x: 60, y: 62 });
  const [klik, ustawKlik] = useState(false);
  const [koniec, ustawKoniec] = useState(false);
  const [widac, ustawWidac] = useState(false);
  const [pauza, ustawPauze] = useState(false);
  const [spokoj, ustawSpokoj] = useState(false);
  const sekcja = useRef<HTMLElement>(null);

  useEffect(() => {
    ustawSpokoj(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = sekcja.current;
    if (!el) return;
    const io = new IntersectionObserver(([w]) => ustawWidac(w.isIntersecting), {
      threshold: 0.6,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const gra = widac && !pauza && !spokoj;

  // Jedna scena: zbliżenie na treść → kursor → dojazd kamery do przycisku → klik → następna scena.
  // Po pauzie scena zaczyna się od początku (pasek postępu też — ma key z `gra`).
  useEffect(() => {
    if (!gra || koniec) return;
    const s = SCENY[scena];
    ustawKlik(false);
    ustawKamere(s.tresc);
    const t = [
      setTimeout(() => ustawKursor(s.cel), T_KURSOR),
      setTimeout(() => ustawKamere({ ...s.cel, s: ZBLIZENIE }), T_DOJAZD),
      setTimeout(() => ustawKlik(true), T_KLIK),
      setTimeout(() => {
        if (scena < SCENY.length - 1) ustawScene(scena + 1);
        else {
          ustawKoniec(true);
          ustawKamere(OGOL);
        }
      }, T_DALEJ),
    ];
    return () => t.forEach(clearTimeout);
  }, [scena, gra, koniec]);

  // Po komunikacie „Dodano” film wraca na początek.
  useEffect(() => {
    if (!gra || !koniec) return;
    const t = setTimeout(() => {
      ustawKoniec(false);
      ustawScene(0);
    }, T_KONIEC);
    return () => clearTimeout(t);
  }, [gra, koniec]);

  const skocz = (n: number) => {
    ustawKoniec(false);
    ustawKlik(false);
    ustawKamere(spokoj ? OGOL : SCENY[n].tresc);
    ustawScene(n);
  };

  const s = SCENY[scena];

  return (
    <section
      ref={sekcja}
      id="kreator"
      className="os-sekcja os-film"
      data-sekcja
      data-gra={gra ? "" : undefined}
      aria-labelledby="h-kreator"
    >
      <div className="os-film-kadr">
        <div className="os-film-ekran">
          <div
            className="os-film-warstwa"
            style={{ transform: transformKamery(kamera) }}
          >
            {SCENY.map((k, n) => (
              // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe WebP
              <img
                key={k.plik}
                src={`/img/oferta/${k.plik}.webp?v=2`}
                alt={
                  n === scena
                    ? `Panel organizatora, kreator meczu: ${k.tytul}`
                    : ""
                }
                aria-hidden={n === scena ? undefined : true}
                width={1600}
                height={1000}
                loading="lazy"
                decoding="async"
                className={n === scena ? "os-zrzut jest" : "os-zrzut"}
              />
            ))}
            {spokoj ? null : (
              <span
                className="os-film-kursor"
                aria-hidden="true"
                style={
                  {
                    left: `${kursor.x}%`,
                    top: `${kursor.y}%`,
                    "--odwrot": 1 / kamera.s,
                  } as CSSProperties
                }
              >
                {klik ? <i key={scena} className="os-film-klik" /> : null}
                <svg viewBox="0 0 24 24">
                  <path d="M5 3l14 8.2-6.3 1.4L9.6 19z" />
                </svg>
              </span>
            )}
          </div>

          <div
            className={koniec ? "os-film-dodano jest" : "os-film-dodano"}
            role="status"
          >
            {koniec ? (
              <>
                <span className="os-film-dodano-ik">
                  <Check aria-hidden="true" />
                </span>
                <span>
                  <b>Dodano 4 mecze</b>
                  Stały skład jest już na liście, a zawodnicy dostali
                  powiadomienie.
                </span>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="os-film-karta">
        <h2 id="h-kreator">Miesiąc meczów w sześciu krokach.</h2>
        <p className="os-film-krok" aria-live="polite">
          <span className="os-film-krok-nazwa">{s.tytul}</span>
          {/* **tak** w opisie = pogrubienie (krótkie zdanie, najważniejsze słowa wyróżnione) */}
          <span>{s.opis.split("**").map((x, i) => (i % 2 ? <strong key={i}>{x}</strong> : x))}</span>
        </p>
        <div className="os-film-dol">
          <ol className="os-film-postep">
            {SCENY.map((k, n) => (
              <li
                key={k.plik}
                className={n < scena || koniec ? "byl" : undefined}
              >
                <button
                  type="button"
                  aria-label={`Krok ${n + 1}: ${k.tytul}`}
                  aria-current={n === scena && !koniec ? "step" : undefined}
                  onClick={() => skocz(n)}
                >
                  {n === scena && !koniec ? (
                    <i key={`${scena}-${gra}`} />
                  ) : null}
                </button>
              </li>
            ))}
          </ol>
          {spokoj ? null : (
            <button
              type="button"
              className="os-film-pauza"
              onClick={() => ustawPauze((p) => !p)}
              aria-label={pauza ? "Odtwórz film" : "Wstrzymaj film"}
            >
              {pauza ? (
                <Play aria-hidden="true" />
              ) : (
                <Pause aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
