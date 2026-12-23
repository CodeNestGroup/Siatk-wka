/**
 * POST /api/auth/logowanie — logowanie e-mailem i hasłem (nowa wersja appki)
 *
 * Co to jest: sprawdza e-mail i hasło funkcją `verify_login` w bazie (bcrypt w Postgresie,
 * hasło nigdy nie trafia do kodu appki w postaci hasha) i przy sukcesie ustawia ciasteczko
 * sesji httpOnly (lib/sesja.ts).
 * Robi: { email, haslo } → 200 { zawodnik } | 400 brak danych | 401 zły e-mail lub hasło |
 * 403 konto czeka na zatwierdzenie lub jest nieaktywne | 429 za dużo prób | 500 błąd serwera.
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi:
 * - Ten sam komunikat dla „nie ma takiego e-maila” i „złe hasło” — inaczej formularz zdradza,
 *   kto ma konto w grupie. „Czeka na zatwierdzenie” pokazujemy dopiero po poprawnym haśle.
 * - Limit prób w bazie (lib/limit-prob.ts, tabela auth_attempts) — wspólny dla wszystkich instancji
 *   na Vercelu. Wcześniej był w pamięci procesu i każda instancja liczyła od zera.
 * - Dwa liczniki: IP + e-mail (10 prób / 15 min) i sam e-mail (30 prób / 15 min). Drugi działa,
 *   nawet gdy ktoś zmienia IP. Próbę doliczamy PRZED sprawdzeniem hasła: przy „sprawdź licznik, potem
 *   dolicz” wiele żądań wysłanych naraz widziało ten sam stary licznik i omijało limit. Licznik konta
 *   rusza dopiero, gdy para IP + e-mail mieści się w limicie, żeby jedno IP nie zablokowało cudzego konta.
 *   Koszt: atakujący z wielu IP może na 15 min zablokować logowanie na cudze konto.
 *   IP bierzemy z lib/ip-klienta.ts (nie z pierwszego wpisu X-Forwarded-For, który podaje klient).
 */
import { NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { ipKlienta } from "@/lib/ip-klienta"
import { policzProbe, wyczyscProby } from "@/lib/limit-prob"
import { czyAdminRola, ustawSesje } from "@/lib/sesja"

const OKNO_MS = 15 * 60 * 1000
const MAX_PROB = 10 // na parę IP + e-mail
const MAX_PROB_KONTO = 30 // na sam e-mail, z dowolnych IP

type WynikVerify = { error?: "not_found" | "wrong_password" | "pending"; id?: string; full_name?: string | null; email?: string | null; phone?: string | null; role_id?: number | null }

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown; haslo?: unknown } | null
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : ""
  const haslo = typeof body?.haslo === "string" ? body.haslo : ""
  if (!email || !haslo || email.length > 254 || haslo.length > 200) {
    return NextResponse.json({ blad: "Wpisz adres e-mail i hasło." }, { status: 400 })
  }

  const kluczProby = `${ipKlienta(request)}|${email}`
  const kluczKonta = `konto|${email}`
  // Zapytania po kolei, nie w Promise.all (pooler Supabase — patrz CLAUDE.md).
  if ((await policzProbe(kluczProby, OKNO_MS)) > MAX_PROB || (await policzProbe(kluczKonta, OKNO_MS)) > MAX_PROB_KONTO) {
    return NextResponse.json({ blad: "Za dużo nieudanych prób. Spróbuj ponownie za 15 minut." }, { status: 429 })
  }

  try {
    const [przed] = await sql<{ odcisk: string }[]>`select md5(coalesce(password, '')) as odcisk from players where email = ${email}`
    const [wiersz] = await sql<{ wynik: WynikVerify }[]>`select verify_login(${email}, ${haslo}) as wynik`
    const w = wiersz?.wynik

    // „pending” sprawdzamy najpierw: verify_login zwraca je bez `id`, więc warunek `!w.id` niżej
    // dawał oczekującym mylące 401 „zły e-mail lub hasło” zamiast informacji o akceptacji.
    if (w?.error === "pending") {
      await wyczyscProby(kluczProby)
      await wyczyscProby(kluczKonta)
      return NextResponse.json({ blad: "Twoje konto czeka na zatwierdzenie przez administratora." }, { status: 403 })
    }
    if (!w || w.error === "not_found" || w.error === "wrong_password" || !w.id) {
      return NextResponse.json({ blad: "Nieprawidłowy e-mail lub hasło." }, { status: 401 })
    }

    // Hasło było dobre, więc to nie zgadywanie.
    await wyczyscProby(kluczProby)
    await wyczyscProby(kluczKonta)

    // verify_login nie sprawdza statusu — dezaktywowane konto (player_status_id = 2) zatrzymujemy tutaj,
    // dopiero po poprawnym haśle, żeby nie zdradzać, kto ma konto.
    const [st] = await sql<{ status: number | null }[]>`select player_status_id as status from players where id = ${w.id}`
    if (st?.status === 3) {
      return NextResponse.json({ blad: "Twoje konto czeka na zatwierdzenie przez administratora." }, { status: 403 })
    }
    if (st?.status === 2) {
      return NextResponse.json({ blad: "To konto jest nieaktywne. Skontaktuj się z administratorem." }, { status: 403 })
    }

    await ustawSesje(w.id, przed?.odcisk)
    return NextResponse.json({
      zawodnik: { id: w.id, full_name: w.full_name ?? null, email: w.email ?? null, phone: w.phone ?? null, role_id: w.role_id ?? null, admin: czyAdminRola(w.role_id) },
    })
  } catch (e) {
    console.error("[auth/logowanie]", e instanceof Error ? e.message : e)
    return NextResponse.json({ blad: "Nie udało się zalogować. Spróbuj ponownie za chwilę." }, { status: 500 })
  }
}
