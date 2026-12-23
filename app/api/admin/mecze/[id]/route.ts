/**
 * PATCH /api/admin/mecze/[id] — zapis zmian meczu z ekranu Mecze admina
 *
 * Co to jest: zapisuje pola meczu (tytuł, termin, hala, składka, limit), skład i płatności.
 * Robi: 200 { dane } | 400 złe dane | 401/403 | 404 brak meczu | 409 konflikt danych lub statusu | 500.
 * Używany przez: app/admin/mecze/mecze-admina-ekran.tsx.
 * Uwagi: odciskZapisow chroni skład i wpłaty przed zapisem ze starego formularza.
 * Reguły (depozyt, kolejność zapisów, powiadomienia) w lib/admin-mecze.ts.
 */
import { sprawdzZmiany, zapiszZmianyMeczu } from "@/lib/admin-mecze"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { obsluzAdmina } from "../wspolne"

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return obsluzAdmina(req, "zmiany", async (ja, body) => {
    const { id } = await ctx.params
    if (!czyUuid(id)) throw new BladZapisu(400, "Nieprawidłowy mecz.")
    return zapiszZmianyMeczu(id, sprawdzZmiany(body), ja.id)
  })
}
