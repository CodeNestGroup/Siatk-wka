/**
 * Mecze w panelu admina (/admin/mecze) — nowa wersja appki
 *
 * Co to jest: strona serwerowa z guardem — bez sesji przekierowuje na /logowanie, zawodnika
 * bez uprawnień admina na /pulpit. Dane ekranu liczy od razu na serwerze.
 * Robi: pobierzZalogowanego → pobierzDaneMeczowAdmina + pobierzLicznikiAdmina → <AppShell tryb="admin"><MeczeAdminaEkran/></AppShell>.
 * Parametry adresu: `mecz` (id meczu do otwarcia), `edycja=1` (od razu w edycji), `filtr`
 * (all/up/due/done/cancel) — używane przez widżety i przycisk „Edytuj mecz” na pulpicie admina.
 * Używany przez: zakładkę „Mecze” w AppShell (tryb admin), pulpit admina.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzLicznikiAdmina } from "@/lib/admin"
import { pobierzDaneMeczowAdmina } from "@/lib/admin-mecze"
import { pobierzZalogowanego } from "@/lib/sesja"
import { MeczeAdminaEkran } from "./mecze-admina-ekran"

export const dynamic = "force-dynamic"

export default async function AdminMeczePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/admin/mecze"))
  if (!ja.admin) redirect("/pulpit")
  const dane = await pobierzDaneMeczowAdmina()
  const liczniki = await pobierzLicznikiAdmina()
  const sp = await searchParams
  const jeden = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ""

  return (
    <AppShell tryb="admin" licznikRozliczen={liczniki.rozliczenia} licznikAkceptacji={liczniki.akceptacje}>
      <MeczeAdminaEkran poczatkowe={dane} mecz={jeden(sp.mecz)} edycja={jeden(sp.edycja) === "1"} filtr={jeden(sp.filtr)} />
    </AppShell>
  )
}
