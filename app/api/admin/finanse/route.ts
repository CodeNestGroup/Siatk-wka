/**
 * POST /api/admin/finanse — nowa operacja kasowa dodana przez admina
 *
 * Co to jest: body { typ: "in"|"out", tytul, kwota, data, kat, kto } → nowy wiersz w `transactions`.
 * Robi: 200 { id, dane } | 400 złe dane | 401/403 | 500.
 * Używany przez: app/admin/finanse/finanse-admina-ekran.tsx.
 */
import { dodajOperacje, sprawdzOperacje } from "@/lib/admin-finanse"
import { obsluzAdmina } from "./wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "dodaj", async (_ja, body) => dodajOperacje(await sprawdzOperacje(body)))
}
