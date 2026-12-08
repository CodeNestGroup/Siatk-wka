/**
 * POST /api/admin/mecze/[id]/rozlicz — rozliczenie meczu z ekranu Mecze admina
 *
 * Co to jest: ustawia matches.is_settled i księguje gotówkę zebraną za mecz w `transactions`.
 * Robi: 200 { wplyw, dane } | 400 | 401/403 | 404 | 409 mecz odwołany/rozliczony/nierozpoczęty | 500.
 * Używany przez: app/admin/mecze/mecze-admina-ekran.tsx.
 */
import { rozliczMecz } from "@/lib/admin-mecze"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { obsluzAdmina } from "../../wspolne"

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return obsluzAdmina(req, "rozlicz", async (ja) => {
    const { id } = await ctx.params
    if (!czyUuid(id)) throw new BladZapisu(400, "Nieprawidłowy mecz.")
    const wplyw = await rozliczMecz(id, { id: ja.id, nazwa: ja.full_name?.trim() || "Organizator" })
    return { wplyw }
  })
}
