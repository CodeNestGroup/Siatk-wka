/**
 * GET /api/cron/mvp-vote-reminder — przypomnienie o głosowaniu po meczu i ogłoszenie MVP
 *
 * Gdy administrator wyłączył MVP, nie wysyła nic. Prośbę o głos pomija też u osób z wyłączonymi przypomnieniami.
 * Co to jest: powiadomienie dla osób ze składu głównego, które jeszcze nie głosowały, oraz „Jesteś MVP!” dla
 *   zwycięzców głosowań, które właśnie się skończyły (zwykle mecz z poprzedniego dnia).
 * Eksportuje: GET — wybiera zakończone mecze i wysyła link do szczegółów każdego z nich.
 * Używany przez: Vercel Cron (vercel.json).
 * Uwagi: cron działa raz dziennie, planowo o 20:00 UTC (vercel.json), z poślizgiem do godziny. Bierzemy mecze
 * zakończone przez dobę do ostatniej 20:00 UTC, a nie „do teraz”: przy ruchomym oknie ten sam mecz dostawał dwa
 * przypomnienia albo żadnego. Zmiana godziny w vercel.json wymaga zmiany PORA_CRONA_MVP (lib/mvp.ts).
 */
import { NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { PORA_CRONA_MVP as PORA, zwyciezcyZamknietych } from "@/lib/mvp"
import { czyMvpWlaczone } from "@/lib/ustawienia-grupy"
import { sendPushToAll } from "@/lib/push-server"
import { autoryzowany, blad } from "../wspolne"

export async function GET(request: Request) {
  if (!autoryzowany(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  type Wiersz = { id: string; miejsce: string | null; sklad: string[] }
  let mecze: Wiersz[]
  let zwyciezcy: { id: string; razy: number }[]
  try {
    if (!(await czyMvpWlaczone())) return NextResponse.json({ ok: true, wylaczone: true, sent: 0 })
    // Tak jak w lib/mvp.ts liczymy tylko pierwszy zapis każdej osoby. Głosujących
    // pomijamy dopiero po ustaleniu składu, żeby nie wysłać przypomnienia rezerwie.
    const doba = sql`((date_trunc('day', (now() at time zone 'UTC') - ${PORA}::interval) + ${PORA}::interval) at time zone 'UTC')`
    mecze = await sql<Wiersz[]>`
      select m.id, m.location as miejsce,
        array(
          select sklad.player_id from (
            select j.player_id from (
              select distinct on (r.player_id) r.player_id, r.created_at, r.id
              from match_registrations r where r.match_id = m.id
              order by r.player_id, r.created_at nulls last, r.id
            ) j
            order by j.created_at nulls last, j.id
            limit coalesce(m.capacity, m.max_players, 12)
          ) sklad
          where not exists (
            select 1 from match_mvp_votes v where v.match_id = m.id and v.voter_id = sklad.player_id
          )
        ) as sklad
      from matches m left join matches_status s on s.id = m.status_id
      where ((m.date + coalesce(m.time_end, time '21:00')) at time zone 'Europe/Warsaw')
        > ${doba} - interval '1 day'
        and ((m.date + coalesce(m.time_end, time '21:00')) at time zone 'Europe/Warsaw') <= ${doba}
        and m.status_id is distinct from 4 and not coalesce(s.name ilike '%odwo%', false)
    `
    zwyciezcy = await zwyciezcyZamknietych(doba)
  } catch (e) {
    return blad(e)
  }

  let totalSent = 0
  for (const m of mecze) {
    if (m.sklad.length === 0) continue
    const { sent } = await sendPushToAll({
      title: "Zagłosuj na MVP meczu! 🏆",
      body: "Kto błyszczał na boisku? Oddaj głos." + (m.miejsce ? ` ${m.miejsce}` : ""),
      url: `/pulpit?mecz=${m.id}`,
      onlyPlayerIds: m.sklad,
      rodzaj: "przypomnienia",
      waznosc: 23 * 3600, // głosowanie kończy się dobę po tym cronie, a on rusza z poślizgiem do godziny
    })
    totalSent += sent
  }

  // Po ekran z gratulacjami prowadzi sam pulpit (components/vm/nagroda-mvp.tsx), więc link bez ?mecz=.
  for (const z of zwyciezcy) {
    const { sent } = await sendPushToAll({
      title: "Jesteś MVP! 🏆",
      body: "Grupa wybrała Cię najlepszym zawodnikiem meczu. " + (z.razy === 1 ? "To Twój pierwszy raz!" : `To już Twój ${z.razy}. raz.`),
      url: "/pulpit",
      onlyPlayerIds: [z.id],
    })
    totalSent += sent
  }

  return NextResponse.json({ ok: true, matches: mecze.length, winners: zwyciezcy.length, sent: totalSent })
}
