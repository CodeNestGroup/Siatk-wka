/**
 * Co to jest: ramka laptopa i typy danych ekranów oferty.
 * Eksportuje: Laptop oraz typy EkranPokazu i Strefa.
 * Robi: umieszcza przekazaną zawartość w ramce laptopa.
 * Używany przez: pokaz-przewijany.tsx i ekrany-oferty.ts.
 * Uwagi: współrzędne stref są podane w procentach zrzutu.
 *   Zrzuty wykonano w dniu 2026-12-16 z działającej appki na tymczasowym koncie (usuniętym zaraz potem), nazwiska
 *   podmienione na zmyślone, a kwoty (poza składką 25 zł), ogłoszenia i komentarze na przykładowe — przed
 *   zdjęciem, w przeglądarce. Po zmianie wyglądu appki zrobić je od nowa i sprawdzić strefy.
 */
"use client"

import type { ReactNode } from "react"

export type Strefa = { do: string; l: number; t: number; w: number; h: number; etykieta: string }
export type EkranPokazu = {
  plik: string
  tytul: string
  opis: string
  strefy?: Strefa[]
}

export function Laptop({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`os-laptop${className ? ` ${className}` : ""}`}>
      <div className="os-laptop-wieko">
        <div className="os-laptop-ekran">{children}</div>
      </div>
      <div className="os-laptop-podstawa" aria-hidden="true" />
    </div>
  )
}
