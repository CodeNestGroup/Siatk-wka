/**
 * POST /api/admin/finanse/przypomnij — admin wysyła dłużnikom przypomnienie o zaległej składce
 *
 * Co to jest: przycisk „Przypomnij” w „Do załatwienia” (Finanse admina). Każdy zawodnik z zaległą
 * składką dostaje osobny push z kwotą i datami meczów (lib/admin-finanse.ts → przypomnijOZaleglych).
 * Robi: 200 { osoby, dotarlo, dane } | 401/403 | 500.
 * Używany przez: app/admin/finanse/finanse-admina-ekran.tsx.
 * Uwagi: wysyłka ręczna, bez crona — codzienne automatyczne przypomnienia byłyby spamem
 *   przy składkach, które admin i tak potwierdza gotówką na hali.
 */
import { przypomnijOZaleglych } from "@/lib/admin-finanse"
import { obsluzAdmina } from "../wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "przypomnij", async () => przypomnijOZaleglych())
}
