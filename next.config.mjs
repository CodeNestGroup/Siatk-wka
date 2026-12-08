/** @type {import('next').NextConfig} */
const nextConfig = {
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
