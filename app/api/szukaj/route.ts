/**
 * GET /api/szukaj — dane dla globalnej wyszukiwarki (Ctrl+K)
 *
 * Co to jest: zwraca zawodników do indeksu wyszukiwarki w ramie appki.
 * Robi: 200 { admin, zawodnicy } | 401 bez sesji.
 * Używany przez: components/vm/app-shell.tsx (Wyszukiwarka, wczytuje przy pierwszym otwarciu).
 * Uwagi: wcześniej wyszukiwarka znała tylko sekcje appki — wpisanie imienia i nazwiska nic nie dawało.
 * no-store, bo odpowiedź zależy od ciasteczka sesji.
 */
import { NextResponse } from "next/server"
import { pobierzZalogowanego } from "@/lib/sesja"
import { pobierzIndeksZawodnikow } from "@/lib/szukaj"

export const dynamic = "force-dynamic"

export async function GET() {
  const naglowki = { "Cache-Control": "no-store" }
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Brak sesji." }, { status: 401, headers: naglowki })
    const admin = ja.admin
    return NextResponse.json({ admin, zawodnicy: await pobierzIndeksZawodnikow(admin) }, { headers: naglowki })
  } catch (e) {
    console.error("[szukaj]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Błąd serwera." }, { status: 500, headers: naglowki })
  }
}
