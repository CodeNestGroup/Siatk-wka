/**
 * PATCH / DELETE /api/admin/finanse/[id] — edycja i usuwanie operacji kasowej przez admina
 *
 * Co to jest: PATCH body { typ, tytul, kwota, data, kat, kto } zapisuje zmiany, DELETE usuwa operację.
 * Robi: 200 { dane } | 400 złe dane | 404 brak operacji | 401/403 | 500.
 * Używany przez: app/admin/finanse/finanse-admina-ekran.tsx.
 * Uwagi: zmienia tylko kasę — rozliczenie meczu i depozyty zawodników zostają bez zmian.
 */
import { sprawdzOperacje, usunOperacje, zmienOperacje } from "@/lib/admin-finanse"
import { obsluzAdmina } from "../wspolne"

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params
  return obsluzAdmina(req, "zmien", async (_ja, body) => { await zmienOperacje(id, await sprawdzOperacje(body)) })
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params
  return obsluzAdmina(req, "usun", async () => { await usunOperacje(id) })
}
