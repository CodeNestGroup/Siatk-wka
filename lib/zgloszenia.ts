/**
 * Czy baza ma opcjonalne części schematu: kolumny zgłoszenia wpłaty (supabase/zgloszenie-wplaty-migration.sql)
 * i tabelę nieobecności (supabase/nieobecnosci-migration.sql)
 *
 * Co to jest: po jednym sprawdzeniu w katalogu bazy, zapamiętywanym w procesie serwera.
 * Eksportuje: czyJestZgloszenie(), czyJestNieobecnosc().
 * Używany przez: lib/finanse.ts (zgłaszanie wpłat), lib/admin.ts i lib/admin-mecze.ts (wpłaty do potwierdzenia), lib/mecze.ts (odznaka „Wpłata wysłana”,
 * zgłoszenia nieobecności), lib/admin-mecze.ts (lista nieobecnych przy meczu).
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

// Tabela zgłoszeń nieobecności dochodzi migracją (supabase/nieobecnosci-migration.sql). Bez niej
// pulpit ukrywa „Zgłoś nieobecność”; po uruchomieniu migracji przycisk pojawi się sam, najpóźniej po minucie.
let tabela: { jest: boolean; kiedy: number } | null = null
export async function czyJestNieobecnosc() {
  if (tabela && (tabela.jest || Date.now() - tabela.kiedy < 60_000)) return tabela.jest
  const [r] = await sql<{ jest: boolean }[]>`select to_regclass('public.match_absences') is not null as jest`
  tabela = { jest: !!r?.jest, kiedy: Date.now() }
  return tabela.jest
}
