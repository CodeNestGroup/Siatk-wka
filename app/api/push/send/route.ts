/**
 * POST /api/push/send — wysyłka powiadomienia push do zapisanych urządzeń
 *
 * Co to jest: endpoint API (Next.js Route Handler) wysyłający prawdziwe powiadomienie systemowe
 * (Web Push, VAPID) do wszystkich zapisanych subskrypcji w tabeli `push_subscriptions`.
 * Eksportuje / robi: POST — czyta `title`/`body`/`url` z body i deleguje faktyczną wysyłkę
 * do `sendPushToAll` (lib/push-server.ts). Pomija urządzenia wysyłającego admina.
 * 200 { ok, sent } | 400 brak/za długa treść | 401 bez sesji | 403 nie-admin.
 * Używany przez: `lib/push.ts` (`notifyPush`) — wywoływane fire-and-forget ze starej appki
 * po utworzeniu meczu/ogłoszenia/wpłaty (same akcje admina).
 * Uwagi:
 * - Wymaga sesji admina (ciasteczko `vm_sesja` z nowego logowania). Wcześniej endpoint był
 *   otwarty — każdy z internetu mógł wysłać całej grupie powiadomienie z dowolnym linkiem.
 *   Admin zalogowany tylko starym ekranem (/login, bez ciasteczka) dostanie 401 i push nie pójdzie.
 * - `url` tylko w obrębie appki (ścieżka zaczynająca się od jednego „/”), żeby powiadomienie
 *   nie mogło prowadzić na obcą stronę. `excludePlayerId` bierzemy z sesji, nie z body.
 * - Cron (app/api/cron/*) woła `sendPushToAll` bezpośrednio, bez tego route.
 */
import { NextResponse } from "next/server"
import { sendPushToAll } from "@/lib/push-server"
import { pobierzZalogowanego } from "@/lib/sesja"

export async function POST(request: Request) {
  const ja = await pobierzZalogowanego().catch(() => null)
  if (!ja) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 })
  if (!ja.admin) return NextResponse.json({ error: "Brak uprawnień admina." }, { status: 403 })

  const body = await request.json().catch(() => null)
  const title = typeof body?.title === "string" ? body.title.trim() : ""
  const message = typeof body?.body === "string" ? body.body.trim() : ""
  const surowyUrl = typeof body?.url === "string" ? body.url : "/"
  // Tylko ścieżka w appce: „/coś”, bez „//host” i bez „/\host” (przeglądarki traktują je jak inny adres).
  const url = /^\/(?![/\\])/.test(surowyUrl) ? surowyUrl : "/"

  if (!title || !message) {
    return NextResponse.json({ error: "Brak tytułu lub treści powiadomienia" }, { status: 400 })
  }
  if (title.length > 120 || message.length > 500 || url.length > 300) {
    return NextResponse.json({ error: "Za długa treść powiadomienia" }, { status: 400 })
  }

  const { sent } = await sendPushToAll({ title, body: message, url, excludePlayerId: ja.id })
  return NextResponse.json({ ok: true, sent })
}
