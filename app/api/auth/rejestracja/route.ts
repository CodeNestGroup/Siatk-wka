/**
 * POST /api/auth/rejestracja — zakładanie konta przez nowego zawodnika
 *
 * Co to jest: zapisuje nowe konto w `players` jako oczekujące (role_id = 3, player_status_id = 3).
 * Admin zatwierdza je w /admin/zawodnicy?widok=pend (lib/admin-zawodnicy.ts); do tego czasu
 * logowanie zwraca 403 „czeka na zatwierdzenie” (verify_login → 'pending').
 * Robi: { imie, email, telefon?, haslo, strona?, zgoda } (zgoda = akceptacja polityki prywatności, musi być true;
 *   jej datę zapisujemy w players.privacy_accepted_at — wymaga supabase/zgoda-polityka-prywatnosci.sql) → 201 { ok } | 400 złe dane | 409 duplikat |
 * 429 za dużo prób | 500 błąd serwera. Po zapisie wysyła push do adminów (role_id = 1).
 * Używany przez: app/rejestracja/page.tsx.
 * Uwagi:
 * - Hasło wpisujemy jawnie — haszuje je trigger na `players.password` (bcrypt w bazie).
 *   Kolumny `password` nigdy nie selectujemy ani nie zwracamy.
 * - Bez captchy: `strona` to ukryte pole-pułapka — człowiek go nie widzi, bot zwykle wypełnia.
 *   Wtedy udajemy sukces bez zapisu, żeby bot nie wiedział, że go przejrzeliśmy.
 * - Limit prób: 5 na IP na godzinę, licznik w bazie (lib/limit-prob.ts) — wspólny dla instancji na Vercelu.
 *   Konto i tak nic nie może bez akceptacji admina.
 * - E-mail zapisujemy małymi literami, bo verify_login porównuje z lower(trim(email)).
 */
import { NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { ipKlienta } from "@/lib/ip-klienta"
import { policzProbe } from "@/lib/limit-prob"
import { BladZapisu } from "@/lib/mecze"
import { zajeteNaBlad } from "@/lib/zajete"
import { MAIL, BLAD_MAILA, REGULY_HASLA } from "@/lib/reguly-hasla"

const OKNO_MS = 60 * 60 * 1000
const MAX_PROB = 5
const tekst = (v: unknown) => (typeof v === "string" ? v.trim() : "")

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const imie = tekst(body?.imie).replace(/\s+/g, " ")
  const email = tekst(body?.email).toLowerCase()
  const telefon = tekst(body?.telefon)
  const haslo = typeof body?.haslo === "string" ? body.haslo : ""
  const pulapka = tekst(body?.strona)

  const ip = ipKlienta(request)
  if ((await policzProbe(`rej|${ip}`, OKNO_MS)) > MAX_PROB) {
    return NextResponse.json({ blad: "Za dużo prób rejestracji. Spróbuj ponownie za godzinę." }, { status: 429 })
  }

  // Bot wypełnił pole-pułapkę — udany wynik, ale nic nie zapisujemy.
  if (pulapka) return NextResponse.json({ ok: true }, { status: 201 })

  if (body?.zgoda !== true) {
    return NextResponse.json({ blad: "Zaakceptuj politykę prywatności, żeby założyć konto." }, { status: 400 })
  }

  if (imie.length < 3 || imie.length > 80 || !imie.includes(" ")) {
    return NextResponse.json({ blad: "Wpisz imię i nazwisko." }, { status: 400 })
  }
  if (!MAIL.test(email) || email.length > 254) return NextResponse.json({ blad: BLAD_MAILA }, { status: 400 })
  if (telefon && !/^\+?[\d\s-]{7,20}$/.test(telefon)) {
    return NextResponse.json({ blad: "Numer telefonu może mieć tylko cyfry, spacje, „-” i „+” na początku." }, { status: 400 })
  }
  if (haslo.length > 200 || !REGULY_HASLA.every((r) => r.test(haslo))) {
    return NextResponse.json({ blad: "Hasło nie spełnia wymagań." }, { status: 400 })
  }

  try {
    const [dubel] = await sql<{ po_mailu: boolean }[]>`
      select lower(trim(email)) = ${email} as po_mailu from players
      where lower(trim(email)) = ${email} or lower(trim(full_name)) = lower(${imie})
      limit 1`
    if (dubel) {
      return NextResponse.json(
        { blad: dubel.po_mailu ? "Konto z tym adresem e-mail już istnieje." : "Zawodnik o tym imieniu i nazwisku już jest w grupie. Napisz do administratora." },
        { status: 409 },
      )
    }

    await sql`
      insert into players (full_name, email, phone, password, role_id, player_status_id, privacy_accepted_at)
      values (${imie}, ${email}, ${telefon || null}, ${haslo}, 3, 3, now())`.catch(zajeteNaBlad)
  } catch (e) {
    if (e instanceof BladZapisu) return NextResponse.json({ blad: e.message }, { status: e.status })
    console.error("[auth/rejestracja]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się założyć konta. Spróbuj ponownie za chwilę." }, { status: 500 })
  }

  // Push do adminów — błąd wysyłki (np. brak kluczy VAPID) nie psuje rejestracji.
  // Import dynamiczny, bo lib/push-server ustawia klucze VAPID już przy załadowaniu modułu.
  try {
    const admini = await sql<{ id: string }[]>`select id::text from players where role_id = 1`
    if (admini.length) {
      const { sendPushToAll } = await import("@/lib/push-server")
      await sendPushToAll({
        title: "Nowe konto do akceptacji",
        body: `${imie} chce dołączyć do grupy.`,
        url: "/admin/zawodnicy?widok=pend",
        onlyPlayerIds: admini.map((a) => a.id),
      })
    }
  } catch (e) {
    console.error("[auth/rejestracja] push", e instanceof Error ? e.message : e)
  }

  return NextResponse.json({ ok: true }, { status: 201 })
}
