/**
 * POST /api/ustawienia/haslo — zmiana hasła zalogowanego zawodnika (nowa wersja appki)
 *
 * Co to jest: body `{ haslo, obecne }`; nowe hasło musi spełniać REGULY_HASLA (lib/reguly-hasla.ts).
 * Robi: 200 { ok } | 400 { blad, podajObecne? } | 401 bez sesji | 429 za dużo prób | 500.
 * Używany przez: app/ustawienia/ustawienia-ekran.tsx (karta „Hasło”).
 * Uwagi: hash liczy trigger w bazie przez set_player_password (lib/ustawienia.ts); hasła nie logujemy.
 *   Obecne hasło jest wymagane, bo inaczej wystarczał cudzy odblokowany telefon, żeby przejąć konto.
 *   Wyjątek: hasło tymczasowe od admina (zmien_haslo), którym zawodnik przed chwilą się zalogował.
 *   Zgadywanie obecnego hasła hamuje limit 10 prób na 15 minut (lib/limit-prob.ts).
 *   Zmiana hasła wylogowuje inne urządzenia (lib/sesja.ts), a to dostaje świeże ciasteczko.
 */
import { NextResponse } from "next/server"
import { policzProbe, wyczyscProby } from "@/lib/limit-prob"
import { BladZapisu } from "@/lib/mecze"
import { pobierzZalogowanego, ustawSesje } from "@/lib/sesja"
import { sprawdzObecneHaslo, zmienHaslo } from "@/lib/ustawienia"

export const dynamic = "force-dynamic"
const BEZ_CACHE = { "Cache-Control": "no-store" }
const OKNO_MS = 15 * 60 * 1000
const MAX_PROB = 10

export async function POST(request: Request) {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401, headers: BEZ_CACHE })
    const body = (await request.json().catch(() => null)) as { haslo?: unknown; obecne?: unknown } | null
    if (!ja.zmien_haslo) {
      const obecne = typeof body?.obecne === "string" ? body.obecne : ""
      if (!obecne || obecne.length > 200) {
        return NextResponse.json({ blad: "Wpisz obecne hasło.", podajObecne: true }, { status: 400, headers: BEZ_CACHE })
      }
      const klucz = `zmiana-hasla|${ja.id}`
      if ((await policzProbe(klucz, OKNO_MS)) > MAX_PROB) {
        return NextResponse.json({ blad: "Za dużo prób. Spróbuj ponownie za 15 minut." }, { status: 429, headers: BEZ_CACHE })
      }
      if (!(await sprawdzObecneHaslo(ja.id, obecne))) {
        return NextResponse.json({ blad: "Obecne hasło jest nieprawidłowe.", podajObecne: true }, { status: 400, headers: BEZ_CACHE })
      }
      await wyczyscProby(klucz)
    }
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
