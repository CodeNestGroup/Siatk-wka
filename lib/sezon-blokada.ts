/**
 * Wspólna blokada zmian sezonu i dodawania meczów
 *
 * Co to jest: blokada na czas transakcji (pg_advisory_xact_lock), jedna dla całej appki.
 * Eksportuje: zablokujSezon(tx), sezonDnia(tx) — funkcja data → id sezonu.
 * Używany przez: lib/admin-sezon.ts (zakończenie sezonu), lib/admin-mecze.ts (kreator meczów).
 * Uwagi: bez niej dwóch adminów naraz zakładało dwa aktywne sezony, a mecz dodawany w tej samej chwili
 *   zostawał w zamkniętym sezonie. Przy okazji dwa kreatory nie zajmą tej samej hali w tym samym terminie.
 */
import type { Tx } from "@/lib/mecze"

export async function zablokujSezon(tx: Tx) {
  await tx`select pg_advisory_xact_lock(hashtext('sezon'))`
}

/** Sezon według daty meczu: nowy sezon można założyć z przyszłym początkiem, a mecz sprzed tej daty należy do poprzedniego. */
export async function sezonDnia(tx: Tx): Promise<(data: string) => string | null> {
  const sezony = await tx<{ id: string; od: string; aktywny: boolean }[]>`
    select id, to_char(started_at, 'YYYY-MM-DD') as od, closed_at is null as aktywny from seasons order by started_at desc, created_at desc`
  return (data) => (sezony.find((s) => s.od <= data) ?? sezony.find((s) => s.aktywny))?.id ?? null
}
