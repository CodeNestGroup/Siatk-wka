/**
 * PATCH / DELETE /api/ogloszenia/[id]/komentarze/[kid] — edycja i usunięcie własnego komentarza
 *
 * Co to jest: zawodnik poprawia albo kasuje komentarz, który sam napisał pod ogłoszeniem; admin może
 * usunąć każdy komentarz (moderacja), ale edytować tylko własne.
 * Robi: PATCH body { tresc } → 200 { komentarze } | DELETE → 200 { komentarze } (świeża lista
 * komentarzy ogłoszenia) | 400 złe id / pusty lub za długi komentarz | 401 bez sesji |
 * 404 nie ma takiego komentarza albo nie jest Twój | 500.
 * Używany przez: app/ogloszenia/ogloszenia-ekran.tsx.
 * Uwagi: autora i rolę admina bierzemy z sesji, a lib/ogloszenia.ts zmienia tylko wiersz z author_id =
 * zalogowany (przy usuwaniu przez admina — dowolny), więc ręczne żądanie niczego więcej nie da.
 */
import { NextResponse } from "next/server"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { edytujKomentarz, pobierzKomentarze, usunKomentarz } from "@/lib/ogloszenia"
import { pobierzZalogowanego, type Zalogowany } from "@/lib/sesja"

type Ctx = { params: Promise<{ id: string; kid: string }> }

async function obsluz(ctx: Ctx, akcja: (id: string, kid: string, ja: Zalogowany) => Promise<void>) {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401 })
    const { id, kid } = await ctx.params
    if (!czyUuid(id) || !czyUuid(kid)) return NextResponse.json({ blad: "Nieprawidłowy komentarz." }, { status: 400 })
    await akcja(id, kid, ja)
    return NextResponse.json({ komentarze: await pobierzKomentarze(id, ja.id) })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status })
    console.error("[ogloszenia/komentarze/kid]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zapisać zmiany komentarza." }, { status: 500 })
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  const body = (await req.json().catch(() => null)) as { tresc?: unknown } | null
  const tresc = typeof body?.tresc === "string" ? body.tresc : ""
  return obsluz(ctx, (id, kid, ja) => edytujKomentarz(id, kid, ja.id, tresc))
}

export async function DELETE(_req: Request, ctx: Ctx) {
  return obsluz(ctx, (id, kid, ja) => usunKomentarz(id, kid, ja.id, ja.admin))
}
