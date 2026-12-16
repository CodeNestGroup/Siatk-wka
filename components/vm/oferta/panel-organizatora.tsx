"use client"

/**
 * Panel organizatora w laptopie (/o-aplikacji, sekcja „Dla organizatora”)
 *
 * Co to jest: trzy zakładki (kreator meczów, skład i rezerwa, zawodnicy) nad laptopem, w którym
 *   przenika się zrzut odpowiedniego ekranu panelu admina. Strona do tej pory pokazywała głównie
 *   widok zawodnika, a kupuje organizator.
 * Eksportuje: PanelOrganizatora().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Zrzuty public/img/oferta/panel-*.webp (1600×1000 = 1280×800 @1,25) zrobione 2026-12-16 na tymczasowym
 *   koncie admina (usuniętym zaraz potem). Nazwiska zmyślone; pulpitu z kwotami kasy celowo nie ma,
 *   a z kreatora usunięty testowy szablon z bazy.
 * - Zakładki jako przyciski z aria-pressed (jak galeria), bez roli tablist — prostsza obsługa klawiaturą.
 */
import { useState } from "react"

const EKRANY = [
  { plik: "panel-kreator", tytul: "Kreator meczów", opis: "Szablon, termin, składka i miejsce. Kilka piątków naraz." },
  { plik: "panel-mecze", tytul: "Skład i rezerwa", opis: "Dopisujesz, przesuwasz i od razu widzisz wolne miejsca." },
  { plik: "panel-zawodnicy", tytul: "Zawodnicy", opis: "Stały skład, kolejka rezerwy i akceptacja nowych kont." },
]

export function PanelOrganizatora() {
  const [aktywny, ustaw] = useState(0)
  return (
    <div className="of-panel">
      <ul className="of-panel-zakladki">
        {EKRANY.map((e, i) => (
          <li key={e.plik}>
            <button type="button" aria-pressed={i === aktywny} onClick={() => ustaw(i)}>
              <b>{e.tytul}</b>
              <span>{e.opis}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="of-laptop">
        <div className="of-laptop-ekran">
          {EKRANY.map((e, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe WebP
            <img
              key={e.plik}
              src={`/img/oferta/${e.plik}.webp`}
              alt={i === aktywny ? `Panel organizatora: ${e.tytul}` : ""}
              aria-hidden={i !== aktywny}
              width={1600}
              height={1000}
              loading="lazy"
              decoding="async"
              className={i === aktywny ? "jest" : undefined}
            />
          ))}
        </div>
        <div className="of-laptop-podstawa" aria-hidden="true" />
      </div>
    </div>
  )
}
