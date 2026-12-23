/**
 * Ustawienia całej grupy (tabela `group_settings`, supabase/ustawienia-grupy.sql)
 *
 * Co to jest: przełączniki wspólne dla wszystkich, które zmienia administrator. Na razie jeden: głosowanie na MVP.
 * Eksportuje: czyMvpWlaczone(), stanPrzelacznikaMvp(), ustawMvp(wlaczone).
 * Używany przez: lib/mvp.ts, lib/statystyki.ts, lib/zawodnicy.ts, lib/admin-sezon.ts, lib/admin-zawodnicy.ts,
 *   app/api/cron/mvp-vote-reminder, app/api/admin/ustawienia, app/admin/ustawienia/page.tsx.
 * Uwagi:
 * - Brak tabeli albo wiersza = włączone, więc appka działa tak samo przed uruchomieniem migracji.
 * - Wartości nie trzymamy w pamięci: na Vercelu działa kilka instancji i część osób widziałaby jeszcze stare ustawienie.
 */
import { sql } from "@/lib/db"
import { BladZapisu } from "@/lib/mecze"

// Istnienie tabeli sprawdzamy raz na minutę, dopóki jej nie ma (jak czyJestNieobecnosc w lib/zgloszenia.ts).
let tabela: { jest: boolean; kiedy: number } | null = null
async function czyJestTabela() {
  if (tabela && (tabela.jest || Date.now() - tabela.kiedy < 60_000)) return tabela.jest
  const [r] = await sql<{ jest: boolean }[]>`select to_regclass('public.group_settings') is not null as jest`
  tabela = { jest: !!r?.jest, kiedy: Date.now() }
  return tabela.jest
}

export async function czyMvpWlaczone(): Promise<boolean> {
  if (!(await czyJestTabela())) return true
  const [w] = await sql<{ wlaczone: boolean }[]>`select wlaczone from group_settings where klucz = 'mvp'`
  return w?.wlaczone ?? true
}

/** Stan do ustawień administratora; null = nie ma jeszcze tabeli, więc przełącznika nie pokazujemy. */
export async function stanPrzelacznikaMvp(): Promise<boolean | null> {
  return (await czyJestTabela()) ? czyMvpWlaczone() : null
}

export async function ustawMvp(wlaczone: unknown) {
  if (typeof wlaczone !== "boolean") throw new BladZapisu(400, "Nieprawidłowe dane.")
  if (!(await czyJestTabela())) throw new BladZapisu(409, "Tego ustawienia nie można jeszcze zapisać. Brakuje tabeli w bazie.")
  await sql`insert into group_settings (klucz, wlaczone) values ('mvp', ${wlaczone})
    on conflict (klucz) do update set wlaczone = excluded.wlaczone, updated_at = now()`
}
