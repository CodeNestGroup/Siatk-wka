/**
 * Polityka prywatności (/polityka-prywatnosci) — strona dokumentu, dostępna bez logowania (link ze stopki).
 * Używa: components/vm/strona-dokumentu.tsx. Treść w przygotowaniu.
 */
import type { Metadata } from "next"
import { StronaDokumentu } from "@/components/vm/strona-dokumentu"

export const metadata: Metadata = { title: "Polityka prywatności · ESCO VolleyManager" }

export default function PolitykaPrywatnosci() {
  return <StronaDokumentu tytul="Polityka prywatności" />
}
