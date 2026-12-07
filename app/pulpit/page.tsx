/**
 * Pulpit (/pulpit) — zakładka „Mecze” nowej wersji appki
 *
 * Co to jest: strona serwerowa — sprawdza sesję (ciasteczko httpOnly) i od razu liczy dane meczów,
 * więc zawodnik nie widzi pustego ekranu z ładowaniem. Bez sesji przekierowuje na /logowanie.
 * Robi: pobierzZalogowanego → pobierzMeczePulpitu → <AppShell><PulpitEkran/></AppShell>.
 * Używany przez: nawigację nowej appki (zakładka „Mecze”), przekierowanie po zalogowaniu.
 * Uwagi: stary pulpit pod „/” zostaje, dopóki działa stara wersja.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzMeczePulpitu } from "@/lib/mecze"
import { pobierzZalogowanego } from "@/lib/sesja"
import { PulpitEkran } from "./pulpit-ekran"

export const dynamic = "force-dynamic"

export default async function PulpitPage() {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=/pulpit")
  const mecze = await pobierzMeczePulpitu(ja.id)

  return (
    <AppShell aktywna="mecze">
      <PulpitEkran poczatkoweMecze={mecze} terazSerwera={new Date().toISOString()} />
    </AppShell>
  )
}
