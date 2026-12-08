/**
 * Ogłoszenia w panelu admina (/admin/ogloszenia) — nowa wersja appki
 *
 * Co to jest: strona serwerowa z guardem — bez sesji przekierowuje na /logowanie, zawodnika
 * bez uprawnień admina na /pulpit. Dane ekranu liczy od razu na serwerze.
 * Robi: pobierzZalogowanego → pobierzDaneOgloszenAdmina + pobierzLicznikiAdmina → <AppShell tryb="admin"><OgloszeniaAdminaEkran/></AppShell>.
 * Parametry adresu: `og` (id ogłoszenia do otwarcia — z widżetu „Najnowsze ogłoszenie” na pulpicie admina).
 * Używany przez: zakładkę „Ogłoszenia” w AppShell (tryb admin), pulpit admina.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzLicznikiAdmina } from "@/lib/admin"
import { pobierzDaneOgloszenAdmina } from "@/lib/admin-ogloszenia"
import { pobierzZalogowanego } from "@/lib/sesja"
import { OgloszeniaAdminaEkran } from "./ogloszenia-admina-ekran"

export const dynamic = "force-dynamic"

export default async function AdminOgloszeniaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/admin/ogloszenia"))
  if (!ja.admin) redirect("/pulpit")
  const dane = await pobierzDaneOgloszenAdmina()
  const liczniki = await pobierzLicznikiAdmina()
  const sp = await searchParams
  const og = Array.isArray(sp.og) ? sp.og[0] : sp.og

  return (
    <AppShell tryb="admin" licznikRozliczen={liczniki.rozliczenia} licznikAkceptacji={liczniki.akceptacje}>
      <OgloszeniaAdminaEkran poczatkowe={dane} og={og ?? ""} />
    </AppShell>
  )
}
