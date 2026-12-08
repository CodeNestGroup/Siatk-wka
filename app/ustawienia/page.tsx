/**
 * Ustawienia (/ustawienia) — ekran ustawień nowej wersji appki (menu konta → „Ustawienia”)
 *
 * Co to jest: strona serwerowa — sprawdza sesję i wczytuje profil, powiadomienia, depozyt
 * i rozegrane mecze (do CSV). Bez sesji przekierowuje na /logowanie (z powrotem tutaj).
 * Robi: pobierzZalogowanego → pobierzUstawienia (+ liczba nowych ogłoszeń) → <AppShell><UstawieniaEkran/></AppShell>.
 * Używany przez: menu konta i wyszukiwarkę w components/vm/app-shell.tsx.
 * Uwagi: stare /settings zostaje bez zmian (m.in. ustawienia admina).
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { liczbaNowychOgloszen } from "@/lib/ogloszenia"
import { pobierzZalogowanego } from "@/lib/sesja"
import { pobierzUstawienia } from "@/lib/ustawienia"
import { UstawieniaEkran } from "./ustawienia-ekran"

export const dynamic = "force-dynamic"

export default async function UstawieniaPage() {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/ustawienia"))
  // Po kolei, nie Promise.all — równoległe zapytania przez pooler Supabase potrafiły zawiesić serwer.
  const dane = await pobierzUstawienia(ja.id)
  const noweOgloszenia = await liczbaNowychOgloszen(ja.id)

  return (
    <AppShell aktywna={null} licznikOgloszen={noweOgloszenia}>
      <UstawieniaEkran poczatkowe={dane} idGracza={ja.id} />
    </AppShell>
  )
}
