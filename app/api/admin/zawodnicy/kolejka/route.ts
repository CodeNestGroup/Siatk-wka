/**
 * POST /api/admin/zawodnicy/kolejka — nowa kolejność stałego składu i rezerwy
 *
 * Co to jest: body { ids, przed } → `ids` to cała kolejka powołań po przestawieniu, `przed` to kolejność
 * widoczna na ekranie przed zmianą. Kto wypadł z `ids`, wraca do pozostałych aktywnych.
 * Robi: 200 { dane } | 400 złe dane | 409 kolejka zmieniona przez kogoś innego | 401/403 | 500.
 * Używany przez: app/admin/zawodnicy/zawodnicy-admina-ekran.tsx.
 * Uwagi: dotyczy tylko nowych meczów z kreatora, nie rusza istniejących zapisów i nie wysyła powiadomień.
 */
import { ulozKolejke } from "@/lib/admin-zawodnicy"
import { obsluzAdmina } from "../wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "kolejka", async (_ja, body) => ulozKolejke(body))
}
