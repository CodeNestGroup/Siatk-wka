/**
 * PATCH /api/ustawienia — zapis profilu albo powiadomień zalogowanego zawodnika (nowa wersja appki)
 *
 * Co to jest: body `{ profil: { nazwa, email, telefon } }` albo `{ powiadomienia: { ogloszenia?, przypomnienia? } }`.
 * Robi: 200 { ok, profil? } | 400/409 { blad } (walidacja, zajęty e-mail) | 401 bez sesji | 500.
 * Używany przez: app/ustawienia/ustawienia-ekran.tsx (autozapis po wyjściu z pola i przełączniki).
 * Uwagi: reguły w lib/ustawienia.ts.
 */
import { NextResponse } from "next/server"
import { BladZapisu } from "@/lib/mecze"
import { pobierzZalogowanego } from "@/lib/sesja"
import { zapiszPowiadomienia, zapiszProfil } from "@/lib/ustawienia"

export const dynamic = "force-dynamic"
const BEZ_CACHE = { "Cache-Control": "no-store" }

export async function PATCH(request: Request) {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401, headers: BEZ_CACHE })
    const body = (await request.json().catch(() => null)) as { profil?: Record<string, unknown>; powiadomienia?: Record<string, unknown> } | null
    if (body?.profil) {
      const profil = await zapiszProfil(ja.id, { nazwa: body.profil.nazwa, email: body.profil.email, telefon: body.profil.telefon })
      return NextResponse.json({ ok: true, profil }, { headers: BEZ_CACHE })
    }
    if (body?.powiadomienia) {
      await zapiszPowiadomienia(ja.id, body.powiadomienia)
      return NextResponse.json({ ok: true }, { headers: BEZ_CACHE })
    }
    return NextResponse.json({ blad: "Brak danych do zapisania." }, { status: 400, headers: BEZ_CACHE })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status, headers: BEZ_CACHE })
    console.error("[ustawienia]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zapisać zmian." }, { status: 500, headers: BEZ_CACHE })
  }
}
