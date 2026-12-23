/**
 * POST /api/admin/finanse/zaplacone — admin oznacza zaległą składkę jako zapłaconą
 *
 * Co to jest: body { mecze: id[], idGracza, kwota } (jeden mecz albo cały przelew za kilka; starsza postać:
 * { idMeczu, idGracza }) → match_registrations.is_paid = true; przy meczu już
 * rozliczonym dopisuje wpływ „Składka: …” w kasie (lib/admin-finanse.ts → oznaczZaplacone).
 * Robi: 200 { nazwa, wplyw, ile, dane } | 400 | 404 brak meczu | 409 już opłacone | 401/403 | 500.
 * Używany przez: app/admin/finanse/finanse-admina-ekran.tsx („Do załatwienia”).
 */
import { oznaczZaplacone } from "@/lib/admin-finanse"
import { obsluzAdmina } from "../wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "zaplacone", async (ja, body) =>
    oznaczZaplacone(
      (Array.isArray(body.mecze) ? body.mecze : [body.idMeczu]).map((x) => String(x ?? "")), String(body.idGracza ?? ""),
      { id: ja.id, nazwa: ja.full_name?.trim() || "Organizator" }, typeof body.kwota === "number" ? body.kwota : undefined,
      typeof body.zgloszenie === "string" ? body.zgloszenie : undefined,
    ))
}
