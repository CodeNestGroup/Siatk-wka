/**
 * Zawodnicy w panelu admina (/admin/zawodnicy) — nowa wersja appki
 *
 * Co to jest: strona serwerowa z guardem — bez sesji przekierowuje na /logowanie, zawodnika
 * bez uprawnień admina na /pulpit. Dane ekranu liczy od razu na serwerze.
 * Robi: pobierzZalogowanego → pobierzDaneZawodnikowAdmina + pobierzLicznikiAdmina → <AppShell tryb="admin"><ZawodnicyAdminaEkran/></AppShell>.
 * Parametry adresu: `widok` (on/off/pend) — widżet „Konta do akceptacji” na pulpicie otwiera `pend`; `zawodnik` (id) otwiera kartę zawodnika — link z „Depozytów” w Finansach admina.
 * Używany przez: zakładkę „Zawodnicy” w AppShell (tryb admin), pulpit admina.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzLicznikiAdmina } from "@/lib/admin"
import { pobierzDaneZawodnikowAdmina } from "@/lib/admin-zawodnicy"
import { pobierzZalogowanego } from "@/lib/sesja"
import { ZawodnicyAdminaEkran } from "./zawodnicy-admina-ekran"

export const dynamic = "force-dynamic"

export default async function AdminZawodnicyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/admin/zawodnicy"))
  if (!ja.admin) redirect("/pulpit")
  const dane = await pobierzDaneZawodnikowAdmina(ja.id)
  const liczniki = await pobierzLicznikiAdmina()
  const sp = await searchParams
  const widok = Array.isArray(sp.widok) ? sp.widok[0] : sp.widok
  const zawodnik = Array.isArray(sp.zawodnik) ? sp.zawodnik[0] : sp.zawodnik

  return (
    <AppShell tryb="admin" licznikRozliczen={liczniki.rozliczenia} licznikAkceptacji={liczniki.akceptacje}>
      <ZawodnicyAdminaEkran poczatkowe={dane} widok={widok ?? ""} zawodnik={zawodnik ?? ""} />
    </AppShell>
  )
}
