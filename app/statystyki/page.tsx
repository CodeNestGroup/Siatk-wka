/**
 * Statystyki (/statystyki) — zakładka „Statystyki” nowej wersji appki
 *
 * Co to jest: strona serwerowa — sprawdza sesję i liczy statystyki wszystkich sezonów
 * (ranking frekwencji, moje statystyki, sezony). Bez sesji przekierowuje na /logowanie.
 * Robi: pobierzZalogowanego → pobierzStatystyki (+ liczba nowych ogłoszeń do zakładki) → <AppShell><StatystykiEkran/></AppShell>.
 * Używany przez: nawigację nowej appki (zakładka „Statystyki”, components/vm/app-shell.tsx).
 * Uwagi: stary ekran /stats zostaje bez zmian.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { liczbaNowychOgloszen } from "@/lib/ogloszenia"
import { pobierzZalogowanego } from "@/lib/sesja"
import { pobierzStatystyki } from "@/lib/statystyki"
import { StatystykiEkran } from "./statystyki-ekran"

export const dynamic = "force-dynamic"

export default async function StatystykiPage() {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/statystyki"))
  // Po kolei, nie Promise.all — równoległe zapytania przez pooler Supabase potrafiły zawiesić serwer.
  const dane = await pobierzStatystyki(ja.id)
  const noweOgloszenia = await liczbaNowychOgloszen(ja.id)

  return (
    <AppShell aktywna="statystyki" licznikOgloszen={noweOgloszenia}>
      <StatystykiEkran dane={dane} />
    </AppShell>
  )
}
