/**
 * Root layout Next.js (App Router)
 *
 * Co to jest: główny layout całej apki — jedyne miejsce, które renderuje <html>/<body>;
 * wszystkie podstrony (pliki page.tsx w katalogu app) trafiają tu jako `children`.
 * Eksportuje / robi: `metadata`/`viewport` (meta tagi, w tym ustawienia PWA na iOS — pełny
 * ekran, pasek statusu, safe-area) oraz domyślny komponent `RootLayout`, który montuje globalny
 * CSS i `ServiceWorkerRegister`. Ładuje też fonty nowego wyglądu (Inter, Instrument Sans) jako
 * zmienne CSS i wstrzykuje skrypt motywu (components/vm/motyw-skrypt.ts) przed pierwszym
 * malowaniem, żeby ciemny motyw nie migał jasnym.
 * Używany przez: Next.js automatycznie, dla każdej strony w app/.
 * Uwagi: ustawienia `appleWebApp`/`other`/`viewportFit` są tu nieoczywiste i celowo dobrane
 * pod PWA na iOS — patrz komentarze przy poszczególnych polach niżej, usunięcie ich cofnie
 * appkę dodaną do ekranu głównego do zwykłej karty Safari.
 */
import type { Metadata, Viewport } from "next"
import { Inter, Instrument_Sans } from "next/font/google"
import "./globals.css"
import "./nowy-wyglad.css"
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register"
import { SKRYPT_MOTYWU } from "@/components/vm/motyw-skrypt"

// Fonty nowego wyglądu — tylko jako zmienne CSS (--font-vm-*), więc stare ekrany ich nie
// dostają; korzysta z nich wyłącznie app/nowy-wyglad.css. latin-ext = polskie znaki.
const fontSans = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-vm-sans", display: "swap" })
const fontDisplay = Instrument_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-vm-display", display: "swap" })

export const metadata: Metadata = {
  title: "ESCO VolleyManager",
  description: "Menadżer lokalnej siatkówki",
  manifest: "/manifest.webmanifest",
  // Bez tego iOS otwiera appkę dodaną do ekranu głównego w zwykłej karcie Safari
  // (z paskiem adresu) zamiast na pełnym ekranie jak prawdziwa appka.
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "VolleyManager",
  },
  // iPhone zamieniał numer telefonu w treści na link jeszcze przed startem appki. React nie poznawał wtedy
  // strony i rysował cały ekran od nowa (np. ogłoszenie z numerem do organizatora).
  formatDetection: { telephone: false, date: false, address: false, email: false },
  // Next.js sam dopisuje nowoczesny "mobile-web-app-capable", ale starsze Safari na iOS
  // rozpoznaje wyłącznie ten prefiksowany — bez niego appka dodana do ekranu głównego
  // otwierałaby się w zwykłej karcie z paskiem adresu zamiast na pełnym ekranie.
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
}

export const viewport: Viewport = {
  themeColor: "#0B1120",
  // Bez tego env(safe-area-inset-bottom) zawsze zwraca 0 — a to jedyny sposób, żeby nowy
  // pasek nawigacji na dole (components/dashboard/sidebar.tsx) nie chował się pod paskiem
  // gestów/Home Indicator na iPhone'ach z wcięciem.
  viewportFit: "cover",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pl" suppressHydrationWarning className={`${fontSans.variable} ${fontDisplay.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRYPT_MOTYWU }} />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  )
}
