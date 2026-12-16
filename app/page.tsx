/**
 * Strona startowa (/) — rozdziela gości i zalogowanych
 *
 * Co to jest: dawniej tu był cały pulpit starej appki. Teraz „/” tylko przekierowuje.
 * Robi:
 * - /?match=<id> (linki ze starych powiadomień) → /pulpit?mecz=<id> (bez sesji /pulpit sam odsyła
 *   na /logowanie i wraca do meczu po zalogowaniu) — ma pierwszeństwo, żeby link z pusha nie
 *   lądował na stronie promocyjnej,
 * - zalogowany → /pulpit,
 * - gość → /o-aplikacji (strona promocyjna; decyzja Mateusza 2026-12-16).
 * Używany przez: stare zakładki i linki, link do appki rozsyłany ludziom.
 * Uwagi: zainstalowana appka (PWA) startuje z /pulpit (app/manifest.ts), nie z „/”, żeby
 *   zawodnik po wygaśnięciu sesji zobaczył logowanie, a nie reklamę.
 */
import { redirect } from "next/navigation"
import { czyUuid } from "@/lib/mecze"
import { pobierzZalogowanego } from "@/lib/sesja"

export default async function Start({ searchParams }: { searchParams: Promise<{ match?: string | string[] }> }) {
  const { match } = await searchParams
  if (typeof match === "string" && czyUuid(match)) redirect(`/pulpit?mecz=${match}`)
  redirect((await pobierzZalogowanego()) ? "/pulpit" : "/o-aplikacji")
}
