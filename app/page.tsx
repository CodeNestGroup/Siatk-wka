/**
 * Strona startowa (/) — przekierowanie na pulpit nowego wyglądu
 *
 * Co to jest: dawniej tu był cały pulpit starej appki. Teraz „/” tylko przekierowuje.
 * Robi: /?match=<id> (linki ze starych powiadomień) → /pulpit?mecz=<id>, wszystko inne → /pulpit.
 * Bez sesji /pulpit sam odsyła na /logowanie.
 * Używany przez: start PWA (manifest start_url "/"), stare zakładki i linki.
 */
import { redirect } from "next/navigation"
import { czyUuid } from "@/lib/mecze"

export default async function Start({ searchParams }: { searchParams: Promise<{ match?: string | string[] }> }) {
  const { match } = await searchParams
  redirect(typeof match === "string" && czyUuid(match) ? `/pulpit?mecz=${match}` : "/pulpit")
}
