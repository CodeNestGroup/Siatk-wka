/**
 * Regulamin (/regulamin) — strona dokumentu, dostępna bez logowania (link ze stopki).
 * Używa: components/vm/strona-dokumentu.tsx. Treść w przygotowaniu.
 */
import type { Metadata } from "next"
import { StronaDokumentu } from "@/components/vm/strona-dokumentu"

export const metadata: Metadata = { title: "Regulamin · ESCO VolleyManager" }

export default function Regulamin() {
  return <StronaDokumentu tytul="Regulamin" />
}
