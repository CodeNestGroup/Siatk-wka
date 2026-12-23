/**
 * Obsługa API zawodników admina (/api/admin/zawodnicy/**)
 *
 * Co to jest: wspólna obsługa z app/api/admin/obsluga.ts ze świeżymi danymi tego ekranu w odpowiedzi.
 * Eksportuje: obsluzAdmina(req, nazwa, akcja).
 * Używany przez: app/api/admin/zawodnicy/route.ts, [id]/route.ts.
 */
import { pobierzDaneZawodnikowAdmina } from "@/lib/admin-zawodnicy"
import { obslugaAdmina } from "../obsluga"

export const obsluzAdmina = obslugaAdmina("zawodnicy", (ja) => pobierzDaneZawodnikowAdmina(ja.id))
