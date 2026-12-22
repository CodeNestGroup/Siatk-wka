/**
 * POST /api/wyprobuj — zgłoszenie grupy na darmowy miesiąc
 *
 * Co to jest: publiczny zapis formularza z /wyprobuj do tabeli trial_requests (supabase/zgloszenia-grup.sql).
 * Nie zakłada konta ani grupy: robi to człowiek po kontakcie.
 * Robi: { imie, email, grupa, ile, strona? } → 201 { ok } | 400 złe dane { blad, bledy } | 429 za dużo prób |
 *   503 brak tabeli w bazie | 500 błąd serwera. Po zapisie wysyła push do adminów (role_id = 1).
 * Używany przez: app/wyprobuj/formularz-proby.tsx.
 * Uwagi:
 * - `strona` to pole-pułapka jak w rejestracji: wypełnione → udajemy sukces bez zapisu.
 * - Domena e-maila musi istnieć w DNS (wyłapuje literówki typu gmail.con). Gdy DNS nie odpowiada, przepuszczamy zgłoszenie.
 * - Limit: 5 zgłoszeń na IP na godzinę (lib/limit-prob.ts).
 */
import { Resolver } from "node:dns/promises"
import { domainToASCII } from "node:url"
import { NextResponse } from "next/server"
import { czyBrakTabeli, zapiszZgloszenieGrupy } from "@/lib/admin-zgloszenia"
import { sql } from "@/lib/db"
import { ipKlienta } from "@/lib/ip-klienta"
import { policzProbe } from "@/lib/limit-prob"
import { sprawdzZgloszenie } from "@/lib/zgloszenie-grupy"

const OKNO_MS = 60 * 60 * 1000
const MAX_PROB = 5

async function domenaNieIstnieje(email: string) {
  try {
    await new Resolver({ timeout: 2000, tries: 1 }).resolveMx(domainToASCII(email.split("@")[1]))
    return false
  } catch (e) {
    return (e as { code?: string }).code === "ENOTFOUND"
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null

  if ((await policzProbe(`wyprobuj|${ipKlienta(request)}`, OKNO_MS)) > MAX_PROB) {
    return NextResponse.json({ blad: "Za dużo zgłoszeń z tego miejsca. Spróbuj ponownie za godzinę." }, { status: 429 })
  }

  // Bot wypełnił pole-pułapkę: udany wynik, ale nic nie zapisujemy.
  if (typeof body?.strona === "string" && body.strona.trim()) return NextResponse.json({ ok: true }, { status: 201 })

  const { bledy, ...z } = sprawdzZgloszenie(body)
  if (Object.keys(bledy).length) return NextResponse.json({ blad: "Popraw zaznaczone pola.", bledy }, { status: 400 })

  if (await domenaNieIstnieje(z.email)) {
    return NextResponse.json({ blad: "Popraw zaznaczone pola.", bledy: { email: "Ta domena nie istnieje. Sprawdź, czy w adresie nie ma literówki." } }, { status: 400 })
  }

  try {
    await zapiszZgloszenieGrupy(z)
  } catch (e) {
    console.error("[wyprobuj]", e instanceof Error ? e.message : e)
    return czyBrakTabeli(e)
      ? NextResponse.json({ blad: "Zgłoszenia są chwilowo wyłączone. Spróbuj ponownie później." }, { status: 503 })
      : NextResponse.json({ blad: "Nie udało się wysłać zgłoszenia. Spróbuj ponownie za chwilę." }, { status: 500 })
  }

  // Błąd wysyłki nie psuje zapisu. Import dynamiczny jak w rejestracji.
  try {
    const admini = await sql<{ id: string }[]>`select id::text from players where role_id = 1`
    if (admini.length) {
      const { sendPushToAll } = await import("@/lib/push-server")
      await sendPushToAll({
        title: "Nowa grupa chce wypróbować appkę",
        body: `${z.grupa || z.imie}, liczba zawodników: ${z.ile}`,
        url: "/admin/zgloszenia",
        onlyPlayerIds: admini.map((a) => a.id),
      })
    }
  } catch (e) {
    console.error("[wyprobuj] push", e instanceof Error ? e.message : e)
  }

  return NextResponse.json({ ok: true }, { status: 201 })
}
