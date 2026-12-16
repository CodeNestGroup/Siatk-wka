"use client"

/**
 * Wstawka „A zawodnicy mają aplikację” (/o-aplikacji, #aplikacja) — prawdziwe ekrany appki w telefonie
 *
 * Co to jest: telefon z czterema zrzutami appki zawodnika i krótka lista obok; klik przełącza ekran.
 *   Celowo mała sekcja: stronę kupuje organizator, więc główne sceny pokazują panel admina w laptopie.
 * Eksportuje: GaleriaAplikacji().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Zrzuty (public/img/oferta/*.webp, 720×1464 = telefon 360×732 @2x) zrobione 2026-12-16 z działającej
 *   appki na koncie testowym, z nazwiskami podmienionymi na zmyślone. Po większej zmianie wyglądu appki
 *   trzeba je zrobić od nowa.
 * - Przystanek piłki [data-pilka="aplikacja"] stoi obok telefonu (scena 3D: pilka-scena.ts).
 */
import { useState } from "react"
import { Telefon } from "@/components/vm/oferta/telefon"

const EKRANY = [
  { plik: "bilet-boisko", tytul: "Najbliższy mecz", opis: "Wolne miejsca i zapis jednym kliknięciem." },
  { plik: "sklad", tytul: "Skład na boisku", opis: "Kto gra, widać na koszulkach." },
  { plik: "powiadomienia", tytul: "Powiadomienia", opis: "Przypomnienie w dniu meczu." },
  { plik: "finanse", tytul: "Składki i depozyt", opis: "Każdy widzi, ile ma do zapłaty." },
]

export function GaleriaAplikacji() {
  const [aktywny, ustaw] = useState(0)
  return (
    <div className="of-gal">
      <ul className="of-gal-lista">
        {EKRANY.map((e, i) => (
          <li key={e.plik}>
            <button type="button" aria-pressed={i === aktywny} onClick={() => ustaw(i)}>
              <b>{e.tytul}</b>
              <span>{e.opis}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="of-gal-bok">
        <Telefon className="of-gal-tel">
          {EKRANY.map((e, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe WebP
            <img
              key={e.plik}
              src={`/img/oferta/${e.plik}.webp`}
              alt={i === aktywny ? `Ekran appki: ${e.tytul}` : ""}
              aria-hidden={i !== aktywny}
              width={720}
              height={1464}
              loading="lazy"
              decoding="async"
              className={i === aktywny ? "of-gal-img jest" : "of-gal-img"}
            />
          ))}
        </Telefon>
        <div className="of-pilka-stacja of-pilka-mala of-pilka-gal" data-pilka="aplikacja" data-pilka-obrot="-8,220" aria-hidden="true" />
      </div>
    </div>
  )
}
