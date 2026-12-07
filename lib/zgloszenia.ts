/**
 * Czy baza ma kolumny zgłoszenia wpłaty (supabase/zgloszenie-wplaty-migration.sql)
 *
 * Co to jest: jedno sprawdzenie w information_schema, zapamiętywane w procesie serwera.
 * Eksportuje: czyJestZgloszenie().
 * Używany przez: lib/finanse.ts (zgłaszanie wpłat), lib/mecze.ts (odznaka „Wpłata wysłana”).
 * Uwagi: osobny moduł, żeby lib/mecze i lib/finanse nie importowały się nawzajem.
 */
import { sql } from "@/lib/db"

// Sprawdzenie kolumny raz na jakiś czas, a nie przy każdym żądaniu. Po uruchomieniu migracji
// przycisk „Oznacz jako wysłane” pojawi się sam, najpóźniej po minucie, bez restartu serwera.
let kolumny: { jest: boolean; kiedy: number } | null = null
export async function czyJestZgloszenie() {
  if (kolumny && (kolumny.jest || Date.now() - kolumny.kiedy < 60_000)) return kolumny.jest
  const [r] = await sql<{ n: number }[]>`
    select count(*)::int as n from information_schema.columns
    where table_name = 'match_registrations' and column_name in ('payment_reported_at', 'payment_method')
  `
  kolumny = { jest: r?.n === 2, kiedy: Date.now() }
  return kolumny.jest
}
