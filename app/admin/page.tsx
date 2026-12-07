/**
 * Panel admina (/admin) — pulpit admina nowej wersji appki
 *
 * Co to jest: strona serwerowa z guardem — bez sesji przekierowuje na /logowanie, zawodnika
 * bez uprawnień admina na /pulpit. Dane pulpitu liczy od razu na serwerze.
 * Robi: pobierzZalogowanego → pobierzPulpitAdmina → <AppShell tryb="admin" licznikRozliczen={dane.doRozliczenia.length} licznikAkceptacji={dane.oczekujacy.length}><PulpitAdminaEkran/></AppShell>.
 * Używany przez: przełącznik Zawodnik/Admin w nagłówku, menu konta, kartę „Administracja” w Ustawieniach.
 * Uwagi: stare ekrany admina (/, /players, /finances…) działają dalej, dopóki nie powstaną nowe.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzPulpitAdmina } from "@/lib/admin"
import { pobierzZalogowanego } from "@/lib/sesja"
import { PulpitAdminaEkran } from "./pulpit-admina-ekran"

export const dynamic = "force-dynamic"

export default async function AdminPage() {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/admin"))
  if (!ja.admin) redirect("/pulpit")
  const dane = await pobierzPulpitAdmina(ja.id)

  return (
    <AppShell tryb="admin" licznikRozliczen={dane.doRozliczenia.length}>
      <PulpitAdminaEkran dane={dane} />
    </AppShell>
  )
}
