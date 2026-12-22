/**
 * POST / DELETE /api/finanse/[id]/zgloszenie — zgłoszenie wpłaty za mecz (nowa wersja appki)
 *
 * Co to jest: POST { sposob: "blik" | "przelew" | "gotowka" } = „Oznacz jako wysłane” (status
 * „Czeka na potwierdzenie”), DELETE = cofnięcie zgłoszenia (np. „Cofnij” w toaście).
 * Zawodnik zgłasza tylko własną wpłatę — id z sesji. Potwierdza administrator (is_paid).
 * Robi: 200 Finanse (świeży stan) | 400 złe dane | 401 bez sesji | 404 brak składki za ten mecz |
 * 409 już opłacone / migracja nieuruchomiona | 500.
 * Używany przez: starsze, jeszcze otwarte wersje ekranu Finanse; obecna woła /api/finanse/zgloszenie (kilka meczów naraz).
 * Uwagi: wymaga supabase/zgloszenie-wplaty-migration.sql; reguły w lib/finanse.ts.
 */
import { NextResponse } from "next/server"
import { cofnijZgloszenie, pobierzFinanse, SPOSOBY, zglosWplate, type KodSposobu } from "@/lib/finanse"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { pobierzZalogowanego } from "@/lib/sesja"

type Kontekst = { params: Promise<{ id: string }> }
const BEZ_CACHE = { "Cache-Control": "no-store" }

async function obsluz(req: Request, ctx: Kontekst, akcja: "zglos" | "cofnij") {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401, headers: BEZ_CACHE })
    const { id } = await ctx.params
    if (!czyUuid(id)) return NextResponse.json({ blad: "Nieprawidłowy mecz." }, { status: 400, headers: BEZ_CACHE })

    if (akcja === "zglos") {
      const dane = (await req.json().catch(() => null)) as { sposob?: unknown } | null
      const sposob = typeof dane?.sposob === "string" && (SPOSOBY as readonly string[]).includes(dane.sposob) ? (dane.sposob as KodSposobu) : null
      if (!sposob) return NextResponse.json({ blad: "Wybierz sposób płatności." }, { status: 400, headers: BEZ_CACHE })
      await zglosWplate([id], ja.id, sposob)
    } else {
      await cofnijZgloszenie([id], ja.id)
    }
    return NextResponse.json(await pobierzFinanse(ja.id), { headers: BEZ_CACHE })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status, headers: BEZ_CACHE })
    console.error(`[finanse/${akcja}]`, e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zapisać zgłoszenia wpłaty." }, { status: 500, headers: BEZ_CACHE })
  }
}

export async function POST(req: Request, ctx: Kontekst) {
  return obsluz(req, ctx, "zglos")
}

export async function DELETE(req: Request, ctx: Kontekst) {
  return obsluz(req, ctx, "cofnij")
}
