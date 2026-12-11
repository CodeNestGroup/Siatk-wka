/**
 * RODO (/rodo) — strona dokumentu, dostępna bez logowania (link ze stopki).
 * Używa: components/vm/strona-dokumentu.tsx. Treść w przygotowaniu.
 */
import type { Metadata } from "next"
import { StronaDokumentu } from "@/components/vm/strona-dokumentu"

export const metadata: Metadata = { title: "RODO · ESCO VolleyManager" }

export default function Rodo() {
  return <StronaDokumentu tytul="RODO" />
}
