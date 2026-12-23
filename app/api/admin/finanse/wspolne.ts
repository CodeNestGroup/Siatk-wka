/**
 * Wspólna obsługa API finansów admina (/api/admin/finanse/**)
 *
 * Co to jest: opakowanie tras — sprawdza sesję i uprawnienia admina, czyta JSON, łapie błędy
 * i po udanej akcji odsyła świeże dane ekranu (operacje, zaległości, depozyty).
 * Eksportuje: obsluzAdmina(req, nazwa, akcja).
 * Używany przez: app/api/admin/finanse/route.ts, [id]/route.ts, zaplacone/route.ts, przypomnij/route.ts.
 * Uwagi: 401 bez sesji, 403 nie-admin, 400 zły JSON, kody BladZapisu, 500 reszta.
 *   Wzorzec jak app/api/admin/zawodnicy/wspolne.ts; DELETE nie ma treści, więc go nie parsujemy.
 */
import { NextResponse } from "next/server"
import { swiezeDane } from "../swieze-dane"
import { pobierzDaneFinansowAdmina } from "@/lib/admin-finanse"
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
    if (req.method !== "GET" && req.method !== "DELETE") {
      try { body = (await req.json()) ?? {} } catch { return NextResponse.json({ blad: "Nieprawidłowe dane." }, { status: 400 }) }
    }
    const wynik = (await akcja(ja, body)) ?? {}
    return NextResponse.json({ ...wynik, dane: await swiezeDane(() => pobierzDaneFinansowAdmina()) })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status })
    console.error(`[admin/finanse/${nazwa}]`, e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zapisać zmian. Spróbuj ponownie." }, { status: 500 })
  }
}
