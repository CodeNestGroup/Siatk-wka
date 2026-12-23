/**
 * Obsługa API meczów admina (/api/admin/mecze/**)
 *
 * Co to jest: wspólna obsługa z app/api/admin/obsluga.ts ze świeżymi danymi tego ekranu w odpowiedzi.
 * Eksportuje: obsluzAdmina(req, nazwa, akcja).
 * Używany przez: app/api/admin/mecze/route.ts, [id]/route.ts, [id]/rozlicz/route.ts, [id]/druzyny/route.ts, zbiorczo/route.ts.
 */
import { pobierzDaneMeczowAdmina } from "@/lib/admin-mecze"
import { obslugaAdmina } from "../obsluga"

export const obsluzAdmina = obslugaAdmina("mecze", () => pobierzDaneMeczowAdmina())
