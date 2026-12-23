/**
 * GET /api/cron/match-reminders — codzienne przypomnienie push o dzisiejszych meczach
 *
 * Co to jest: endpoint wywoływany raz dziennie rano przez Vercel Cron (patrz vercel.json),
 * a nie przez przeglądarkę. Sprawdza, czy dziś (wg czasu Europe/Warsaw) jest jakiś
 * nieodwołany mecz, i jeśli tak — wysyła push "Dziś masz mecz!" do składu tego meczu
 * (pierwsze `capacity` zapisów; wcześniej szło do wszystkich subskrybentów), z pominięciem
 * graczy z wyłączonym „Przypomnienie przed meczem” (rodzaj "przypomnienia").
 * Eksportuje / robi: GET — liczy dzisiejszą datę w polskiej strefie czasowej (uwzględnia
 * czas letni/zimowy), pobiera mecze na tę datę, odfiltrowuje odwołane (odwołane (jak `isMatchCancelled`)),
 * i dla każdego pozostałego woła `sendPushToAll` z godziną i miejscem meczu w treści.
 * Używany przez: Vercel Cron (harmonogram w vercel.json) — nie jest wołany z appki.
 * Uwagi: Vercel Hobby pozwala na crony maks. raz dziennie (stąd "poranne przypomnienie
 * o dzisiejszym meczu", a nie precyzyjne "za 2h masz mecz"). Endpoint jest zabezpieczony
 * nagłówkiem `Authorization: Bearer $CRON_SECRET` — Vercel dołącza go automatycznie do
 * wywołań cronowych, gdy zmienna środowiskowa CRON_SECRET jest ustawiona w projekcie;
 * bez poprawnego sekretu ktokolwiek zgadujący ten URL mógłby masowo spamować graczy.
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

  type Wiersz = { start: string | null; miejsce: string | null; sklad: string[] }
  let mecze: Wiersz[]
  try {
    // Skład = pierwszych `pojemność` zapisów według created_at (reszta to rezerwa) — jak w mvp-vote-reminder.
    mecze = await sql<Wiersz[]>`
      select to_char(m.time_start, 'HH24:MI') as start, m.location as miejsce,
        coalesce((
          select array_agg(r.player_id order by r.created_at nulls last, r.id)
          from (
            select id, player_id, created_at from match_registrations
            where match_id = m.id
            order by created_at nulls last, id
            limit coalesce(m.capacity, m.max_players, 12)
          ) r
        ), '{}') as sklad
      from matches m left join matches_status s on s.id = m.status_id
      where m.date = ${todayStr}::date and not (m.status_id is not distinct from 4 or coalesce(s.name ilike '%odwoł%', false))
      order by m.time_start nulls last
    `
  } catch (e) {
    return blad(e)
  }

  let totalSent = 0
  for (const m of mecze) {
    const body = [m.start ? `Dziś o ${m.start}` : "Dziś", m.miejsce].filter(Boolean).join(" • ")
    if (m.sklad.length === 0) continue
    const { sent } = await sendPushToAll({ title: "Dziś masz mecz! 🏐", body, url: "/pulpit", onlyPlayerIds: m.sklad, rodzaj: "przypomnienia" })
    totalSent += sent
  }

  return NextResponse.json({ ok: true, date: todayStr, matches: mecze.length, sent: totalSent })
}
