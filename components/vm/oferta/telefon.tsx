/**
 * Ramka telefonu na stronie /o-aplikacji
 *
 * Co to jest: obudowa smartfona w prawdziwych proporcjach (ok. 9 : 19,5, jak 6-calowy telefon)
 *   z wyspą u góry. W środku dowolna treść: zrzut appki albo ekran blokady.
 * Eksportuje: Telefon({ children, className? }).
 * Używany przez: app/o-aplikacji/page.tsx, components/vm/oferta/pokaz-zapisu.tsx, galeria-aplikacji.tsx.
 * Uwagi: szerokość nadaje CSS (.of-tel), wysokość wynika z proporcji — telefon nie „kurczy się”
 *   w spłaszczony prostokąt jak w pierwszej wersji strony.
 */
import type { ReactNode } from "react"

export function Telefon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`of-tel${className ? ` ${className}` : ""}`}>
      <div className="of-tel-ekran">
        {children}
        <span className="of-tel-wyspa" aria-hidden="true" />
      </div>
    </div>
  )
}
