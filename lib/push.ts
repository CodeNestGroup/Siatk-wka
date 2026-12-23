/**
 * Wysyłanie i obsługa powiadomień Web Push
 *
 * Co to jest: moduł do obsługi Web Push API po stronie przeglądarki (subskrypcja, sprawdzanie
 * wsparcia) oraz do wywoływania wysyłki powiadomień z poziomu klienta.
 * Eksportuje / robi: isPushSupported, getPushPermission, getExistingPushSubscription,
 * subscribeToPush (prosi o zgodę i zapisuje subskrypcję w bazie przez /api/push/subscribe),
 * unsubscribeFromPush, wylaczPushPrzyWylogowaniu, notifyPush (fire-and-forget POST do /api/push/send, wywoływane po
 * utworzeniu meczu/ogłoszenia/wpłaty).
 * Używany przez: ustawienia powiadomień gracza (włącz/wyłącz push) oraz każde miejsce w apce,
 * które tworzy mecz/ogłoszenie/wpłatę i chce o tym kogoś powiadomić.
 * Uwagi: iOS (Safari) wymaga wcześniejszego dodania appki do ekranu głównego, inaczej
 * `PushManager` nie istnieje — patrz komentarz niżej. Faktyczna wysyłka
 * (webpush.sendNotification) dzieje się po stronie serwera w app/api/push/send/route.ts,
 * nie tutaj.
 */

// Web Push — obsługa po stronie przeglądarki: sprawdzenie wsparcia, poproszenie o
// zgodę systemową, zapisanie subskrypcji w bazie. Android/Chrome działa wprost;
// iOS (Safari) wymaga NAJPIERW dodania appki do ekranu głównego ("Udostępnij" ->
// "Dodaj do ekranu głównego") — inaczej `PushManager` w ogóle nie istnieje w oknie
// przeglądarki, więc `isPushSupported()` poprawnie zwróci false na zwykłym Safari.

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const rawData = atob(base64)
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)))
}

export function isPushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window
}

export function getPushPermission(): NotificationPermission | "unsupported" {
  if (!isPushSupported()) return "unsupported"
  return Notification.permission
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null
  const registration = await navigator.serviceWorker.ready
  return registration.pushManager.getSubscription()
}

// Prosi o zgodę systemową (jeśli jeszcze nie było pytania), subskrybuje przeglądarkę
// i zapisuje subskrypcję w bazie pod danym graczem. Zwraca false gdy użytkownik
// odmówił zgody albo przeglądarka nie wspiera Web Push (np. Safari bez dodania do
// ekranu głównego) — appka ma wtedy jasno pokazać komunikat zamiast cichej porażki.
export async function subscribeToPush(limitMs = 20000): Promise<boolean> {
  if (!isPushSupported()) return false

  const permission = await Notification.requestPermission()
  if (permission !== "granted") return false

  // Limit dopiero po zgodzie (na pytanie systemu można patrzeć dowolnie długo). Bez niego, gdy usługa powiadomień
  // telefonu nie odpowiadała, przełącznik czekał bez końca i bez żadnego komunikatu.
  let poCzasie = false
  const limit = new Promise<boolean>((ok) => setTimeout(() => { poCzasie = true; ok(false) }, limitMs))
  return Promise.race([subskrybuj(() => poCzasie), limit])
}

async function subskrybuj(poCzasie: () => boolean): Promise<boolean> {
  const registration = await navigator.serviceWorker.ready
  let subscription = await registration.pushManager.getSubscription()

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!)
    })
  }

  // Po czasie ekran pokazał już „nie udało się”, więc spóźniona subskrypcja nie może włączyć się po cichu.
  const ok = !poCzasie() && (await zapiszSubskrypcje(subscription).catch(() => false))
  // Subskrypcja, której serwer nie przyjął, wyglądałaby później jak włączone powiadomienia.
  if (!ok) await subscription.unsubscribe().catch(() => {})
  return ok
}

async function zapiszSubskrypcje(subscription: PushSubscription): Promise<boolean> {
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription: subscription.toJSON() })
  })
  if (res.status >= 500) throw new Error("serwer")
  return res.ok
}

// Przeglądarka może mieć zgodę i subskrypcję, której serwer nie zna: baza była czyszczona albo poprzednia osoba nie
// wylogowała się (wygasła sesja). Przełącznik pokazywał wtedy „włączone”, a telefon nic nie dostawał albo dostawał
// cudze powiadomienia. Dlatego przy otwarciu appki przypisujemy urządzenie do zalogowanego. Zwraca, czy push działa.
// Limit: gdy usługa powiadomień telefonu milczy, ustawienia czekałyby bez końca i ignorowały stuknięcia w przełącznik.
export async function odnowPush(limitMs = 8000): Promise<boolean> {
  if (!isPushSupported() || Notification.permission !== "granted") return false
  return Promise.race([odnow(), new Promise<boolean>((ok) => setTimeout(() => ok(false), limitMs))])
}

async function odnow(): Promise<boolean> {
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
  if (!sub) return false
  // Bez zasięgu nie wiemy nic nowego: urządzenie najpewniej jest zapisane, więc nie pokazujemy „wyłączone”.
  return zapiszSubskrypcje(sub).catch(() => true)
}

export async function unsubscribeFromPush(): Promise<void> {
  const subscription = await getExistingPushSubscription()
  if (!subscription) return

  await fetch("/api/push/subscribe", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint })
  })

  await subscription.unsubscribe()
}

// Przy wylogowaniu telefon przestaje dostawać powiadomienia tego konta (np. o zaległych składkach),
// bo mógł trafić do kogoś innego. Wołać PRZED skasowaniem sesji: serwer usuwa tylko urządzenie zalogowanego.
// Bez navigator.serviceWorker.ready, które bez service workera (tryb dev) czeka bez końca, i z limitem
// czasu, żeby słaba sieć nie blokowała wylogowania.
export async function wylaczPushPrzyWylogowaniu(limitMs = 3000): Promise<void> {
  if (!isPushSupported()) return
  const wylacz = async () => {
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
    if (!sub) return
    // Najpierw przeglądarka: nawet gdy serwer nie odpowie, stary adres przestaje działać i sam zniknie z bazy (410).
    await Promise.allSettled([
      sub.unsubscribe(),
      fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      }),
    ])
  }
  await Promise.race([wylacz().catch(() => {}), new Promise<void>((ok) => setTimeout(ok, limitMs))])
}

// Wywoływane po utworzeniu meczu/ogłoszenia/wpłaty — fire-and-forget, appka nie
// czeka na wynik i nie blokuje na tym reszty zapisu (brak zapisanych urządzeń albo
// chwilowy błąd wysyłki nie powinien nigdy przerwać samej operacji tworzenia).
export function notifyPush(payload: { title: string; body: string; url?: string; excludePlayerId?: string }) {
  fetch("/api/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  }).catch(() => {})
}
