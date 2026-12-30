/**
 * GET /api/auth/ja — kto jest zalogowany (nowa wersja appki)
 *
 * Co to jest: odczytuje ciasteczko sesji i zwraca świeże dane zawodnika z bazy.
 * Robi: 200 { zawodnik } | 401 { zawodnik: null } gdy brak sesji, wygasła albo konto nieaktywne.
 * Raz na dobę przedłuża sesję o kolejne 30 dni (pyta o nią każdy ekran, więc kto używa appki, zostaje zalogowany).
 * Używany przez: components/vm/use-sesja.ts (rama appki, menu konta), app/logowanie/page.tsx.
 * Uwagi: no-store — odpowiedź zależy od ciasteczka, nie może trafić do żadnego cache.
 */
import { NextResponse } from "next/server"
import { pobierzIPrzedluz } from "@/lib/sesja"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const zawodnik = await pobierzIPrzedluz()
    return NextResponse.json({ zawodnik }, { status: zawodnik ? 200 : 401, headers: { "Cache-Control": "no-store" } })
  } catch (e) {
    console.error("[auth/ja]", e instanceof Error ? e.message : e)
    return NextResponse.json({ zawodnik: null, blad: "Błąd serwera." }, { status: 500, headers: { "Cache-Control": "no-store" } })
  }
}
