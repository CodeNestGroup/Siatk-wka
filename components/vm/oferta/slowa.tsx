/**
 * Slowa — tekst nagłówka rozbity na słowa, które wchodzą po kolei z rozmycia do ostrości
 *
 * Co to jest: efekt z nagrania strony, które pokazał Mateusz (nagłówek pojawia się słowo po słowie,
 *   każde z mgły, z lekkim uniesieniem). Komponent tylko dzieli tekst; ruch robi CSS (app/o-aplikacji/strona.css,
 *   klasy os-slowo).
 * Eksportuje: Slowa({ tekst, od, start }).
 * Używany przez: app/o-aplikacji/page.tsx, components/vm/oferta/kreator-pokaz.tsx.
 * Uwagi:
 * - Czytnik ekranu dostaje całe zdanie (ukryte dla oczu .of-sr), a pojedyncze słowa są aria-hidden —
 *   inaczej niektóre czytniki czytałyby każde słowo osobno.
 * - start: wejście od razu po załadowaniu (hero). Bez start: gdy sekcja wejdzie na ekran (RuchStrony).
 * - od: numer pierwszego słowa, gdy nagłówek składa się z kilku kawałków (np. zaznaczone „zbiera się sam.”),
 *   żeby opóźnienia szły dalej po kolei.
 */
import { Fragment, type CSSProperties } from "react"

export function Slowa({ tekst, od = 0, start = false }: { tekst: string; od?: number; start?: boolean }) {
  const slowa = tekst.split(" ")
  return (
    <>
      <span className="of-sr">{tekst}</span>
      <span aria-hidden="true">
        {slowa.map((s, k) => (
          <Fragment key={k}>
            <span className={start ? "os-slowo os-slowo-start" : "os-slowo"} style={{ "--i": od + k } as CSSProperties}>
              {s}
            </span>
            {k < slowa.length - 1 ? " " : null}
          </Fragment>
        ))}
      </span>
    </>
  )
}
