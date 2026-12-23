/**
 * Ustawienia w panelu admina (/admin/ustawienia) — nowa wersja appki
 *
 * Co to jest: strona serwerowa z guardem — bez sesji przekierowuje na /logowanie, zawodnika
 * bez uprawnień admina na /ustawienia. Ekran to UstawieniaEkran w trybie admina (bez depozytu;
 * do widoku zawodnika prowadzi przełącznik w nagłówku); zapis przez te same API co u zawodnika (/api/ustawienia).
 * Robi: pobierzZalogowanego → pobierzUstawienia + pobierzLicznikiAdmina → <AppShell tryb="admin" aktywna={null}><UstawieniaEkran trybAdmina/></AppShell>.
 * Karta „Ustawienia grupy” (głosowanie na MVP) pokazuje się po uruchomieniu supabase/ustawienia-grupy.sql.
 * Parametry adresu: brak.
 * Używany przez: menu konta w AppShell (tryb admin) → „Ustawienia”.
 * Uwagi: w prototypie Ustawienia nie są zakładką, więc żadna zakładka nie jest podświetlona.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzLicznikiAdmina } from "@/lib/admin"
import { pobierzZalogowanego } from "@/lib/sesja"
import { pobierzUstawienia } from "@/lib/ustawienia"
import { stanPrzelacznikaMvp } from "@/lib/ustawienia-grupy"
import { UstawieniaEkran } from "@/app/ustawienia/ustawienia-ekran"

export const dynamic = "force-dynamic"

export default async function AdminUstawieniaPage() {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/admin/ustawienia"))
  if (!ja.admin) redirect("/ustawienia")
  const dane = await pobierzUstawienia(ja.id)
  const mvp = await stanPrzelacznikaMvp()
  const liczniki = await pobierzLicznikiAdmina()

  return (
    <AppShell tryb="admin" aktywna={null} licznikRozliczen={liczniki.rozliczenia} licznikAkceptacji={liczniki.akceptacje}>
      <UstawieniaEkran poczatkowe={dane} trybAdmina mvpGrupy={mvp} />
    </AppShell>
  )
}
