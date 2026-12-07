/**
 * POST /api/admin/zawodnicy — nowy zawodnik dodany przez admina
 *
 * Co to jest: body { nazwa, email, telefon } → konto aktywne (role_id 2), poza kolejką powołań,
 * z wygenerowanym hasłem startowym.
 * Robi: 200 { id, haslo, dane } | 400 złe dane | 409 e-mail zajęty | 401/403 | 500.
 * Używany przez: app/admin/zawodnicy/zawodnicy-admina-ekran.tsx.
 * Uwagi: hasło wraca tylko w tej odpowiedzi — w bazie jest już zahashowane (trigger).
 */
import { dodajZawodnika, sprawdzNowego } from "@/lib/admin-zawodnicy"
import { obsluzAdmina } from "./wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "dodaj", async (_ja, body) => dodajZawodnika(sprawdzNowego(body)))
}
