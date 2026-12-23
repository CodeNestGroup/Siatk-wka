/**
 * Nieznany adres (404)
 *
 * Co to jest: polski ekran zamiast domyślnego angielskiego, z powrotem do meczów.
 * Używa: components/vm/ekran-bledu.tsx.
 */
import type { Metadata } from "next"
import { EkranBledu } from "@/components/vm/ekran-bledu"

export const metadata: Metadata = { title: "Nie ma takiej strony · ESCO VolleyManager" }

export default function NieMaStrony() {
  return <EkranBledu tytul="Nie ma takiej strony" opis="Link jest niepełny albo strona została usunięta." />
}
