/**
 * Finanse (/finanse) — zakładka „Finanse” nowej wersji appki (płatności zawodnika)
 *
 * Co to jest: strona serwerowa — sprawdza sesję i od razu liczy płatności zalogowanego zawodnika.
 * Bez sesji przekierowuje na /logowanie (z powrotem tutaj, także z ?zaplac=).
 * Robi: pobierzZalogowanego → pobierzFinanse (+ liczba nowych ogłoszeń do zakładki) → <AppShell><FinanseEkran/></AppShell>;
 * ?zaplac=<id meczu> od razu otwiera okno „Zapłać” dla tej składki.
 * Używany przez: nawigację nowej appki (zakładka „Finanse”), przycisk „Zapłać” w terminarzu
 * i w szczegółach meczu.
 * Uwagi: stara księga kasy klubu (/finances) zostaje bez zmian — to inny ekran (dla admina).
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzFinanse } from "@/lib/finanse"
import { czyUuid } from "@/lib/mecze"
import { liczbaNowychOgloszen } from "@/lib/ogloszenia"
import { pobierzZalogowanego } from "@/lib/sesja"
import { FinanseEkran } from "./finanse-ekran"

export const dynamic = "force-dynamic"

export default async function FinansePage({ searchParams }: { searchParams: Promise<{ zaplac?: string | string[] }> }) {
  const { zaplac } = await searchParams
  const doZaplaty = typeof zaplac === "string" && czyUuid(zaplac) ? zaplac : null
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent(doZaplaty ? `/finanse?zaplac=${doZaplaty}` : "/finanse"))
  // Po kolei, nie Promise.all — równoległe zapytania przez pooler Supabase potrafiły zawiesić serwer.
  const finanse = await pobierzFinanse(ja.id)
  const noweOgloszenia = await liczbaNowychOgloszen(ja.id)

  return (
    <AppShell aktywna="finanse" licznikOgloszen={noweOgloszenia}>
      <FinanseEkran poczatkowe={finanse} dzisSerwera={new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date())} poczatkowoZaplac={doZaplaty} nazwa={ja.full_name?.trim() || ""} />
    </AppShell>
  )
}
