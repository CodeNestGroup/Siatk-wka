"use client"

/**
 * Galeria prawdziwych ekranów appki w telefonie (/o-aplikacji, sekcja „Aplikacja”)
 *
 * Co to jest: lista ekranów po lewej, telefon po prawej. Klik w pozycję przesuwa w telefonie
 *   odpowiedni zrzut (krótkie przejście w bok, jak przy zmianie ekranu w appce).
 * Eksportuje: GaleriaAplikacji().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Zrzuty (public/img/oferta/*.webp, 720×1463) pochodzą z designu A z Claude Design — są z działającej
 *   appki, nazwiska zmyślone. Po większej zmianie wyglądu appki trzeba je zrobić od nowa.
 * - Wszystkie obrazy leżą jeden na drugim, widoczny ma opacity 1 — przejście bez skoku układu.
 *   Pierwszy ładuje się od razu, reszta leniwie.
 */
import { useState } from "react"
import { Telefon } from "@/components/vm/oferta/telefon"

const EKRANY = [
  { plik: "bilet-boisko", tytul: "Najbliższy mecz", opis: "Licznik, wolne miejsca i zapis jednym kliknięciem." },
  { plik: "lista-zawodnikow", tytul: "Kto gra", opis: "Skład i rezerwa w kolejności zapisów." },
  { plik: "terminarz", tytul: "Terminarz", opis: "Kolejne mecze i Twój status na każdym." },
  { plik: "moje-zapisy", tytul: "Moje zapisy", opis: "Opłacone i nieopłacone składki." },
  { plik: "ogloszenia", tytul: "Ogłoszenia", opis: "Wszystko od organizatora w jednym miejscu." },
  { plik: "ogloszenie-komentarze", tytul: "Komentarze", opis: "Pytania pod ogłoszeniem zamiast na czacie." },
  { plik: "powiadomienia", tytul: "Powiadomienia", opis: "Przypomnienie w dniu meczu i nowe ogłoszenia." },
  { plik: "tryb-ciemny", tytul: "Tryb ciemny", opis: "Wygodny wieczorem, przed meczem." },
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
      <Telefon className="of-gal-tel">
        {EKRANY.map((e, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe WebP
          <img
            key={e.plik}
            src={`/img/oferta/${e.plik}.webp`}
            alt={i === aktywny ? `Ekran appki: ${e.tytul}` : ""}
            aria-hidden={i !== aktywny}
            width={720}
            height={1463}
            loading={i === 0 ? "eager" : "lazy"}
            decoding="async"
            className={i === aktywny ? "of-gal-img jest" : i < aktywny ? "of-gal-img lewo" : "of-gal-img"}
          />
        ))}
      </Telefon>
    </div>
  )
}
