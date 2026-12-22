/**
 * Limity prób (logowanie, rejestracja) — liczniki w bazie
 *
 * Co to jest: wspólne liczniki prób w tabeli `auth_attempts` (supabase/limity-prob-migration.sql),
 * widoczne dla wszystkich instancji funkcji na Vercelu.
 * Eksportuje: ileProb(klucz, oknoMs), policzProbe(klucz, oknoMs), wyczyscProby(klucz).
 * Używany przez: app/api/auth/logowanie/route.ts, app/api/auth/rejestracja/route.ts, app/api/wyprobuj/route.ts.
 * Uwagi:
 * - Wcześniej liczniki były w pamięci procesu — każda instancja i każdy zimny start liczył od zera,
 *   więc limit praktycznie nie hamował zgadywania haseł.
 * - Klucz zapisujemy jako sha256 — w bazie nie leżą e-maile ani adresy IP.
 * - Okno jest stałe od pierwszej próby (`od`); po jego upływie następna próba zaczyna licznik od 1.
 * - Bez tabeli w bazie (migracja nieuruchomiona) wracamy do licznika w pamięci, jak dawniej, i raz logujemy ostrzeżenie.
 * - Serwerowe (lib/db.ts) — nie importować w komponentach klienta.
 */
import { createHash } from "node:crypto"
import { sql } from "@/lib/db"

const pamiec = new Map<string, { ile: number; od: number }>()
let ostrzezono = false
const skrot = (klucz: string) => createHash("sha256").update(klucz).digest("hex")
const sekundy = (oknoMs: number) => oknoMs / 1000

function zapasowy(e: unknown) {
  if (!ostrzezono) console.error("[limit-prob] brak tabeli auth_attempts? licznik w pamięci:", e instanceof Error ? e.message : e)
  ostrzezono = true
}

/** Liczba prób w bieżącym oknie (0, gdy okno minęło albo prób nie było). */
export async function ileProb(klucz: string, oknoMs: number): Promise<number> {
  const k = skrot(klucz)
  try {
    const [w] = await sql<{ ile: number }[]>`
      select ile from auth_attempts where klucz = ${k} and od > now() - make_interval(secs => ${sekundy(oknoMs)})`
    return w?.ile ?? 0
  } catch (e) {
    zapasowy(e)
    const p = pamiec.get(k)
    return p && Date.now() - p.od <= oknoMs ? p.ile : 0
  }
}

/** Dolicza próbę i zwraca liczbę prób w bieżącym oknie (razem z tą). */
export async function policzProbe(klucz: string, oknoMs: number): Promise<number> {
  const k = skrot(klucz)
  try {
    // Sprzątanie od czasu do czasu, żeby tabela nie rosła bez końca.
    if (Math.random() < 0.02) await sql`delete from auth_attempts where od < now() - interval '1 day'`
    const [w] = await sql<{ ile: number }[]>`
      insert into auth_attempts (klucz, ile, od) values (${k}, 1, now())
      on conflict (klucz) do update set
        ile = case when auth_attempts.od <= now() - make_interval(secs => ${sekundy(oknoMs)}) then 1 else auth_attempts.ile + 1 end,
        od = case when auth_attempts.od <= now() - make_interval(secs => ${sekundy(oknoMs)}) then now() else auth_attempts.od end
      returning ile`
    return w?.ile ?? 1
  } catch (e) {
    zapasowy(e)
    const teraz = Date.now()
    const p = pamiec.get(k)
    if (!p || teraz - p.od > oknoMs) pamiec.set(k, { ile: 1, od: teraz })
    else p.ile += 1
    if (pamiec.size > 5000) for (const [kk, v] of pamiec) if (teraz - v.od > oknoMs) pamiec.delete(kk)
    return pamiec.get(k)!.ile
  }
}

/** Zeruje licznik (np. po udanym logowaniu). */
export async function wyczyscProby(klucz: string) {
  const k = skrot(klucz)
  pamiec.delete(k)
  await sql`delete from auth_attempts where klucz = ${k}`.catch(zapasowy)
}
