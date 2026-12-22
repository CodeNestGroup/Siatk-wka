/**
 * Co to jest: małe znaki powtarzane na stronie /o-aplikacji — koszulka z numerem i żółty znaczek „gotowe”.
 * Eksportuje: koszulka(numer, stan), ZNACZEK.
 * Używany przez: wejscie.tsx (karty pod oknem) i zeszyt.tsx (lista po przepisaniu).
 * Uwagi: krój jest ten sam co na boisku w appce (components/vm/koszulka.tsx), kolory stanów są w strona.css.
 */
import { KROJ, LAMOWKI } from "@/components/vm/koszulka"

export type StanKoszulki = "gra" | "wolna" | "nowa" | "dlug"

export const ZNACZEK = (
  <svg className="os-znaczek" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="12" /><path d="M7.2 12.5l3.2 3.2 6.4-7" />
  </svg>
)

export function koszulka(numer: number | string, stan: StanKoszulki) {
  return (
    <svg className={`os-koszulka os-koszulka-${stan}`} viewBox="0 0 100 94" aria-hidden="true">
      <path d={KROJ} />
      {stan !== "wolna" && <path className="os-lamowki" d={LAMOWKI} />}
      <text x="50" y="66" textAnchor="middle">{numer}</text>
    </svg>
  )
}
