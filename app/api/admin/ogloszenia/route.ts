/**
 * POST /api/admin/ogloszenia — nowe ogłoszenie dodane przez admina
 *
 * Co to jest: body { tytul, tresc, idKategorii, idMeczu, przypiete, push } → nowe ogłoszenie
 * z autorem = zalogowany admin.
 * Robi: 200 { id, dane } | 400 złe dane | 401/403 | 500.
 * Używany przez: app/admin/ogloszenia/ogloszenia-admina-ekran.tsx.
 * Uwagi: przypięcie odpina inne ogłoszenia; push (jeśli włączony) idzie po zapisie.
 */
import { dodajOgloszenie, sprawdzPola } from "@/lib/admin-ogloszenia"
import { obsluzAdmina } from "./wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "dodaj", async (ja, body) => dodajOgloszenie(await sprawdzPola(body), ja.id))
}
