/**
 * Ogłoszenia (/ogloszenia) — zakładka „Ogłoszenia” nowej wersji appki
 *
 * Co to jest: strona serwerowa — sprawdza sesję i od razu pobiera tablicę ogłoszeń zalogowanego zawodnika.
 * Bez sesji przekierowuje na /logowanie (z powrotem tutaj, także z ?o=).
 * Robi: pobierzZalogowanego → pobierzOgloszenia + liczbaNowychOgloszen → <AppShell><OgloszeniaEkran/></AppShell>;
 * ?o=<id ogłoszenia> od razu pokazuje to ogłoszenie.
 * Używany przez: nawigację nowej appki (zakładka „Ogłoszenia”).
 * Uwagi: stary ekran /announcements zostaje dla admina (dodawanie, edycja, przypinanie) do czasu panelu admina.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { czyUuid } from "@/lib/mecze"
import { liczbaNowychOgloszen, pobierzOgloszenia } from "@/lib/ogloszenia"
import { pobierzZalogowanego } from "@/lib/sesja"
import { OgloszeniaEkran } from "./ogloszenia-ekran"

export const dynamic = "force-dynamic"

export default async function OgloszeniaPage({ searchParams }: { searchParams: Promise<{ o?: string | string[] }> }) {
  const { o } = await searchParams
  const wybrane = typeof o === "string" && czyUuid(o) ? o : null
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent(wybrane ? `/ogloszenia?o=${wybrane}` : "/ogloszenia"))
  // Po kolei, nie Promise.all — równoległe zapytania przez pooler Supabase potrafiły zawiesić serwer.
  const dane = await pobierzOgloszenia(ja.id)
  const nowe = await liczbaNowychOgloszen(ja.id)

  return (
    <AppShell aktywna="ogloszenia" licznikOgloszen={nowe}>
      <OgloszeniaEkran poczatkowe={dane} poczatkowoWybrane={wybrane} terazSerwera={new Date().toISOString()} admin={ja.admin} />
    </AppShell>
  )
}
