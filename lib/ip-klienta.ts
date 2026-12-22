/**
 * Adres IP klienta do limitów prób (logowanie, rejestracja)
 *
 * Co to jest: ipKlienta(request) zwraca IP, któremu da się ufać na tyle, żeby liczyć próby.
 * Eksportuje: ipKlienta.
 * Używany przez: app/api/auth/logowanie/route.ts, app/api/auth/rejestracja/route.ts, app/api/wyprobuj/route.ts.
 * Uwagi:
 * - Wcześniej braliśmy PIERWSZY wpis `X-Forwarded-For`, a ten wpisuje sam klient. Zmieniając go
 *   przy każdej próbie, można było zgadywać hasła bez limitu.
 * - Najpierw `X-Real-IP`: Vercel ustawia go sam, a na własnym serwerze ma go ustawiać nginx
 *   (`proxy_set_header X-Real-IP $remote_addr;`), nadpisując to, co przysłał klient.
 * - Bez niego bierzemy OSTATNI wpis `X-Forwarded-For`, czyli ten dopisany przez najbliższy proxy.
 * - Next.js nie może być wystawiony do internetu bez proxy przed sobą: wtedy oba nagłówki
 *   pochodzą od klienta. Dlatego logowanie ma jeszcze osobny limit na konto, niezależny od IP.
 */
export function ipKlienta(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim()
  if (realIp) return realIp
  const xff = request.headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean)
  return xff?.at(-1) || "lokalnie"
}
