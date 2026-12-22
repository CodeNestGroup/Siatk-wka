/**
 * Zgłoszenia grup na darmowy miesiąc — logika serwerowa
 *
 * Co to jest: zapis zgłoszenia z /wyprobuj i lista dla admina (tabela trial_requests, supabase/zgloszenia-grup.sql).
 * Eksportuje: typ ZgloszenieGrupy, zapiszZgloszenieGrupy(z), pobierzZgloszeniaGrup() (null = brak tabeli), czyBrakTabeli(e).
 * Używany przez: app/api/wyprobuj/route.ts, app/admin/zgloszenia/page.tsx.
 * Uwagi:
 * - Listę wolno pobrać dopiero po sprawdzeniu, że zalogowany jest adminem (guard w page.tsx).
 * - Nie mylić z lib/zgloszenia.ts (zgłoszenia wpłat i nieobecności zawodników).
 */
import { sql } from "@/lib/db"

export type ZgloszenieGrupy = { id: string; imie: string; email: string; grupa: string; ile: number; od: string /* ISO */ }

/** Postgres: 42P01 = tabela nie istnieje, czyli migracja nie była jeszcze uruchomiona. */
export const czyBrakTabeli = (e: unknown) => (e as { code?: string } | null)?.code === "42P01"

export async function zapiszZgloszenieGrupy(z: Omit<ZgloszenieGrupy, "id" | "od">) {
  await sql`
    insert into trial_requests (contact_name, email, group_name, players_count)
    values (${z.imie}, ${z.email}, ${z.grupa}, ${z.ile})`
}

export async function pobierzZgloszeniaGrup(): Promise<ZgloszenieGrupy[] | null> {
  try {
    const lista = await sql<ZgloszenieGrupy[]>`
      select id::text, contact_name as imie, email, group_name as grupa, players_count as ile, created_at as od
      from trial_requests order by created_at desc limit 200`
    return lista.map((z) => ({ ...z, od: new Date(z.od).toISOString() }))
  } catch (e) {
    if (czyBrakTabeli(e)) return null
    throw e
  }
}
