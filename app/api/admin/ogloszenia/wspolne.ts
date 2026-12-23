/**
 * Obsługa API ogłoszeń admina (/api/admin/ogloszenia/**)
 *
 * Co to jest: wspólna obsługa z app/api/admin/obsluga.ts ze świeżymi danymi tego ekranu w odpowiedzi.
 * Eksportuje: obsluzAdmina(req, nazwa, akcja).
 * Używany przez: app/api/admin/ogloszenia/route.ts, [id]/route.ts.
 */
import { pobierzDaneOgloszenAdmina } from "@/lib/admin-ogloszenia"
import { obslugaAdmina } from "../obsluga"

export const obsluzAdmina = obslugaAdmina("ogloszenia", () => pobierzDaneOgloszenAdmina())
