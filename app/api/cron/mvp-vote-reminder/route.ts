/**
 * GET /api/cron/mvp-vote-reminder — przypomnienie o głosowaniu na MVP po dzisiejszym meczu
 *
 * Co to jest: endpoint wywoływany raz dziennie wieczorem przez Vercel Cron (patrz
 * vercel.json), a nie przez przeglądarkę. Sprawdza, czy dziś (wg czasu Europe/Warsaw) był
 * jakiś nieodwołany mecz, i jeśli tak — wysyła push "Zagłosuj na MVP" tylko do graczy z
 * JEGO głównego składu (nie do rezerwy, nie do reszty klubu — patrz `wasInPlayingRoster`
 * w starej appki (usunięty components/dashboard/match-detail.tsx), ta sama zasada co przy samym głosowaniu).
 * Eksportuje / robi: GET — liczy dzisiejszą datę w polskiej strefie czasowej, pobiera
 * dzisiejsze mecze wraz z ich zapisami (`match_registrations`, posortowane po `created_at`
 * — DOKŁADNIE ten sam sposób wyznaczania składu głównego co `mainRoster()` w lib/data.ts
 * i fetchowanie w app/page.tsx), bierze pierwszych `max_players` zapisanych jako główny
 * skład, i woła `sendPushToAll` z `onlyPlayerIds` ograniczonym do nich.
 * Używany przez: Vercel Cron (harmonogram w vercel.json) — nie jest wołany z appki.
 * Uwagi: Vercel Hobby pozwala na crony maks. raz dziennie o STAŁEJ porze (UTC), więc to
 * "wieczorne przypomnienie o dzisiejszym meczu", a nie precyzyjny wyzwalacz "dokładnie w
 * momencie końca meczu" — 20:00 UTC (~21-22 czasu polskiego, zależnie od czasu letniego)
 * wypada wystarczająco długo po typowej godzinie 19:00-21:00, żeby mecz już się skończył.
 * Link w powiadomieniu (`?match=<id>`) korzysta z deep-linku dodanego dla globalnej
 * wyszukiwarki (app/page.tsx) — klik od razu otwiera szczegóły tego meczu z kartą MVP.
 * Dane: serwerowa baza przez lib/db.ts (nie klucz anon), więc cron działa też po odebraniu
 * praw roli anon. Linki w powiadomieniach prowadzą na ekrany nowego wyglądu.
 */
import { NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { sendPushToAll } from "@/lib/push-server"

// "Dziś" liczone w polskiej strefie czasowej, niezależnie od godziny UTC, o której odpala się
// Vercel Cron (i od zmiany czasu lato/zima).
function todayInWarsaw(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date())
}

function autoryzowany(request: Request) {
  // Bez ustawionego CRON_SECRET porównanie dawało "Bearer undefined" — każdy mógł odpalić crona.
  const sekret = process.env.CRON_SECRET
  return !!sekret && request.headers.get("authorization") === `Bearer ${sekret}`
}

const blad = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })

export async function GET(request: Request) {
  if (!autoryzowany(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const todayStr = todayInWarsaw()

  type Wiersz = { id: string; miejsce: string | null; sklad: string[] }
  let mecze: Wiersz[]
  try {
    // Skład = pierwszych `pojemność` zapisów według created_at (reszta to rezerwa).
    mecze = await sql<Wiersz[]>`
      select m.id, m.location as miejsce,
        coalesce((
          select array_agg(r.player_id order by r.created_at)
          from (
            select player_id, created_at from match_registrations
            where match_id = m.id
            order by created_at
            limit coalesce(m.capacity, m.max_players, 12)
          ) r
        ), '{}') as sklad
      from matches m left join matches_status s on s.id = m.status_id
      where m.date = ${todayStr}::date and not (m.status_id is not distinct from 4 or coalesce(s.name ilike '%odwoł%', false))
    `
  } catch (e) {
    return blad(e)
  }

  let totalSent = 0
  for (const m of mecze) {
    if (m.sklad.length === 0) continue
    const { sent } = await sendPushToAll({
      title: "Zagłosuj na MVP dzisiejszego meczu! 🏆",
      body: m.miejsce ? `Kto błyszczał dziś w ${m.miejsce}? Oddaj głos.` : "Kto dziś błyszczał? Oddaj głos.",
      url: `/pulpit?mecz=${m.id}`,
      onlyPlayerIds: m.sklad,
    })
    totalSent += sent
  }

  return NextResponse.json({ ok: true, matches: mecze.length, sent: totalSent })
}
