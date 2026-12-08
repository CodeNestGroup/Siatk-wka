/**
 * POST /api/admin/sezon/nowy — admin kończy aktywny sezon i zaczyna nowy
 *
 * Co to jest: body { nazwa, od } → zamyka aktywny sezon, zakłada nowy od daty `od`, przenosi do niego
 * mecze od tej daty i wysyła push do wszystkich (lib/admin-sezon.ts → zakonczSezon).
 * Robi: 200 { nazwa, przeniesione, dane } | 400 zła nazwa/data | 401/403 | 500.
 * Używany przez: app/admin/sezon/sezon-admina-ekran.tsx („Zakończ sezon”).
 */
import { zakonczSezon } from "@/lib/admin-sezon"
import { obsluzAdmina } from "../wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "nowy", async (_ja, body) => zakonczSezon(body.nazwa, body.od))
}
