/**
 * POST /api/ogloszenia/[id]/komentarze — dodanie komentarza pod ogłoszeniem (nowa wersja appki)
 *
 * Co to jest: zapisuje komentarz zalogowanego zawodnika; autora bierzemy z sesji, nigdy z treści żądania.
 * Robi: body { tresc } → 200 { komentarze } (świeża lista komentarzy tego ogłoszenia) |
 * 400 złe id / pusty lub za długi komentarz | 401 bez sesji | 404 brak ogłoszenia | 500.
 * Używany przez: app/ogloszenia/ogloszenia-ekran.tsx.
 * Uwagi: reguły (limit długości) są w lib/ogloszenia.ts.
 */
import { NextResponse } from "next/server"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { dodajKomentarz, pobierzKomentarze } from "@/lib/ogloszenia"
import { pobierzZalogowanego } from "@/lib/sesja"

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401 })
    const { id } = await ctx.params
    if (!czyUuid(id)) return NextResponse.json({ blad: "Nieprawidłowe ogłoszenie." }, { status: 400 })
    const body = (await req.json().catch(() => null)) as { tresc?: unknown } | null
    const tresc = typeof body?.tresc === "string" ? body.tresc : ""

    await dodajKomentarz(id, ja.id, tresc)
    return NextResponse.json({ komentarze: await pobierzKomentarze(id, ja.id) })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status })
    console.error("[ogloszenia/komentarze]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się dodać komentarza." }, { status: 500 })
  }
}
