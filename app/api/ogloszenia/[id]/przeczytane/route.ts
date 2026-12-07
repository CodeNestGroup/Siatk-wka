/**
 * POST /api/ogloszenia/[id]/przeczytane — oznaczenie ogłoszenia jako przeczytanego (nowa wersja appki)
 *
 * Co to jest: zapisuje w notification_reads, że zalogowany zawodnik obejrzał ogłoszenie
 * (gaśnie znaczek „Nowe” i maleje licznik przy zakładce, także w dzwonku starej appki).
 * Robi: 200 { ok: true } | 400 złe id | 401 bez sesji | 404 brak ogłoszenia | 500. Powtórne wywołanie nic nie zmienia.
 * Używany przez: app/ogloszenia/ogloszenia-ekran.tsx.
 */
import { NextResponse } from "next/server"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { oznaczPrzeczytane } from "@/lib/ogloszenia"
import { pobierzZalogowanego } from "@/lib/sesja"

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401 })
    const { id } = await ctx.params
    if (!czyUuid(id)) return NextResponse.json({ blad: "Nieprawidłowe ogłoszenie." }, { status: 400 })
    await oznaczPrzeczytane(id, ja.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status })
    console.error("[ogloszenia/przeczytane]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zapisać." }, { status: 500 })
  }
}
