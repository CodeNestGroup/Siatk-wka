/**
 * Obsługa API sezonu admina (/api/admin/sezon/**)
 *
 * Co to jest: wspólna obsługa z app/api/admin/obsluga.ts ze świeżymi danymi tego ekranu w odpowiedzi.
 * Eksportuje: obsluzAdmina(req, nazwa, akcja).
 * Używany przez: app/api/admin/sezon/route.ts, nowy/route.ts.
 */
import { pobierzDaneSezonuAdmina } from "@/lib/admin-sezon"
import { obslugaAdmina } from "../obsluga"

export const obsluzAdmina = obslugaAdmina("sezon", () => pobierzDaneSezonuAdmina())
