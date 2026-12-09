/**
 * GET /api/cron/settlement-reminders — codzienne przypomnienie dla admina o nierozliczonych meczach
 *
 * Co to jest: endpoint wywoływany raz dziennie rano przez Vercel Cron (patrz vercel.json),
 * a nie przez przeglądarkę. Szuka WSZYSTKICH minionych, nieodwołanych meczów, których
 * admin nie kliknął "Zatwierdź i rozlicz" (is_settled = false), i wysyła jedno zbiorcze
 * przypomnienie — tylko do adminów, nie do wszystkich graczy.
 * Eksportuje / robi: GET — liczy dzisiejszą datę w Europe/Warsaw, pobiera mecze z datą
 * wcześniejszą, odfiltrowuje odwołane (odwołane (jak `isMatchCancelled`)) i już rozliczone, znajduje
 * adminów (`players.role_id === 1`) i woła `sendPushToAll` z `onlyPlayerIds` ograniczonym
 * do ich subskrypcji.
 * Używany przez: Vercel Cron (harmonogram w vercel.json) — nie jest wołany z appki.
 * Uwagi: celowo sprawdza WSZYSTKIE zaległe mecze, nie tylko wczorajszy — jeśli admin
 * przegapi jedno przypomnienie, dostanie kolejne następnego dnia, dopóki nie rozliczy.
 * Bez tego zaległości cicho by się piętrzyły (patrz uwaga w vercel.json o tym, że kod
 * już wcześniej znalazł kilka takich zapomnianych meczów w bazie).
 * Dane: serwerowa baza przez lib/db.ts (nie klucz anon), więc cron działa też po odebraniu
 * praw roli anon. Linki w powiadomieniach prowadzą na ekrany nowego wyglądu.
 */
import { NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { sendPushToAll } from "@/lib/push-server"
import { formatDatePL } from "@/lib/utils"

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

  let daty: { data: string }[]
  let adminIds: string[]
  try {
    daty = await sql<{ data: string }[]>`
      select to_char(m.date, 'YYYY-MM-DD') as data
      from matches m left join matches_status s on s.id = m.status_id
      where m.date < ${todayStr}::date and not coalesce(m.is_settled, false) and not (m.status_id is not distinct from 4 or coalesce(s.name ilike '%odwoł%', false))
      order by m.date
    `
    if (daty.length === 0) return NextResponse.json({ ok: true, unsettled: 0, sent: 0 })
    adminIds = (await sql<{ id: string }[]>`select id from players where role_id = 1`).map((a) => a.id)
  } catch (e) {
    return blad(e)
  }

  const dateList = daty.map((m) => formatDatePL(m.data)).join(", ")
  const title = daty.length === 1 ? "Nierozliczony mecz" : `Nierozliczone mecze (${daty.length})`
  const body = `${dateList} — rozlicz w panelu admina, w zakładce Mecze`
  const { sent } = await sendPushToAll({ title, body, url: "/admin/mecze", onlyPlayerIds: adminIds })

  return NextResponse.json({ ok: true, unsettled: daty.length, sent })
}
