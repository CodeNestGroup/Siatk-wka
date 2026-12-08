/**
 * PATCH / DELETE /api/admin/ogloszenia/[id] — edycja i usuwanie ogłoszenia przez admina
 *
 * Co to jest: PATCH body { tytul, tresc, idKategorii, idMeczu, przypiete, push } zapisuje zmiany
 * (autor i data publikacji zostają), DELETE usuwa ogłoszenie razem z komentarzami.
 * Robi: 200 { dane } | 400 złe dane | 404 brak ogłoszenia | 401/403 | 500.
 * Używany przez: app/admin/ogloszenia/ogloszenia-admina-ekran.tsx.
 */
import { sprawdzPola, usunOgloszenie, zmienOgloszenie } from "@/lib/admin-ogloszenia"
import { obsluzAdmina } from "../wspolne"

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params
  return obsluzAdmina(req, "zmien", async (ja, body) => { await zmienOgloszenie(id, await sprawdzPola(body), ja.id) })
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params
  return obsluzAdmina(req, "usun", async () => { await usunOgloszenie(id) })
}
