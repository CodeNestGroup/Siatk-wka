/**
 * Wspólna obsługa API meczów admina (/api/admin/mecze/**)
 *
 * Co to jest: opakowanie tras — sprawdza sesję i uprawnienia admina, czyta JSON, łapie błędy
 * i po udanej akcji odsyła świeże dane ekranu, żeby lista od razu pokazała zmiany.
 * Eksportuje: obsluzAdmina(nazwa, akcja).
 * Używany przez: app/api/admin/mecze/route.ts, [id]/route.ts, [id]/rozlicz/route.ts, [id]/druzyny/route.ts, zbiorczo/route.ts.
 * Uwagi: 401 bez sesji, 403 nie-admin, 400 zły JSON, kody BladZapisu z lib/admin-mecze.ts, 500 reszta.
 */
import { NextResponse } from "next/server"
import { swiezeDane } from "../swieze-dane"
import { pobierzDaneMeczowAdmina } from "@/lib/admin-mecze"
import { BladZapisu } from "@/lib/mecze"
import { pobierzZalogowanego, type Zalogowany } from "@/lib/sesja"

export async function obsluzAdmina(
  req: Request,
  nazwa: string,
  akcja: (ja: Zalogowany, body: Record<string, unknown>) => Promise<Record<string, unknown> | void>,
) {
  try {
    const ja = await pobierzZalogowanego()
    if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401 })
    if (!ja.admin) return NextResponse.json({ blad: "Brak uprawnień admina." }, { status: 403 })
    let body: Record<string, unknown> = {}
    if (req.method !== "DELETE") {
      try { body = (await req.json()) ?? {} } catch { return NextResponse.json({ blad: "Nieprawidłowe dane." }, { status: 400 }) }
    }
    const wynik = (await akcja(ja, body)) ?? {}
    return NextResponse.json({ ...wynik, dane: await swiezeDane(() => pobierzDaneMeczowAdmina()) })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status })
    console.error(`[admin/mecze/${nazwa}]`, e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zapisać zmian. Spróbuj ponownie." }, { status: 500 })
  }
}
