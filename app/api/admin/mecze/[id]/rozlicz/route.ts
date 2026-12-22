/**
 * POST /api/admin/mecze/[id]/rozlicz — rozliczenie meczu z ekranu Mecze admina
 *
 * Co to jest: zapisuje wpłaty zmienione na ekranie, ustawia matches.is_settled i księguje gotówkę
 * zebraną za mecz w `transactions` — wszystko w jednej transakcji.
 * Body: { odciskZapisow, potwierdzonaGotowka[], cofnietaGotowka[] } (bez zmian: puste listy).
 * Robi: 200 { wplyw, dane } | 400 | 401/403 | 404 | 409 mecz odwołany/rozliczony/nierozpoczęty
 * albo skład lub wpłaty zmieniły się od otwarcia ekranu | 500.
 * Używany przez: app/admin/mecze/mecze-admina-ekran.tsx.
 */
import { rozliczMecz, sprawdzWplaty } from "@/lib/admin-mecze"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { obsluzAdmina } from "../../wspolne"

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return obsluzAdmina(req, "rozlicz", async (ja, body) => {
    const { id } = await ctx.params
    if (!czyUuid(id)) throw new BladZapisu(400, "Nieprawidłowy mecz.")
    const wplyw = await rozliczMecz(id, { id: ja.id, nazwa: ja.full_name?.trim() || "Organizator" }, sprawdzWplaty(body))
    return { wplyw }
  })
}
