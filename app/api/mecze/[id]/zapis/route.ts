/**
 * POST / DELETE /api/mecze/[id]/zapis — zapis i wypis zalogowanego zawodnika (nowa wersja appki)
 *
 * Co to jest: zapisuje (POST) albo wypisuje (DELETE) zalogowanego zawodnika z meczu.
 * Zawodnik może zmieniać tylko własny zapis — id bierzemy z sesji, nigdy z treści żądania.
 * Robi: 200 { wynik, mecze } (świeża lista meczów, żeby ekran od razu pokazał nowy skład) |
 * 400 złe id | 401 bez sesji | 404 brak meczu | 409 mecz odwołany/rozliczony/rozpoczęty | 500.
 * Używany przez: app/pulpit/pulpit-ekran.tsx.
 * Uwagi: reguły (depozyt, rezerwa, blokada podwójnego zapisu) są w lib/mecze.ts.
 */
import { NextResponse } from "next/server"
import { BladZapisu, czyUuid, pobierzMeczePulpitu, wypiszZMeczu, zapiszNaMecz } from "@/lib/mecze"
import { pobierzZalogowanego } from "@/lib/sesja"

type Kontekst = { params: Promise<{ id: string }> }

async function obsluz(ctx: Kontekst, akcja: "zapis" | "wypis") {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401 })
    const { id } = await ctx.params
    if (!czyUuid(id)) return NextResponse.json({ blad: "Nieprawidłowy mecz." }, { status: 400 })

    const wynik = akcja === "zapis" ? await zapiszNaMecz(id, ja.id) : await wypiszZMeczu(id, ja.id)
    const mecze = await pobierzMeczePulpitu(ja.id)
    return NextResponse.json({ wynik, mecze, teraz: new Date().toISOString() })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status })
    console.error(`[mecze/${akcja}]`, e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: akcja === "zapis" ? "Nie udało się zapisać na mecz." : "Nie udało się wypisać z meczu." }, { status: 500 })
  }
}

export async function POST(_req: Request, ctx: Kontekst) {
  return obsluz(ctx, "zapis")
}

export async function DELETE(_req: Request, ctx: Kontekst) {
  return obsluz(ctx, "wypis")
}
