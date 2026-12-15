/**
 * Co to jest: POST /api/admin/mecze/[id]/druzyny — losowanie lub usunięcie podziału.
 * Robi: sprawdza sesję admina i mecz, po zapisie zwraca aktualne dane ekranu.
 * Używany przez: app/admin/mecze/mecze-admina-ekran.tsx.
 * Uwagi: 409 przy zmianie składu, odwołaniu lub rozliczeniu meczu.
 */
import { zapiszDruzyny } from "@/lib/admin-mecze"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { obsluzAdmina } from "../../wspolne"

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return obsluzAdmina(req, "druzyny", async (_, body) => {
    const { id } = await ctx.params
    if (!czyUuid(id)) throw new BladZapisu(400, "Nieprawidłowy mecz.")
    await zapiszDruzyny(id.toLowerCase(), body)
  })
}
