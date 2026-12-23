/**
 * Zajęte dane konta — czytelny komunikat zamiast „Nie udało się zapisać”
 *
 * Co to jest: zamienia błąd unikalności z tabeli players (kod 23505) na BladZapisu 409 z powodem.
 * Eksportuje: zajeteNaBlad(e) — do `.catch(zajeteNaBlad)`; inne błędy rzuca dalej bez zmian.
 * Używany przez: lib/admin-zawodnicy.ts, lib/ustawienia.ts, app/api/auth/rejestracja/route.ts.
 * Uwagi: baza pilnuje unikalności imienia i nazwiska, e-maila oraz telefonu. Kod sprawdzał wcześniej tylko
 *   e-mail, więc druga osoba o tym samym nazwisku albo numerze dostawała błąd 500 bez wyjaśnienia.
 */
import { BladZapisu } from "@/lib/mecze"

const POWODY: Record<string, string> = {
  players_full_name_key: "Jest już zawodnik o tym imieniu i nazwisku. Dopisz coś, co ich odróżni.",
  players_email_key: "Ten adres e-mail ma już inne konto.",
  players_phone_key: "Ten numer telefonu ma już inne konto.",
}

export function zajeteNaBlad(e: unknown): never {
  const b = e as { code?: unknown; constraint_name?: unknown } | null
  const powod = b?.code === "23505" ? POWODY[String(b.constraint_name)] : undefined
  throw powod ? new BladZapisu(409, powod) : e
}
