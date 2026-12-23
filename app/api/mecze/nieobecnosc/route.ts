/**
 * POST / DELETE /api/mecze/nieobecnosc — zgłoszenie i cofnięcie nieobecności zalogowanego zawodnika
 *
 * Co to jest: POST { mecze: id[], okres?: { od, do }, zostaja?: id[] } zgłasza nieobecność na te mecze (wypis, jeśli był zapis, ze zwrotem
 * depozytu, + ślad w match_absences dla admina), a `okres` zapamiętuje także dla meczów dodanych później
 * (lib/okresy-nieobecnosci.ts); wtedy lista meczów może być pusta.
 * DELETE { mecze: id[], zapisz?: id[], okres?: id, zMeczami?: true } cofa zgłoszenie i okres (`zMeczami` =
 * razem z nieobecnością na wszystkich meczach w tym okresie, „Cofnij” przy okresie na pulpicie);
 * mecze z `zapisz` (te, z których zgłoszenie wypisało — „Cofnij” w toaście) dostają zapis z powrotem.
 * Zawodnik zmienia tylko własne zgłoszenia — id gracza bierzemy z sesji, nigdy z treści żądania.
 * Robi: 200 { wypisane, dodane, pominiete, zwroty, mecze, okresy, nowyOkres, teraz } | 400 złe dane | 401 bez sesji | 503 brak tabeli | 500.
 * Używany przez: app/pulpit/pulpit-ekran.tsx (okno „Zgłoś nieobecność”, szczegóły meczu).
 * Uwagi:
 * - Jeden mecz = jedna transakcja (lib/mecze.ts), po kolei, nie Promise.all (pooler Supabase).
 * - Mecz, którego nie da się zmienić (odwołany, rozliczony, rozpoczęty, nie istnieje), trafia do
 *   `pominiete` zamiast przerywać całość. Ponowny zapis może trafić na rezerwę, jeśli skład się zapełnił.
 */
import { NextResponse } from "next/server"
import { BladZapisu, cofnijNieobecnosc, czyUuid, pobierzMeczePulpitu, zapiszNaMecz, zglosNieobecnosc } from "@/lib/mecze"
import { meczeWOkresie, pobierzOkresy, sprawdzOkres, usunOkres, zapiszOkres } from "@/lib/okresy-nieobecnosci"
import { pobierzZalogowanego } from "@/lib/sesja"
import { czyJestNieobecnosc } from "@/lib/zgloszenia"

const listaId = (v: unknown) => (Array.isArray(v) && v.length <= 200 && v.every((x) => typeof x === "string" && czyUuid(x)) ? [...new Set(v as string[])] : null)

async function obsluz(req: Request, akcja: "zglos" | "cofnij") {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401 })
    const body = (await req.json().catch(() => null)) as { mecze?: unknown; zapisz?: unknown; okres?: unknown; zostaja?: unknown; zMeczami?: unknown } | null
    const mecze = listaId(body?.mecze)
    const zapisz = body?.zapisz === undefined ? [] : listaId(body.zapisz)
    const zOkresem = body?.okres !== undefined
    if (!mecze || (mecze.length === 0 && !zOkresem) || !zapisz) return NextResponse.json({ blad: "Nieprawidłowa lista meczów." }, { status: 400 })
    if (!(await czyJestNieobecnosc())) return NextResponse.json({ blad: "Zgłaszanie nieobecności nie jest jeszcze włączone." }, { status: 503 })

    // Najpierw okres: złe daty mają zatrzymać całość, zanim wypiszemy kogokolwiek z meczu.
    let nowyOkres: string | null = null
    let dodane: string[] = []
    if (zOkresem && akcja === "zglos") {
      const okres = sprawdzOkres(body?.okres)
      nowyOkres = await zapiszOkres(ja.id, okres)
      // `zostaja` = mecze z tego okresu, na których zawodnik jednak będzie. Reszty, której nie ma na żadnej z list, nie widział.
      const zostaja = listaId(body?.zostaja)
      if (zostaja) dodane = await meczeWOkresie(ja.id, okres, [...mecze, ...zostaja])
      mecze.push(...dodane)
    }
    else if (zOkresem) {
      if (typeof body?.okres !== "string" || !czyUuid(body.okres)) return NextResponse.json({ blad: "Nieprawidłowy okres." }, { status: 400 })
      await usunOkres(body.okres, ja.id, body.zMeczami === true)
    }

    const wypisane: string[] = []
    const pominiete: string[] = []
    let zwroty = 0
    for (const id of mecze) {
      try {
        if (akcja === "zglos") {
          const w = await zglosNieobecnosc(id, ja.id)
          if (w.wypisany) wypisane.push(id)
          if (w.zwrot) zwroty++
        } else if (zapisz.includes(id)) await zapiszNaMecz(id, ja.id)
        else await cofnijNieobecnosc(id, ja.id)
      } catch (e) {
        if (!(e instanceof BladZapisu)) throw e
        pominiete.push(id)
      }
    }
    const lista = await pobierzMeczePulpitu(ja.id)
    const okresy = await pobierzOkresy(ja.id)
    return NextResponse.json({ wypisane, dodane, pominiete, zwroty, mecze: lista, okresy, nowyOkres, teraz: new Date().toISOString() })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status })
    console.error(`[mecze/nieobecnosc/${akcja}]`, e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: akcja === "zglos" ? "Nie udało się zgłosić nieobecności." : "Nie udało się cofnąć zgłoszenia." }, { status: 500 })
  }
}

export async function POST(req: Request) {
  return obsluz(req, "zglos")
}

export async function DELETE(req: Request) {
  return obsluz(req, "cofnij")
}
