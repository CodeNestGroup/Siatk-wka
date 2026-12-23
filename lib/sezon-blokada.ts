/**
 * Wspólna blokada zmian sezonu i dodawania meczów
 *
 * Co to jest: blokada na czas transakcji (pg_advisory_xact_lock), jedna dla całej appki.
 * Eksportuje: zablokujSezon(tx).
 * Używany przez: lib/admin-sezon.ts (zakończenie sezonu), lib/admin-mecze.ts (kreator meczów).
 * Uwagi: bez niej dwóch adminów naraz zakładało dwa aktywne sezony, a mecz dodawany w tej samej chwili
 *   zostawał w zamkniętym sezonie. Przy okazji dwa kreatory nie zajmą tej samej hali w tym samym terminie.
 */
import type { Tx } from "@/lib/mecze"

export async function zablokujSezon(tx: Tx) {
  await tx`select pg_advisory_xact_lock(hashtext('sezon'))`
}
