/**
 * GET /api/auth/ja — kto jest zalogowany (nowa wersja appki)
 *
 * Co to jest: odczytuje ciasteczko sesji i zwraca świeże dane zawodnika z bazy.
 * Robi: 200 { zawodnik } | 401 { zawodnik: null } gdy brak sesji, wygasła albo konto nieaktywne.
 * Z ?przedluz raz na dobę przedłuża sesję o kolejne 30 dni. Tak pyta nagłówek na każdym ekranie, więc kto używa
 * appki, zostaje zalogowany. Inne pytania nie przedłużają, bo wylogowanie przerywa tylko te z nagłówka.
 * Używany przez: components/vm/use-sesja.ts (rama appki, menu konta), app/logowanie/page.tsx.
 * Uwagi: no-store — odpowiedź zależy od ciasteczka, nie może trafić do żadnego cache.
 */
import { NextResponse } from "next/server"
import { pobierzIPrzedluz, pobierzZalogowanego } from "@/lib/sesja"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  try {
    const zawodnik = new URL(request.url).searchParams.has("przedluz") ? await pobierzIPrzedluz() : await pobierzZalogowanego()
    return NextResponse.json({ zawodnik }, { status: zawodnik ? 200 : 401, headers: { "Cache-Control": "no-store" } })
  } catch (e) {
    console.error("[auth/ja]", e instanceof Error ? e.message : e)
    return NextResponse.json({ zawodnik: null, blad: "Błąd serwera." }, { status: 500, headers: { "Cache-Control": "no-store" } })
  }
}
