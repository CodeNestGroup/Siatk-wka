// Bardzo świadomie minimalny service worker — NIE cache'uje zapytań do Supabase (dane mają
// być zawsze aktualne), tylko: (1) pozwala appce "zainstalować się" jako PWA (Android/Chrome
// tego wymaga), (2) gdy zabraknie sieci, pokazuje ostatnio załadowaną stronę, a bez niej ekran
// „Brak internetu” (public/offline.html) zamiast białego błędu przeglądarki, (3) cache'uje obrazy/ikony żeby appka otwierała się szybciej.
const CACHE_NAME = "volleymanager-shell-v5"
// Strony osobno od obrazów: po wylogowaniu kasuje je components/vm/use-sesja.ts (są na nich nazwiska i kwoty),
// a ekran bez internetu ma zostać.
const STRONY = "volleymanager-strony-v5"
const OFFLINE = "/offline.html"
// Telefon „z kreskami”, ale bez danych, czekał na stronę kilka minut z białym ekranem.
const CZEKAJ_MS = 20000

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.add(OFFLINE)).catch(() => {}))
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== STRONY).map((k) => caches.delete(k))))
  )
  self.clients.claim()
})

// Tylko udane odpowiedzi. Obrazy bierzemy najpierw z pamięci, więc zapisany błąd 404 albo 500
// zostawał w appce na stałe, nawet gdy obrazek już działał.
function zapamietaj(request, response, gdzie = CACHE_NAME) {
  // opaqueredirect: „/” tylko przekierowuje na pulpit, a bez niego appka nie otworzy się bez sieci.
  if (!response.ok && response.type !== "opaqueredirect") return
  const copy = response.clone()
  caches.open(gdzie).then((cache) => cache.put(request, copy))
}

// „/” to tylko przekierowanie na pulpit. Bez zapisanego pulpitu kończyło się błędem przeglądarki.
async function zapisanyStart() {
  const [start, pulpit] = [await caches.match("/"), await caches.match("/pulpit")]
  return start && pulpit ? start : undefined
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return

  // Nawigacje (otwarcie/przejście strony) — najpierw sieć; offline = ostatnia zapisana wersja
  if (request.mode === "navigate") {
    const przerwij = new AbortController()
    let zegar
    const strona = fetch(request, { signal: przerwij.signal })
      .then((response) => {
        clearTimeout(zegar) // od tej chwili strona już płynie, choćby powoli
        zapamietaj(request, response, STRONY)
        return response
      })
      .catch(async () => (await caches.match(request)) || (await zapisanyStart()) || (await caches.match(OFFLINE)) || Response.error())
    // Bez odpowiedzi pokazujemy ekran „Brak internetu”, nie zapisaną kopię. Telefon uważa, że ma sieć, więc nic by nie
    // mówiło, że dane są stare. Wiszące pytanie przerywamy, bo Chrome trzyma za nim w kolejce następne pod ten sam adres
    // i „Spróbuj ponownie” nie działało.
    const bezOdpowiedzi = new Promise((gotowe) => {
      zegar = setTimeout(async () => {
        const ekran = await caches.match(OFFLINE)
        if (!ekran) return
        gotowe(ekran)
        przerwij.abort()
      }, CZEKAJ_MS)
    })
    event.respondWith(Promise.race([strona, bezOdpowiedzi]))
    return
  }

  // Obrazy/ikony/fonty — cache najpierw, przyspiesza kolejne otwarcia i działa offline
  if (request.destination === "image" || request.destination === "font") {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached
        return fetch(request).then((response) => {
          zapamietaj(request, response)
          return response
        })
      })
    )
  }
})

// Prawdziwe powiadomienie systemowe — to właśnie to sprawia, że telefon/desktop
// "buczy" nawet gdy appka jest zamknięta. Payload to JSON wysyłany przez Web Push
// z serwera (lib/push-server.ts: sendPushToAll).
self.addEventListener("push", (event) => {
  let payload = { title: "ESCO VolleyManager", body: "Coś nowego w appce.", url: "/" }
  try {
    if (event.data) payload = { ...payload, ...event.data.json() }
  } catch (e) {}

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: payload.url || "/" },
      tag: payload.tag || undefined
    })
  )
})

// Klik w powiadomienie systemowe — jeśli appka jest już otwarta w jakiejś karcie,
// przełącza na nią zamiast otwierać drugą; inaczej otwiera nową.
self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const targetUrl = event.notification.data?.url || "/"

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          client.navigate(targetUrl)
          return client.focus()
        }
      }
      return self.clients.openWindow(targetUrl)
    })
  )
})
