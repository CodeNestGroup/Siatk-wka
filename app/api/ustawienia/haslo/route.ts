/**
 * POST /api/ustawienia/haslo — zmiana hasła zalogowanego zawodnika (nowa wersja appki)
 *
 * Co to jest: body `{ haslo }`; hasło musi spełniać REGULY_HASLA (lib/reguly-hasla.ts).
 * Robi: 200 { ok } | 400 { blad } | 401 bez sesji | 500.
 * Używany przez: app/ustawienia/ustawienia-ekran.tsx (karta „Hasło”).
 * Uwagi: hash liczy trigger w bazie przez set_player_password (lib/ustawienia.ts); hasła nie logujemy.
 *   Zmiana hasła wylogowuje inne urządzenia (lib/sesja.ts), a to dostaje świeże ciasteczko.
 */
import { NextResponse } from "next/server"
import { BladZapisu } from "@/lib/mecze"
import { pobierzZalogowanego, ustawSesje } from "@/lib/sesja"
import { zmienHaslo } from "@/lib/ustawienia"

export const dynamic = "force-dynamic"
const BEZ_CACHE = { "Cache-Control": "no-store" }

export async function POST(request: Request) {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401, headers: BEZ_CACHE })
    const body = (await request.json().catch(() => null)) as { haslo?: unknown } | null
    await zmienHaslo(ja.id, body?.haslo)
    // Nowe hasło unieważnia wszystkie sesje (lib/sesja.ts) — temu urządzeniu wydajemy świeżą.
    await ustawSesje(ja.id)
    return NextResponse.json({ ok: true }, { headers: BEZ_CACHE })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status, headers: BEZ_CACHE })
    console.error("[ustawienia/haslo]", e instanceof Error ? e.message : "błąd")
    return NextResponse.json({ blad: "Nie udało się zmienić hasła." }, { status: 500, headers: BEZ_CACHE })
  }
}
