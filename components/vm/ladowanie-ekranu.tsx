"use client"

/**
 * LadowanieEkranu — szkielet ekranu pokazywany od razu po kliknięciu zakładki
 *
 * Co to jest: wspólna treść plików loading.tsx nowych ekranów (app/pulpit, app/finanse, app/admin/…).
 * Robi: renderuje AppShell (nagłówek i zakładki zostają na miejscu, zakładka podświetla się
 * od razu według adresu) i kilka szarych, pulsujących kart w miejscu treści.
 * Eksportuje: domyślnie komponent LadowanieEkranu.
 * Używany przez: app/(nowe ekrany)/loading.tsx.
 * Uwagi: strony są dynamiczne i czekają na bazę, więc bez tego po kliknięciu przez sekundę
 * nic się nie działo i appka wyglądała na zawieszoną. Next pobiera ten szkielet z wyprzedzeniem
 * (prefetch linków), więc pojawia się natychmiast. Style .szk w app/nowy-wyglad.css.
 */

import { usePathname } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"

export default function LadowanieEkranu() {
  const sciezka = usePathname() ?? ""
  return (
    <AppShell tryb={sciezka.startsWith("/admin") ? "admin" : "zawodnik"}>
      <div className="szk-ekran" role="status" aria-label="Wczytywanie">
        <div className="szk szk-tytul" />
        <div className="szk szk-karta" />
        <div className="szk szk-karta" />
        <div className="szk szk-karta" />
      </div>
    </AppShell>
  )
}
