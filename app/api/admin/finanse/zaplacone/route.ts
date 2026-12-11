/**
 * POST /api/admin/finanse/zaplacone — admin oznacza zaległą składkę jako zapłaconą
 *
 * Co to jest: body { idMeczu, idGracza } → match_registrations.is_paid = true; przy meczu już
 * rozliczonym dopisuje wpływ „Składka: …” w kasie (lib/admin-finanse.ts → oznaczZaplacone).
 * Robi: 200 { nazwa, wplyw, dane } | 400 | 404 brak meczu | 409 już opłacone | 401/403 | 500.
 * Używany przez: app/admin/finanse/finanse-admina-ekran.tsx („Do załatwienia”).
 */
import { oznaczZaplacone } from "@/lib/admin-finanse"
import { obsluzAdmina } from "../wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "zaplacone", async (ja, body) =>
    oznaczZaplacone(String(body.idMeczu ?? ""), String(body.idGracza ?? ""), { id: ja.id, nazwa: ja.full_name?.trim() || "Organizator" }))
}
