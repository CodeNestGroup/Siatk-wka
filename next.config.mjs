// Nagłówki bezpieczeństwa dla każdej odpowiedzi. Stawiamy je w kodzie, a nie w nginx, żeby działały
// tak samo na Vercelu i na własnym serwerze (Etap 07) bez pamiętania o konfiguracji proxy.
// - CSP: wszystko tylko z naszej domeny. 'unsafe-inline' w script-src jest konieczne, bo layout ma
//   wbudowany skrypt motywu (app/layout.tsx), a Next wstrzykuje własne skrypty inline. 'unsafe-eval'
//   i ws: tylko w trybie dev (React i HMR).
// - frame-ancestors 'none' + X-Frame-Options: appki nie da się osadzić w ramce na obcej stronie
//   (clickjacking, np. podstawione kliknięcie „Zapisz się” czy „Usuń”).
const dev = process.env.NODE_ENV !== "production"
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ")
const naglowkiBezpieczenstwa = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // HSTS: przeglądarka po pierwszej wizycie wchodzi już tylko przez HTTPS (przez localhost na http ignorowane).
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: naglowkiBezpieczenstwa }]
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // Bez tego serwer deweloperski odrzuca zasoby (m.in. HMR) przy wejściu z telefonu przez
  // adres LAN Maca — Next.js domyślnie ufa tylko "localhost" ze względów bezpieczeństwa.
  // Next.js dopuszcza tu tylko dokładne hosty/wildcardy domenowe, nie zakresy CIDR — stąd
  // konkretny adres IP Maca w sieci hotspotu, a nie cała podsieć.
  // Ekrany są dynamiczne (force-dynamic); bez tego każde kliknięcie zakładki idzie do serwera
  // i pokazuje szkielet. 60 s pamięci = powrót na zakładkę od razu. Po zapisie pamięć czyści
  // router.refresh() z components/vm/siec.tsx.
  experimental: {
    // static = ekrany wczytane z góry przez prefetch zakładek (AppShell) — domyślnie 5 min, skracamy
    // do 60 s, żeby dane od innych osób nie były zbyt stare.
    staleTimes: { dynamic: 60, static: 60 },
  },
  allowedDevOrigins: ["172.20.10.7"],
}

export default nextConfig
