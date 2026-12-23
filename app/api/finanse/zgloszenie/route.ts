/**
 * POST / DELETE /api/finanse/zgloszenie — jedna wpłata za jeden lub kilka meczów
 *
 * Co to jest: POST { mecze: id[], sposob: "blik" | "przelew" | "gotowka", kwota } = „Oznacz jako wysłane” dla
 * wszystkich podanych meczów naraz, DELETE { mecze: id[] } = cofnięcie całego zgłoszenia („Cofnij” w dymku).
 * Zawodnik zgłasza tylko własną wpłatę — id z sesji. Potwierdza administrator (is_paid).
 * Robi: 200 Finanse (świeży stan) | 400 złe dane | 401 bez sesji | 404 brak składki za któryś mecz |
 * 409 coś już opłacone, zmieniona kwota albo brak kolumn w bazie | 500.
 * Używany przez: app/finanse/finanse-ekran.tsx.
 * Uwagi:
 * - Wszystko albo nic: gdyby część meczów przeszła, suma zgłoszenia nie zgadzałaby się z przelewem.
 * - Stara trasa [id]/zgloszenie (jeden mecz) zostaje dla otwartych jeszcze starszych wersji ekranu.
 */
import { NextResponse } from "next/server"
import { cofnijZgloszenie, pobierzFinanse, SPOSOBY, zglosWplate, type KodSposobu } from "@/lib/finanse"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { pobierzZalogowanego } from "@/lib/sesja"

const BEZ_CACHE = { "Cache-Control": "no-store" }
const MAKS_MECZOW = 200 // przy 60 „Zapłać wszystko” odmawiało komuś, kto przelew już zrobił

async function obsluz(req: Request, akcja: "zglos" | "cofnij") {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401, headers: BEZ_CACHE })
    const dane = (await req.json().catch(() => null)) as { mecze?: unknown; sposob?: unknown; kwota?: unknown } | null
    const lista = Array.isArray(dane?.mecze) ? dane.mecze : []
    if (lista.length < 1 || lista.length > MAKS_MECZOW || !lista.every((x) => typeof x === "string" && czyUuid(x))) {
      return NextResponse.json({ blad: "Wybierz mecze, za które płacisz." }, { status: 400, headers: BEZ_CACHE })
    }
    const mecze = lista as string[]
    if (akcja === "zglos") {
      const sposob = SPOSOBY.find((s) => s === dane?.sposob) as KodSposobu | undefined
      if (!sposob) return NextResponse.json({ blad: "Wybierz sposób płatności." }, { status: 400, headers: BEZ_CACHE })
      if (typeof dane?.kwota !== "number" || !Number.isFinite(dane.kwota)) return NextResponse.json({ blad: "Brak kwoty wpłaty." }, { status: 400, headers: BEZ_CACHE })
      await zglosWplate(mecze, ja.id, sposob, dane.kwota)
    } else {
      await cofnijZgloszenie(mecze, ja.id)
    }
    return NextResponse.json(await pobierzFinanse(ja.id), { headers: BEZ_CACHE })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status, headers: BEZ_CACHE })
    console.error(`[finanse/zgloszenie/${akcja}]`, e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zapisać zgłoszenia wpłaty." }, { status: 500, headers: BEZ_CACHE })
  }
}

export async function POST(req: Request) {
  return obsluz(req, "zglos")
}

export async function DELETE(req: Request) {
  return obsluz(req, "cofnij")
}
