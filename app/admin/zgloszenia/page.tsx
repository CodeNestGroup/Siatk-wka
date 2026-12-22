/**
 * Zgłoszenia grup w panelu admina (/admin/zgloszenia)
 *
 * Co to jest: strona serwerowa z guardem — bez sesji przekierowuje na /logowanie, zawodnika
 * bez uprawnień admina na /pulpit. Lista zgłoszeń na darmowy miesiąc z /wyprobuj, od najnowszego.
 * Robi: pobierzZalogowanego → pobierzZgloszeniaGrup + pobierzLicznikiAdmina → <AppShell tryb="admin"><ZgloszeniaEkran/></AppShell>.
 * Używany przez: push o nowym zgłoszeniu (app/api/wyprobuj), menu konta w panelu admina.
 * Uwagi: tylko odczyt. Bez tabeli w bazie (supabase/zgloszenia-grup.sql) pokazuje, co uruchomić, zamiast błędu.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzLicznikiAdmina } from "@/lib/admin"
import { pobierzZgloszeniaGrup } from "@/lib/admin-zgloszenia"
import { pobierzZalogowanego } from "@/lib/sesja"
import { ZgloszeniaEkran } from "./zgloszenia-ekran"

export const dynamic = "force-dynamic"

export default async function AdminZgloszeniaPage() {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/admin/zgloszenia"))
  if (!ja.admin) redirect("/pulpit")
  const lista = await pobierzZgloszeniaGrup()
  const liczniki = await pobierzLicznikiAdmina()

  return (
    <AppShell tryb="admin" licznikRozliczen={liczniki.rozliczenia} licznikAkceptacji={liczniki.akceptacje}>
      <ZgloszeniaEkran lista={lista} />
    </AppShell>
  )
}
