/**
 * Zawodnicy (/zawodnicy) — zakładka „Zawodnicy” nowej wersji appki
 *
 * Co to jest: strona serwerowa — sprawdza sesję i liczy listę aktywnych zawodników ze statystykami
 * sezonu. Bez sesji przekierowuje na /logowanie (z powrotem tutaj).
 * Robi: pobierzZalogowanego → pobierzZawodnikow (+ liczba nowych ogłoszeń do zakładki) → <AppShell><ZawodnicyEkran/></AppShell>.
 * Używany przez: nawigację nowej appki (zakładka „Zawodnicy”, components/vm/app-shell.tsx).
 * Uwagi: stary ekran /players (zarządzanie zawodnikami przez admina) zostaje bez zmian.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { liczbaNowychOgloszen } from "@/lib/ogloszenia"
import { pobierzZalogowanego } from "@/lib/sesja"
import { pobierzZawodnikow } from "@/lib/zawodnicy"
import { ZawodnicyEkran } from "./zawodnicy-ekran"

export const dynamic = "force-dynamic"

export default async function ZawodnicyPage({ searchParams }: { searchParams: Promise<{ karta?: string | string[] }> }) {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/zawodnicy"))
  // Po kolei, nie Promise.all — równoległe zapytania przez pooler Supabase potrafiły zawiesić serwer.
  const dane = await pobierzZawodnikow(ja.id)
  const noweOgloszenia = await liczbaNowychOgloszen(ja.id)

  return (
    <AppShell aktywna="zawodnicy" licznikOgloszen={noweOgloszenia}>
      <ZawodnicyEkran dane={dane} otworzMojaKarte={(await searchParams).karta === "moja"} />
    </AppShell>
  )
}
