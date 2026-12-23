/**
 * Połączenie z bazą danych (nowa wersja appki)
 *
 * Co to jest: jedno, współdzielone połączenie z PostgreSQL przez paczkę `postgres`, używane tylko
 * po stronie serwera (route handlery w app/api, server actions). Zapytania piszemy zwykłym SQL-em:
 * sql`select id, full_name from players where id = ${id}` — wartości w ${} idą jako parametry,
 * więc nie ma ryzyka SQL injection.
 * Eksportuje: `sql` (funkcja do zapytań, także sql.begin(...) dla transakcji), `sprawdzPolaczenie()`.
 * Używany przez: nowe API pod ekrany z components/vm (stare ekrany dalej używają lib/supabase.ts).
 * Uwagi:
 * - Adres bazy w zmiennej DATABASE_URL (.env.local i Vercel). Na razie to ta sama baza Supabase co stara
 *   appka, więc zmiany schematu muszą być tylko dodające (nowe tabele/kolumny), dopóki stara appka działa.
 * - Połączenie idzie z hasłem bazy, więc omija RLS — o tym, kto co może, decyduje kod API.
 * - Supabase „Transaction pooler” (port 6543) nie obsługuje prepared statements, stąd prepare: false.
 * - max_pipeline: 1 = następne zapytanie idzie połączeniem dopiero po odpowiedzi na poprzednie. Domyślnie
 *   sterownik wysyła ich do 100 z góry, a pooler Supabase (Supavisor przed 2.10) wtedy zawiesza połączenie:
 *   przy kilkudziesięciu zapytaniach naraz appka przestawała odpowiadać (test 22.12.2026). Nie usuwać bez powtórzenia takiego testu.
 * - Nigdy nie importuj tego pliku w komponencie "use client" — hasło do bazy trafiłoby do przeglądarki.
 * - W dev Next przeładowuje moduły przy każdej zmianie; trzymamy klienta w globalThis, żeby nie
 *   otwierać nowej puli połączeń przy każdym zapisie pliku.
 */
import postgres from "postgres"

if (typeof window !== "undefined") {
  throw new Error("lib/db.ts działa tylko na serwerze — nie importuj go w komponentach klienckich.")
}

type Klient = ReturnType<typeof postgres>

const globalny = globalThis as unknown as { __vmSql?: Klient }

function utworzKlienta(): Klient {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error("Brak DATABASE_URL — dodaj adres bazy do .env.local (Supabase → Project Settings → Database → Connection string).")
  }
  return postgres(url, {
    prepare: false,
    max_pipeline: 1,
    max: process.env.NODE_ENV === "production" ? 5 : 3,
    idle_timeout: 20,
    connect_timeout: 10,
  })
}

// Leniwie: klient powstaje przy pierwszym zapytaniu, nie przy imporcie — dzięki temu build
// (który importuje route handlery) nie wymaga DATABASE_URL.
function klient(): Klient {
  if (!globalny.__vmSql) globalny.__vmSql = utworzKlienta()
  return globalny.__vmSql
}

export const sql = new Proxy((() => {}) as unknown as Klient, {
  apply: (_cel, _this, argumenty) => (klient() as unknown as (...a: unknown[]) => unknown)(...argumenty),
  get: (_cel, klucz) => {
    const k = klient() as unknown as Record<PropertyKey, unknown>
    const wartosc = k[klucz]
    return typeof wartosc === "function" ? (wartosc as (...a: unknown[]) => unknown).bind(k) : wartosc
  },
})

/** Szybki test, czy baza odpowiada — zwraca nazwę bazy i wersję serwera. */
export async function sprawdzPolaczenie() {
  const [wiersz] = await sql<{ baza: string; wersja: string }[]>`select current_database() as baza, version() as wersja`
  return wiersz
}
