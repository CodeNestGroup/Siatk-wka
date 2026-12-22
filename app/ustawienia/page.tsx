/**
 * Ustawienia (/ustawienia) — ekran ustawień nowej wersji appki (menu konta → „Ustawienia”)
 *
 * Co to jest: strona serwerowa — sprawdza sesję i wczytuje profil, powiadomienia, kalendarz meczów, depozyt
 * i rozegrane mecze (do CSV). Bez sesji przekierowuje na /logowanie (z powrotem tutaj).
 * Robi: pobierzZalogowanego → pobierzUstawienia (+ liczba nowych ogłoszeń) → <AppShell><UstawieniaEkran/></AppShell>.
 * Używany przez: menu konta i wyszukiwarkę w components/vm/app-shell.tsx.
 * Uwagi:
 * - Karta „Postaw kawę”: numer BLIK z env KAWA_BLIK_TELEFON (opcjonalnie KAWA_BLIK_ODBIORCA), czytany
 *   tutaj na serwerze, bo repo jest publiczne. Bez zmiennej karty nie ma.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzKalendarz } from "@/lib/kalendarz-meczow"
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
  const kalendarz = await pobierzKalendarz(ja.id)
  const noweOgloszenia = await liczbaNowychOgloszen(ja.id)
  const telefonKawy = process.env.KAWA_BLIK_TELEFON?.trim()
  const kawa = telefonKawy ? { telefon: telefonKawy, odbiorca: process.env.KAWA_BLIK_ODBIORCA?.trim() || null } : null

  return (
    <AppShell aktywna={null} licznikOgloszen={noweOgloszenia}>
      <UstawieniaEkran poczatkowe={dane} idGracza={ja.id} kawa={kawa} kalendarz={kalendarz} />
    </AppShell>
  )
}
