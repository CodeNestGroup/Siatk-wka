/**
 * Sezon w panelu admina (/admin/sezon) — nowa wersja appki
 *
 * Co to jest: strona serwerowa z guardem — bez sesji przekierowuje na /logowanie, zawodnika
 * bez uprawnień admina na /pulpit. Dane ekranu liczy od razu na serwerze.
 * Robi: pobierzZalogowanego → pobierzDaneSezonuAdmina + pobierzLicznikiAdmina → <AppShell tryb="admin"><SezonAdminaEkran/></AppShell>.
 * Parametry adresu: brak.
 * Używany przez: zakładkę „Sezon” w AppShell (tryb admin), widżet „Sezon” na pulpicie admina.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzLicznikiAdmina } from "@/lib/admin"
import { pobierzDaneSezonuAdmina } from "@/lib/admin-sezon"
import { pobierzZalogowanego } from "@/lib/sesja"
import { SezonAdminaEkran } from "./sezon-admina-ekran"

export const dynamic = "force-dynamic"

export default async function AdminSezonPage() {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/admin/sezon"))
  if (!ja.admin) redirect("/pulpit")
  const dane = await pobierzDaneSezonuAdmina()
  const liczniki = await pobierzLicznikiAdmina()

  return (
    <AppShell tryb="admin" licznikRozliczen={liczniki.rozliczenia} licznikAkceptacji={liczniki.akceptacje}>
      <SezonAdminaEkran poczatkowe={dane} />
    </AppShell>
  )
}
