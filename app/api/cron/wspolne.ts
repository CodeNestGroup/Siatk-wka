/**
 * Wspólne części zadań cron (/api/cron/*)
 *
 * Co to jest: sprawdzenie sekretu crona, dzisiejsza data w Polsce i odpowiedź z błędem.
 * Eksportuje: autoryzowany(request), dzisWPolsce(), poniedzialek(dzien), blad(e).
 * Używany przez: wszystkie trasy w app/api/cron/*.
 */
import { NextResponse } from "next/server"

export function autoryzowany(request: Request) {
  // Bez ustawionego CRON_SECRET porównanie dawało "Bearer undefined" — każdy mógł odpalić crona.
  const sekret = process.env.CRON_SECRET
  return !!sekret && request.headers.get("authorization") === `Bearer ${sekret}`
}

/** „Dziś” w polskiej strefie, niezależnie od godziny UTC, o której odpala się Vercel Cron. */
export const dzisWPolsce = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date())

/** Czy dzień RRRR-MM-DD to poniedziałek: przypomnienia, które nie muszą wracać codziennie. */
export const poniedzialek = (dzien: string) => new Date(dzien + "T12:00:00Z").getUTCDay() === 1

export const blad = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
