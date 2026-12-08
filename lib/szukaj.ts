/**
 * Indeks globalnej wyszukiwarki (Ctrl+K) — logika serwerowa
 *
 * Co to jest: lista zawodników, po których szuka okno wyszukiwania w ramie appki.
 * Eksportuje: typ ZawodnikIndeksu, pobierzIndeksZawodnikow(admin).
 * Używany przez: app/api/szukaj/route.ts → components/vm/app-shell.tsx (Wyszukiwarka).
 * Uwagi:
 * - Admin widzi też nieaktywnych i czekających na akceptację; zawodnik tylko aktywnych.
 * - Zanonimizowane konta (password is null) pomijamy; samej kolumny password nigdy nie zwracamy.
 */
import { sql } from "@/lib/db"

export type ZawodnikIndeksu = { id: string; nazwa: string; status: "on" | "off" | "pend" }

export async function pobierzIndeksZawodnikow(admin: boolean): Promise<ZawodnikIndeksu[]> {
  const wiersze = await sql<{ id: string; nazwa: string | null; status_id: number | null; role_id: number | null }[]>`
    select p.id::text as id, p.full_name as nazwa, p.player_status_id as status_id, p.role_id
    from players p
    where p.password is not null
      and (${admin} or (p.player_status_id = 1 and coalesce(p.role_id, 2) <> 3))
    order by p.full_name`
  return wiersze
    .filter((w) => (w.nazwa ?? "").trim())
    .map((w) => ({
      id: w.id,
      nazwa: (w.nazwa ?? "").trim(),
      status: w.status_id === 3 || w.role_id === 3 ? "pend" : w.status_id === 2 ? "off" : "on",
    }))
}
