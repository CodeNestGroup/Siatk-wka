/**
 * Co to jest: nagłówek sekcji z wejściem słowo po słowie.
 * Eksportuje: Slowa. Używany przez: stronę /o-aplikacji i pokaz panelu.
 * Uwagi: wejście uruchamia AktywnaSekcja przez data-wejdz. Czytnik dostaje jedno zdanie z aria-label, w DOM jest tylko jeden zestaw słów.
 */
import { Fragment, type CSSProperties } from "react"

export function Slowa({ id, tekst }: { id: string; tekst: string }) {
  return (
    <h2 id={id} aria-label={tekst} data-wejdz="slowa">
      <span aria-hidden="true">
        {tekst.split(" ").map((slowo, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span className="os-slowo" style={{ "--i": i } as CSSProperties}>{slowo}</span>
          </Fragment>
        ))}
      </span>
    </h2>
  )
}
