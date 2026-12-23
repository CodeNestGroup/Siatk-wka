/**
 * POST /api/mecze/[id]/mvp/odbior — zawodnik obejrzał ekran „Jesteś MVP!”
 *
 * Co to jest: zapisuje to w notification_reads, żeby gratulacje pokazały się tylko raz, także na innym urządzeniu.
 * Robi: 200 { ok } | 400 zły mecz | 401 bez sesji | 500.
 * Używany przez: components/vm/nagroda-mvp.tsx.
 * Uwagi: id zawodnika z sesji. Zapis nic nie daje osobie, która nie jest MVP.
 */
import { NextResponse } from "next/server"
import { czyUuid } from "@/lib/mecze"
import { odebranoNagrode } from "@/lib/mvp"
import { pobierzZalogowanego } from "@/lib/sesja"

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401 })
    const { id } = await ctx.params
    if (!czyUuid(id)) return NextResponse.json({ blad: "Nieprawidłowy mecz." }, { status: 400 })
    await odebranoNagrode(id, ja.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error("[mecze/mvp/odbior]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zapisać." }, { status: 500 })
  }
}
