/**
 * GET /api/pulpit — dane pulpitu zawodnika (nowa wersja appki)
 *
 * Co to jest: mecze od roku wstecz w przód ze składami i statusem zalogowanego zawodnika.
 * Robi: 200 { mecze, teraz } | 401 bez sesji | 500 błąd serwera.
 * Używany przez: app/pulpit/pulpit-ekran.tsx (po zapisie/wypisie i przy odświeżeniu).
 * Uwagi: `teraz` (czas serwera) pozwala liczyć odliczanie niezależnie od zegara w telefonie.
 */
import { NextResponse } from "next/server"
import { pobierzMeczePulpitu } from "@/lib/mecze"
import { pobierzZalogowanego } from "@/lib/sesja"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401 })
    const mecze = await pobierzMeczePulpitu(ja.id)
    return NextResponse.json({ mecze, teraz: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } })
  } catch (e) {
    console.error("[pulpit]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się wczytać meczów." }, { status: 500 })
  }
}
