/**
 * Wysyłka Web Push — logika serwerowa (współdzielona)
 *
 * Co to jest: pojedyncza funkcja `sendPushToAll`, która robi faktyczną wysyłkę przez
 * `web-push` do wszystkich zapisanych subskrypcji w `push_subscriptions`, czyszcząc
 * po drodze wygasłe subskrypcje (404/410).
 * Używany przez: cronowe endpointy w app/api/cron/* (Vercel Cron) oraz akcje serwerowe
 * po stronie admina/rejestracji (lib/admin-*.ts, lib/mecze.ts, app/api/auth/rejestracja,
 * app/api/wyprobuj) — wszystkie wołają tę funkcję wprost, w procesie.
 * Uwagi: zwykła funkcja w procesie, bez HTTP-fetcha do samego siebie — cron nie ma żądania
 * przeglądarki ani naturalnego "origin" do zbudowania pełnego URL-a.
 * - `rodzaj` ("ogloszenia" | "przypomnienia") pomija graczy, którzy w /ustawienia wyłączyli dany rodzaj
 *   (players.notif_announcements / notif_match_reminders, null = włączone). Bez `rodzaj` idzie do wszystkich
 *   (np. odwołanie meczu, zmiany w składzie — to nie są przełączalne powiadomienia).
 * - Konta nieaktywne i czekające na akceptację nie dostają nic, tak samo jak nie mogą się zalogować
 *   (lib/sesja.ts). Wcześniej dezaktywowany zawodnik dalej dostawał powiadomienia grupy.
 * - `waznosc` (sekundy): po tym czasie serwer push porzuca powiadomienie, którego telefon jeszcze nie odebrał.
 *   Bez niej czeka 4 tygodnie, więc wyłączony telefon dostawał „Dziś masz mecz” kilka dni po meczu.
 * - Każda wysyłka ma limit czasu, żeby jeden milczący serwer push nie wstrzymał reszty.
 * - Subskrypcje czytamy i kasujemy przez postgres.js (lib/db.ts), nie kluczem anon — klucz anon nie ma
 *   już dostępu do `push_subscriptions` (supabase/zabezpiecz-anon-players-push.sql), bo wyciekłyby
 *   endpointy i klucze wszystkich urządzeń.
 * - Klucze VAPID ustawiamy przy pierwszej wysyłce, nie przy imporcie modułu. Wcześniej brak
 *   VAPID_SUBJECT (np. lokalnie albo na nowym serwerze) wywalał błędem 500 każdą stronę importującą
 *   ten plik, m.in. cały panel admina. Teraz bez kluczy push jest pomijany z ostrzeżeniem w logu.
 */
import webpush from "web-push"
import { sql } from "@/lib/db"

const LIMIT_CZASU_MS = 8000

let vapid: "ok" | "brak" | null = null

/** Ustawia klucze VAPID raz na proces; false = brak lub złe klucze, push wyłączony. */
function vapidGotowy(): boolean {
  if (vapid) return vapid === "ok"
  const { VAPID_SUBJECT: temat, NEXT_PUBLIC_VAPID_PUBLIC_KEY: publiczny, VAPID_PRIVATE_KEY: prywatny } = process.env
  try {
    if (!temat || !publiczny || !prywatny) throw new Error("brak VAPID_SUBJECT / NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY")
    webpush.setVapidDetails(temat, publiczny, prywatny)
    vapid = "ok"
  } catch (e) {
    console.warn("[push-server] Powiadomienia push wyłączone:", e instanceof Error ? e.message : e)
    vapid = "brak"
  }
  return vapid === "ok"
}

export async function sendPushToAll(payload: {
  title: string
  body: string
  url?: string
  excludePlayerId?: string
  onlyPlayerIds?: string[]
  rodzaj?: "ogloszenia" | "przypomnienia"
  waznosc?: number
}): Promise<{ sent: number }> {
  if (!vapidGotowy()) return { sent: 0 }
  let subscriptions: { endpoint: string; p256dh: string; auth: string }[]
  try {
    subscriptions = await sql<{ endpoint: string; p256dh: string; auth: string }[]>`
      select endpoint, p256dh, auth from push_subscriptions
      where (${payload.excludePlayerId ?? null}::uuid is null or player_id is distinct from ${payload.excludePlayerId ?? null}::uuid)
        and (${payload.onlyPlayerIds ?? null}::uuid[] is null or player_id = any(${payload.onlyPlayerIds ?? null}::uuid[]))
        and exists (select 1 from players a where a.id = push_subscriptions.player_id
          and coalesce(a.player_status_id, 1) not in (2, 3) and a.role_id is distinct from 3)
        and (${payload.rodzaj ?? null}::text is null or exists (
          select 1 from players p where p.id = push_subscriptions.player_id and case ${payload.rodzaj ?? null}::text
            when 'ogloszenia' then coalesce(p.notif_announcements, true)
            else coalesce(p.notif_match_reminders, true) end))`
  } catch (e) {
    console.error("[push-server]", e instanceof Error ? e.message : e)
    return { sent: 0 }
  }

  const message = JSON.stringify({ title: payload.title, body: payload.body, url: payload.url || "/" })
  const expiredEndpoints: string[] = []
  let sent = 0

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          message,
          { timeout: LIMIT_CZASU_MS, ...(payload.waznosc === undefined ? {} : { TTL: payload.waznosc }) }
        )
        sent++
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          expiredEndpoints.push(sub.endpoint)
        } else {
          // Bez adresu urządzenia w logu — pozwalałby wysyłać na nie powiadomienia.
          console.error("[push-server] nieudana wysyłka:", err?.statusCode ?? (err instanceof Error ? err.message : err))
        }
      }
    })
  )

  if (expiredEndpoints.length > 0) {
    await sql`delete from push_subscriptions where endpoint = any(${expiredEndpoints}::text[])`.catch(() => {})
  }

  return { sent }
}
