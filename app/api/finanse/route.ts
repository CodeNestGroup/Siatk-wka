/**
 * GET /api/finanse — „Moje płatności” zalogowanego zawodnika (nowa wersja appki)
 *
 * Co to jest: składki za rozegrane mecze ze statusem, depozyt, sezony, sposoby płatności.
 * Robi: 200 Finanse | 401 bez sesji | 500.
 * Używany przez: app/finanse/finanse-ekran.tsx (odświeżenie po zgłoszeniu wpłaty).
 * Uwagi: reguły w lib/finanse.ts.
 */
import { NextResponse } from "next/server"
import { pobierzFinanse } from "@/lib/finanse"
import { pobierzZalogowanego } from "@/lib/sesja"

export const dynamic = "force-dynamic"
const BEZ_CACHE = { "Cache-Control": "no-store" }

export async function GET() {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401, headers: BEZ_CACHE })
    return NextResponse.json(await pobierzFinanse(ja.id), { headers: BEZ_CACHE })
  } catch (e) {
    console.error("[finanse]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się wczytać płatności." }, { status: 500, headers: BEZ_CACHE })
  }
}
