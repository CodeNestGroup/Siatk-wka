/**
 * PATCH /api/admin/ustawienia — admin włącza albo wyłącza głosowanie na MVP w całej grupie
 *
 * Co to jest: body { mvp: boolean } → group_settings (lib/ustawienia-grupy.ts).
 * Robi: 200 { dane: { mvp } } | 400 | 401 bez sesji | 403 nie-admin | 409 brak tabeli | 500.
 * Używany przez: app/ustawienia/ustawienia-ekran.tsx (trybAdmina, karta „Ustawienia grupy”).
 */
import { stanPrzelacznikaMvp, ustawMvp } from "@/lib/ustawienia-grupy"
import { obslugaAdmina } from "../obsluga"

const obsluzAdmina = obslugaAdmina("ustawienia", async () => ({ mvp: await stanPrzelacznikaMvp() }))

export async function PATCH(req: Request) {
  return obsluzAdmina(req, "mvp", async (_ja, body) => ustawMvp(body.mvp))
}
