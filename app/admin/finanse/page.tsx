/**
 * Finanse w panelu admina (/admin/finanse) — nowa wersja appki
 *
 * Co to jest: strona serwerowa z guardem — bez sesji przekierowuje na /logowanie, zawodnika
 * bez uprawnień admina na /pulpit. Dane ekranu liczy od razu na serwerze.
 * Robi: pobierzZalogowanego → pobierzDaneFinansowAdmina + pobierzLicznikiAdmina → <AppShell tryb="admin"><FinanseAdminaEkran/></AppShell>.
 * Parametry adresu: brak.
 * Używany przez: zakładkę „Finanse” w AppShell (tryb admin), widżet „Stan kasy” na pulpicie admina.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzLicznikiAdmina } from "@/lib/admin"
import { pobierzDaneFinansowAdmina } from "@/lib/admin-finanse"
import { pobierzZalogowanego } from "@/lib/sesja"
import { FinanseAdminaEkran } from "./finanse-admina-ekran"

export const dynamic = "force-dynamic"

export default async function AdminFinansePage() {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/admin/finanse"))
  if (!ja.admin) redirect("/pulpit")
  const dane = await pobierzDaneFinansowAdmina()
  const liczniki = await pobierzLicznikiAdmina()

  return (
    <AppShell tryb="admin" licznikRozliczen={liczniki.rozliczenia} licznikAkceptacji={liczniki.akceptacje}>
      <FinanseAdminaEkran poczatkowe={dane} ja={{ id: ja.id, nazwa: ja.full_name?.trim() || "" }} />
    </AppShell>
  )
}
