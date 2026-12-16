"use client"

/**
 * Galeria prawdziwych ekranów appki w telefonie (/o-aplikacji, sekcja „Aplikacja”)
 *
 * Co to jest: na komputerze telefon jest przyklejony (sticky) po prawej, a lista ekranów przewija się
 *   obok — pozycja, która mija środek okna, przełącza ekran w telefonie (wzorzec „scrollytelling”).
 *   Klik w pozycję przewija do niej. Na telefonie lista to rząd przycisków nad telefonem.
 * Eksportuje: GaleriaAplikacji().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Zrzuty (public/img/oferta/*.webp, 720×1464 = telefon 360×732 @2x) zrobione 2026-12-16 z działającej
 *   appki na koncie testowym. Prawdziwe nazwiska i nazwy testowych meczów podmienione na zmyślone
 *   przed zrobieniem zdjęcia. Po większej zmianie wyglądu appki trzeba je zrobić od nowa.
 * - Przystanek piłki [data-pilka="aplikacja"] siedzi w przyklejonej kolumnie, więc piłka czeka obok
 *   telefonu przez całe przewijanie galerii (scena 3D: components/vm/oferta/pilka-scena.ts).
 * - IntersectionObserver tylko od 961 px — na telefonie przyciski leżą w jednym rzędzie i wszystkie
 *   przecinałyby środek ekranu naraz.
 */
import { useEffect, useRef, useState } from "react"
import { Telefon } from "@/components/vm/oferta/telefon"

const EKRANY = [
  { plik: "bilet-boisko", tytul: "Najbliższy mecz", opis: "Licznik, wolne miejsca i zapis jednym kliknięciem." },
  { plik: "sklad", tytul: "Skład na boisku", opis: "Kto gra, widać od razu na koszulkach." },
  { plik: "terminarz", tytul: "Terminarz", opis: "Kolejne mecze i zgłaszanie nieobecności." },
  { plik: "ogloszenia", tytul: "Ogłoszenia", opis: "Wszystko od organizatora w jednym miejscu." },
  { plik: "finanse", tytul: "Finanse", opis: "Składki do zapłaty i depozyt." },
  { plik: "powiadomienia", tytul: "Powiadomienia", opis: "Przypomnienie w dniu meczu i nowe ogłoszenia." },
  { plik: "tryb-ciemny", tytul: "Tryb ciemny", opis: "Wygodny wieczorem, przed meczem." },
]

export function GaleriaAplikacji() {
  const [aktywny, ustaw] = useState(0)
  const lista = useRef<HTMLUListElement>(null)

  useEffect(() => {
    const szeroki = window.matchMedia("(min-width: 961px)")
    let obs: IntersectionObserver | undefined
    function podlacz() {
      obs?.disconnect()
      obs = undefined
      if (!szeroki.matches || !lista.current) return
      obs = new IntersectionObserver((wpisy) => {
        for (const w of wpisy) if (w.isIntersecting) ustaw(Number((w.target as HTMLElement).dataset.nr))
      }, { rootMargin: "-48% 0px -48% 0px" })
      lista.current.querySelectorAll("li").forEach((li) => obs!.observe(li))
    }
    podlacz()
    szeroki.addEventListener("change", podlacz)
    return () => {
      obs?.disconnect()
      szeroki.removeEventListener("change", podlacz)
    }
  }, [])

  function wybierz(i: number) {
    ustaw(i)
    if (!window.matchMedia("(min-width: 961px)").matches) return
    const li = lista.current?.children[i] as HTMLElement | undefined
    const ruch = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    li?.scrollIntoView({ behavior: ruch, block: "center" })
  }

  return (
    <div className="of-gal">
      <ul className="of-gal-lista" ref={lista}>
        {EKRANY.map((e, i) => (
          <li key={e.plik} data-nr={i}>
            <button type="button" aria-pressed={i === aktywny} onClick={() => wybierz(i)}>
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
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
              className={i === aktywny ? "of-gal-img jest" : i < aktywny ? "of-gal-img wyzej" : "of-gal-img"}
            />
          ))}
        </Telefon>
        <div className="of-pilka-stacja of-pilka-mala of-pilka-gal" data-pilka="aplikacja" data-pilka-obrot="-8,220" aria-hidden="true" />
      </div>
    </div>
  )
}
