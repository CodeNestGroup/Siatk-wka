/**
 * POST /api/admin/mecze/zbiorczo — odwołanie albo usunięcie jednego lub kilku meczów
 *
 * Co to jest: body { akcja: "odwolaj" | "usun", ids: string[], powod?: string }.
 * Robi: 200 { dane } | 400 | 401/403 | 404 | 409 mecz nie jest nadchodzący (odwołanie) | 500.
 * Używany przez: app/admin/mecze/mecze-admina-ekran.tsx (przyciski w edycji i pasek „Zaznacz kilka”).
 * Uwagi: wszystko w jednej transakcji — przy błędzie żaden z zaznaczonych meczów się nie zmienia.
 */
import { odwolajMecze, usunMecze } from "@/lib/admin-mecze"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { obsluzAdmina } from "../wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "zbiorczo", async (ja, body) => {
    const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter((x): x is string => typeof x === "string" && czyUuid(x)))] : []
    // Wcześniej nadmiar był po cichu pomijany, a ekran pisał, że odwołano wszystkie.
    if (ids.length > 60) throw new BladZapisu(400, "Zaznacz najwyżej 60 meczów naraz.")
    if (!ids.length) throw new BladZapisu(400, "Nie zaznaczono meczów.")
    if (body.akcja === "odwolaj") await odwolajMecze(ids, typeof body.powod === "string" ? body.powod : "", ja.id)
    else if (body.akcja === "usun") await usunMecze(ids, ja.id)
    else throw new BladZapisu(400, "Nieznana akcja.")
  })
}
