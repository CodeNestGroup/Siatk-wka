/**
 * POST/DELETE /api/push/subscribe — zapisywanie i usuwanie subskrypcji push
 *
 * Co to jest: endpoint API zarządzający subskrypcjami Web Push w tabeli `push_subscriptions`
 * (jeden rekord = jedno urządzenie/przeglądarka jednego gracza).
 * Eksportuje / robi: POST — zapisuje/aktualizuje subskrypcję (upsert po `endpoint`) dla danego
 * `playerId`; DELETE — usuwa subskrypcję po `endpoint` (np. przy wyłączeniu powiadomień).
 * Używany przez: `lib/push.ts` (`subscribeToPush`/`unsubscribeFromPush`), wywoływane z ustawień
 * powiadomień gracza w przeglądarce.
 * Uwagi:
 * - `endpoint` jest unikalny per przeglądarka, stąd upsert po nim — patrz komentarz niżej.
 * - Wymaga sesji (ciasteczko `vm_sesja`); id zawodnika bierzemy z sesji, a `playerId` z body
 *   ignorujemy. Wcześniej każdy mógł podpiąć urządzenie pod dowolnego zawodnika (i dostawać jego
 *   powiadomienia) albo usunąć cudzą subskrypcję. Stary ekran ustawień bez nowego logowania dostanie 401.
 * - Adres musi prowadzić do usługi push przeglądarki (lib/push-adres.ts), a jeden zawodnik ma najwyżej
 *   MAX_URZADZEN urządzeń: nadmiar kasujemy od najstarszych.
 * - DELETE usuwa tylko subskrypcję należącą do zalogowanego.
 * - Zapis przez postgres.js (lib/db.ts), nie kluczem anon — anon nie ma dostępu do `push_subscriptions`
 *   (supabase/zabezpiecz-anon-players-push.sql).
 */
import { NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { poprawnyAdresPush } from "@/lib/push-adres"
import { pobierzZalogowanego } from "@/lib/sesja"

const MAX_URZADZEN = 10

// Zapisuje (albo aktualizuje) subskrypcję Web Push jednego urządzenia/przeglądarki.
// `endpoint` jest unikalny per przeglądarka — upsert na nim pozwala temu samemu
// urządzeniu bezpiecznie "zasubskrybować się" wielokrotnie (np. po zalogowaniu na
// inne konto) bez duplikatów w bazie.
export async function POST(request: Request) {
  const ja = await pobierzZalogowanego().catch(() => null)
  if (!ja) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 })
  const body = await request.json().catch(() => null)
  const playerId = ja.id
  const subscription = body?.subscription

  if (!playerId || !subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    return NextResponse.json({ error: "Brak wymaganych danych subskrypcji" }, { status: 400 })
  }

  const pole = (v: unknown) => typeof v === "string" && v.length > 0 && v.length <= 2000
  if (!pole(subscription.endpoint) || !pole(subscription.keys.p256dh) || !pole(subscription.keys.auth) || !poprawnyAdresPush(subscription.endpoint)) {
    return NextResponse.json({ error: "Nieprawidłowe dane subskrypcji" }, { status: 400 })
  }

  try {
    await sql`
      insert into push_subscriptions (player_id, endpoint, p256dh, auth)
      values (${playerId}, ${subscription.endpoint}, ${subscription.keys.p256dh}, ${subscription.keys.auth})
      on conflict (endpoint) do update set player_id = excluded.player_id, p256dh = excluded.p256dh, auth = excluded.auth`
    await sql`
      delete from push_subscriptions where player_id = ${playerId} and endpoint <> ${subscription.endpoint} and id not in (
        select id from push_subscriptions where player_id = ${playerId} and endpoint <> ${subscription.endpoint}
        order by created_at desc, id limit ${MAX_URZADZEN - 1})`
  } catch (e) {
    console.error("[push/subscribe]", e instanceof Error ? e.message : e)
    return NextResponse.json({ error: "Nie udało się zapisać subskrypcji" }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

// Usunięcie subskrypcji tego urządzenia (np. gdy użytkownik wyłącza powiadomienia).
export async function DELETE(request: Request) {
  const ja = await pobierzZalogowanego().catch(() => null)
  if (!ja) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 })
  const body = await request.json().catch(() => null)
  const endpoint = body?.endpoint

  if (!endpoint) {
    return NextResponse.json({ error: "Brak endpointu" }, { status: 400 })
  }

  if (typeof endpoint !== "string") return NextResponse.json({ error: "Brak endpointu" }, { status: 400 })
  await sql`delete from push_subscriptions where endpoint = ${endpoint} and player_id = ${ja.id}`.catch(() => {})
  return NextResponse.json({ ok: true })
}
