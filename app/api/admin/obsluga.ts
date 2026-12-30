/**
 * Wspólna obsługa API admina (/api/admin/**)
 *
 * Co to jest: opakowanie tras — sprawdza sesję i uprawnienia admina, czyta JSON, łapie błędy
 *   i po udanej akcji odsyła świeże dane ekranu, żeby lista od razu pokazała zmiany.
 * Eksportuje: obslugaAdmina(ekran, pobierzDane) — zwraca obsluzAdmina(req, nazwa, akcja).
 * Używany przez: app/api/admin/{mecze,finanse,ogloszenia,sezon,zawodnicy}/wspolne.ts.
 * Uwagi: 401 bez sesji, 403 nie-admin, 400 zły JSON, kody BladZapisu, 500 reszta. GET oddaje sam wynik, bez danych ekranu.
 *   Wcześniej każdy ekran miał własną kopię tego kodu, więc poprawkę uprawnień trzeba było wpisać w pięciu miejscach.
 */
import { NextResponse } from "next/server"
import { swiezeDane } from "./swieze-dane"
import { BladZapisu } from "@/lib/mecze"
import { pobierzZalogowanego, type Zalogowany } from "@/lib/sesja"

type Akcja = (ja: Zalogowany, body: Record<string, unknown>) => Promise<Record<string, unknown> | void>

export function obslugaAdmina(ekran: string, pobierzDane: (ja: Zalogowany) => Promise<unknown>) {
  return async function obsluzAdmina(req: Request, nazwa: string, akcja: Akcja) {
    try {
      const ja = await pobierzZalogowanego()
      if (!ja) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401 })
      if (!ja.admin) return NextResponse.json({ blad: "Brak uprawnień admina." }, { status: 403 })
      let body: Record<string, unknown> = {}
      if (req.method !== "GET" && req.method !== "DELETE") {
        try { body = (await req.json()) ?? {} } catch { return NextResponse.json({ blad: "Nieprawidłowe dane." }, { status: 400 }) }
      }
      const wynik = (await akcja(ja, body)) ?? {}
      if (req.method === "GET") return NextResponse.json(wynik)
      return NextResponse.json({ ...wynik, dane: await swiezeDane(() => pobierzDane(ja)) })
    } catch (e) {
      if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status })
      // Klasa 22 w Postgresie = zła wartość (np. liczba spoza zakresu, znak NUL w tekście). Ponawianie nic nie da, więc 400.
      if (e instanceof Error && /^22/.test(String((e as { code?: unknown }).code ?? ""))) {
        return NextResponse.json({ blad: "Nieprawidłowe dane. Sprawdź wpisane wartości." }, { status: 400 })
      }
      console.error(`[admin/${ekran}/${nazwa}]`, e instanceof Error ? e.message : e)
      return NextResponse.json({ blad: "Nie udało się zapisać zmian. Spróbuj ponownie." }, { status: 500 })
    }
  }
}
