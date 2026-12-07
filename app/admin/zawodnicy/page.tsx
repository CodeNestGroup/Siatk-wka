/**
 * Zawodnicy w panelu admina (/admin/zawodnicy) — nowa wersja appki
 *
 * Co to jest: strona serwerowa z guardem — bez sesji przekierowuje na /logowanie, zawodnika
 * bez uprawnień admina na /pulpit. Dane ekranu liczy od razu na serwerze.
 * Robi: pobierzZalogowanego → pobierzDaneZawodnikowAdmina → <AppShell tryb="admin"><ZawodnicyAdminaEkran/></AppShell>.
 * Parametry adresu: `widok` (on/off/pend) — widżet „Konta do akceptacji” na pulpicie otwiera `pend`.
 * Używany przez: zakładkę „Zawodnicy” w AppShell (tryb admin), pulpit admina.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { pobierzDaneZawodnikowAdmina } from "@/lib/admin-zawodnicy"
import { pobierzZalogowanego } from "@/lib/sesja"
import { ZawodnicyAdminaEkran } from "./zawodnicy-admina-ekran"

export const dynamic = "force-dynamic"

export default async function AdminZawodnicyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ja = await pobierzZalogowanego()
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent("/admin/zawodnicy"))
  if (!ja.admin) redirect("/pulpit")
  const dane = await pobierzDaneZawodnikowAdmina(ja.id)
  const sp = await searchParams
  const widok = Array.isArray(sp.widok) ? sp.widok[0] : sp.widok

  return (
    <AppShell tryb="admin" licznikAkceptacji={dane.zawodnicy.filter((z) => z.status === "pend").length}>
      <ZawodnicyAdminaEkran poczatkowe={dane} widok={widok ?? ""} />
    </AppShell>
  )
}
