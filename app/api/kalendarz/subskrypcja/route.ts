/**
 * POST /api/kalendarz/subskrypcja — włącza albo wyłącza „Mecze w kalendarzu” zalogowanego zawodnika
 *
 * Co to jest: body { wlaczony: boolean }.
 * Robi: 200 { wlaczony, sciezka } (ścieżka linku albo null) | 400 złe dane | 401 bez sesji | 500.
 * Używany przez: components/vm/kalendarz-meczow.tsx.
 * Uwagi: reguły w lib/kalendarz-meczow.ts.
 */
import { NextResponse } from "next/server"
import { przelaczKalendarz } from "@/lib/kalendarz-meczow"
import { pobierzZalogowanego } from "@/lib/sesja"

const BEZ_CACHE = { "Cache-Control": "no-store" }

export async function POST(req: Request) {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401, headers: BEZ_CACHE })
    const body = (await req.json().catch(() => null)) as { wlaczony?: unknown } | null
    if (typeof body?.wlaczony !== "boolean") return NextResponse.json({ blad: "Nieprawidłowe dane." }, { status: 400, headers: BEZ_CACHE })
    return NextResponse.json(await przelaczKalendarz(ja.id, body.wlaczony), { headers: BEZ_CACHE })
  } catch (e) {
    console.error("[kalendarz/subskrypcja]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zapisać zmian." }, { status: 500, headers: BEZ_CACHE })
  }
}
