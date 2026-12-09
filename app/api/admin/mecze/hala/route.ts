/**
 * POST /api/admin/mecze/hala — poprawienie nazwy hali we wszystkich meczach
 *
 * Co to jest: body { stara, nowa } (pełna nazwa hali, np. „Hala ESCO, ul. Sportowa 1, Jaworze”).
 * Robi: 200 { zmienione, dane } | 400 złe dane | 404 brak meczów z tą halą | 401/403 | 500.
 * Używany przez: app/admin/mecze/kreator-meczu.tsx (krok „Miejsce”, „Popraw nazwę hali”).
 * Uwagi: hal nie ma w osobnej tabeli, to tekst matches.location (lib/admin-mecze.ts, zmienNazweHali).
 */
import { zmienNazweHali } from "@/lib/admin-mecze"
import { obsluzAdmina } from "../wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "hala", async (_ja, body) => ({ zmienione: await zmienNazweHali(body.stara, body.nowa) }))
}
