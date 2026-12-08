/**
 * GET / POST /api/mecze/[id]/mvp — głosowanie na MVP meczu (nowa wersja appki)
 *
 * Co to jest: GET zwraca stan głosowania z perspektywy zalogowanego (wyniki, jego głos,
 * kandydaci), POST { naKogo } oddaje albo zmienia głos i zwraca świeży stan.
 * Głosującego bierzemy z sesji, nigdy z treści żądania.
 * Robi: 200 StanMvp | 400 złe dane / głos na siebie | 401 bez sesji | 403 nie grał w meczu |
 * 404 brak meczu | 409 mecz odwołany albo jeszcze trwa | 500.
 * Używany przez: components/vm/szczegoly-meczu.tsx.
 * Uwagi: reguły w lib/mvp.ts (takie same jak w starej appce).
 */
import { NextResponse } from "next/server"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { oddajGlosMvp, pobierzStanMvp } from "@/lib/mvp"
import { pobierzZalogowanego } from "@/lib/sesja"

export const dynamic = "force-dynamic"

type Kontekst = { params: Promise<{ id: string }> }
const BEZ_CACHE = { "Cache-Control": "no-store" }

async function obsluz(req: Request, ctx: Kontekst, akcja: "odczyt" | "glos") {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401, headers: BEZ_CACHE })
    const { id } = await ctx.params
    if (!czyUuid(id)) return NextResponse.json({ blad: "Nieprawidłowy mecz." }, { status: 400, headers: BEZ_CACHE })

    if (akcja === "glos") {
      const dane = (await req.json().catch(() => null)) as { naKogo?: unknown } | null
      const naKogo = typeof dane?.naKogo === "string" ? dane.naKogo : ""
      if (!czyUuid(naKogo)) return NextResponse.json({ blad: "Wybierz zawodnika." }, { status: 400, headers: BEZ_CACHE })
      await oddajGlosMvp(id, ja.id, naKogo)
    }
    return NextResponse.json(await pobierzStanMvp(id, ja.id), { headers: BEZ_CACHE })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status, headers: BEZ_CACHE })
    console.error(`[mecze/mvp/${akcja}]`, e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: akcja === "glos" ? "Nie udało się zapisać głosu." : "Nie udało się wczytać głosowania." }, { status: 500, headers: BEZ_CACHE })
  }
}

export async function GET(req: Request, ctx: Kontekst) {
  return obsluz(req, ctx, "odczyt")
}

export async function POST(req: Request, ctx: Kontekst) {
  return obsluz(req, ctx, "glos")
}
