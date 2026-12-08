/**
 * Wysyłka Web Push — logika serwerowa (współdzielona)
 *
 * Co to jest: pojedyncza funkcja `sendPushToAll`, która robi faktyczną wysyłkę przez
 * `web-push` do wszystkich zapisanych subskrypcji w `push_subscriptions`, czyszcząc
 * po drodze wygasłe subskrypcje (404/410).
 * Używany przez: app/api/push/send/route.ts (wywołanie z przeglądarki, fire-and-forget
 * po utworzeniu meczu/ogłoszenia/wpłaty) oraz cronowe endpointy w app/api/cron/*
 * (match-reminders, settlement-reminders — wywoływane przez Vercel Cron raz dziennie).
 * Uwagi: wydzielone z app/api/push/send/route.ts, żeby cron mógł wysyłać powiadomienia
 * bez robienia HTTP-fetcha do samego siebie (nie ma tam żądania przeglądarki, więc nie
 * ma naturalnego "origin" do zbudowania pełnego URL-a) — to zwykła funkcja w procesie.
 * - Subskrypcje czytamy i kasujemy przez postgres.js (lib/db.ts), nie kluczem anon — klucz anon nie ma
 *   już dostępu do `push_subscriptions` (supabase/zabezpiecz-anon-players-push.sql), bo wyciekłyby
 *   endpointy i klucze wszystkich urządzeń.
 */
import webpush from "web-push"
import { sql } from "@/lib/db"

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT!,
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
)

export async function sendPushToAll(payload: {
  title: string
  body: string
  url?: string
  excludePlayerId?: string
  onlyPlayerIds?: string[]
}): Promise<{ sent: number }> {
  let subscriptions: { endpoint: string; p256dh: string; auth: string }[]
  try {
    subscriptions = await sql<{ endpoint: string; p256dh: string; auth: string }[]>`
      select endpoint, p256dh, auth from push_subscriptions
      where (${payload.excludePlayerId ?? null}::uuid is null or player_id is distinct from ${payload.excludePlayerId ?? null}::uuid)
        and (${payload.onlyPlayerIds ?? null}::uuid[] is null or player_id = any(${payload.onlyPlayerIds ?? null}::uuid[]))`
  } catch (e) {
    console.error("[push-server]", e instanceof Error ? e.message : e)
    return { sent: 0 }
  }

  const message = JSON.stringify({ title: payload.title, body: payload.body, url: payload.url || "/" })
  const expiredEndpoints: string[] = []

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          message
        )
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          expiredEndpoints.push(sub.endpoint)
        }
      }
    })
  )

  if (expiredEndpoints.length > 0) {
    await sql`delete from push_subscriptions where endpoint = any(${expiredEndpoints}::text[])`.catch(() => {})
  }

  return { sent: subscriptions.length - expiredEndpoints.length }
}
