/**
 * Wspólna obsługa API zawodników admina (/api/admin/zawodnicy/**)
 *
 * Co to jest: opakowanie tras — sprawdza sesję i uprawnienia admina, czyta JSON, łapie błędy
 * i po udanej akcji odsyła świeże dane ekranu (lista zawodników), żeby lista od razu pokazała zmiany.
 * Eksportuje: obsluzAdmina(req, nazwa, akcja).
 * Używany przez: app/api/admin/zawodnicy/route.ts, [id]/route.ts.
 * Uwagi: 401 bez sesji, 403 nie-admin, 400 zły JSON, kody BladZapisu, 500 reszta.
 *   Ten sam wzorzec co app/api/admin/mecze/wspolne.ts, tylko z innymi danymi w odpowiedzi.
 */
import { NextResponse } from "next/server"
import { swiezeDane } from "../swieze-dane"
import { pobierzDaneZawodnikowAdmina } from "@/lib/admin-zawodnicy"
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
    if (req.method !== "GET") {
      try { body = (await req.json()) ?? {} } catch { return NextResponse.json({ blad: "Nieprawidłowe dane." }, { status: 400 }) }
    }
    const wynik = (await akcja(ja, body)) ?? {}
    if (req.method === "GET") return NextResponse.json(wynik)
    return NextResponse.json({ ...wynik, dane: await swiezeDane(() => pobierzDaneZawodnikowAdmina(ja.id)) })
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status })
    console.error(`[admin/zawodnicy/${nazwa}]`, e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zapisać zmian. Spróbuj ponownie." }, { status: 500 })
  }
}
