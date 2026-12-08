/**
 * PATCH /api/admin/sezon — admin zmienia nazwę aktywnego sezonu
 *
 * Co to jest: body { nazwa } → seasons.name aktywnego sezonu (lib/admin-sezon.ts → zmienNazweSezonu).
 * Robi: 200 { nazwa, dane } | 400 pusta/za długa nazwa | 404 brak aktywnego sezonu | 401/403 | 500.
 * Używany przez: app/admin/sezon/sezon-admina-ekran.tsx („Zmień nazwę”).
 */
import { zmienNazweSezonu } from "@/lib/admin-sezon"
import { obsluzAdmina } from "./wspolne"

export async function PATCH(req: Request) {
  return obsluzAdmina(req, "nazwa", async (_ja, body) => zmienNazweSezonu(body.nazwa))
}
