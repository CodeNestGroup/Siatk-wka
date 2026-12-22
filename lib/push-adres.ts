/**
 * Adres subskrypcji push — czy prowadzi do prawdziwej usługi powiadomień
 *
 * Co to jest: lista serwerów push przeglądarek i sprawdzenie adresu, który przysłał klient.
 * Eksportuje: poprawnyAdresPush(adres).
 * Używany przez: app/api/push/subscribe/route.ts.
 * Uwagi:
 * - Serwer wysyła żądanie pod zapisany adres. Wcześniej wystarczało „https://”, więc zalogowany mógł
 *   podać dowolny serwer: nasz odpytywałby go przy każdym powiadomieniu albo czekał na odpowiedź bez końca.
 * - Nowa przeglądarka z inną usługą push = dopisz jej serwer tutaj, inaczej włączenie powiadomień się nie uda.
 */
// Chrome, Edge na Androidzie, Samsung, Opera, Brave / Firefox / Safari i iOS / Edge na Windows.
const DOKLADNE = ["fcm.googleapis.com", "android.googleapis.com", "jmt17.google.com"]
const KONCOWKI = [".push.services.mozilla.com", ".push.apple.com", ".notify.windows.com"]

export function poprawnyAdresPush(adres: string): boolean {
  let u: URL
  try { u = new URL(adres) } catch { return false }
  if (u.protocol !== "https:" || u.port || u.username || u.password) return false
  return DOKLADNE.includes(u.hostname) || KONCOWKI.some((k) => u.hostname.endsWith(k))
}
