/**
 * Obsługa API finansów admina (/api/admin/finanse/**)
 *
 * Co to jest: wspólna obsługa z app/api/admin/obsluga.ts ze świeżymi danymi tego ekranu w odpowiedzi.
 * Eksportuje: obsluzAdmina(req, nazwa, akcja).
 * Używany przez: app/api/admin/finanse/route.ts, [id]/route.ts, zaplacone/route.ts, przypomnij/route.ts.
 */
import { pobierzDaneFinansowAdmina } from "@/lib/admin-finanse"
import { obslugaAdmina } from "../obsluga"

export const obsluzAdmina = obslugaAdmina("finanse", () => pobierzDaneFinansowAdmina())
