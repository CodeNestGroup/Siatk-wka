/**
 * GET /api/cron/match-tomorrow — wieczorne pytanie push „Grasz jutro?”
 *
 * Co to jest: endpoint wywoływany raz dziennie wieczorem przez Vercel Cron (patrz vercel.json),
 * a nie przez przeglądarkę. Dzień przed meczem pyta skład, czy na pewno gra, żeby kto nie może,
 * wypisał się od razu, a osoba z rezerwy dowiedziała się wcześniej niż w dniu meczu.
 * Eksportuje / robi: GET — bierze jutrzejsze (Europe/Warsaw) nieodwołane mecze i dla każdego woła
 * `sendPushToAll` do składu (pierwsze `capacity` osób), z pominięciem graczy z wyłączonym
 * „Przypomnienie przed meczem” (rodzaj "przypomnienia"). 200 { ok, date, matches, sent } | 401 | 500.
 * Używany przez: Vercel Cron (harmonogram w vercel.json) — nie jest wołany z appki.
 * Uwagi:
 * - Pytamy skład, nie osoby bez zapisu: stały skład dopisuje admin, więc ktoś może być na liście,
 *   choć sam nic nie kliknął. Rezerwa nie dostaje pytania, bo jeszcze nie gra.
 * - Odpowiedzi „Będę” nie zapisujemy (decyzja Mateusza z 22.12.2026: na początek bez zmian w bazie).
 *   Link otwiera szczegóły meczu, tam jest „Wypisz się”.
 * - Harmonogram jest w UTC: 17:00 to 18:00 czasu polskiego zimą i 19:00 latem, a Vercel Hobby może
 *   uruchomić crona o dowolnej minucie tej godziny.
 * - Autoryzacja: nagłówek `Authorization: Bearer $CRON_SECRET`, jak w pozostałych cronach.
 */
import { NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { sendPushToAll } from "@/lib/push-server"
import { autoryzowany } from "../wspolne"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  if (!autoryzowany(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    // Po północy „jutro” oznaczałoby już inny dzień, więc pytanie jest ważne tylko do końca dnia.
    const [{ jutro, waznosc }] = await sql<{ jutro: string; waznosc: number }[]>`
      select to_char(d + 1, 'YYYY-MM-DD') as jutro, extract(epoch from ((d + 1)::timestamp at time zone 'Europe/Warsaw') - now())::int as waznosc
      from (select (now() at time zone 'Europe/Warsaw')::date as d) x`
    // Skład liczony jak w lib/finanse.ts: najpierw bez powtórzonych zapisów tej samej osoby, potem
    // pierwszych `pojemność` według kolejności zapisu.
    const mecze = await sql<{ id: string; start: string | null; miejsce: string | null; sklad: string[] }[]>`
      select m.id, to_char(m.time_start, 'HH24:MI') as start, nullif(trim(m.location), '') as miejsce,
        coalesce((
          select array_agg(k.player_id order by k.nr)
          from (
            select j.player_id, row_number() over (order by j.created_at nulls last, j.id) as nr
            from (
              select distinct on (player_id) player_id, created_at, id
              from match_registrations where match_id = m.id
              order by player_id, created_at nulls last, id
            ) j
          ) k
          where k.nr <= coalesce(m.capacity, m.max_players, 12)
        ), '{}') as sklad
      from matches m left join matches_status s on s.id = m.status_id
      where m.date = ${jutro}::date and not (m.status_id is not distinct from 4 or coalesce(s.name ilike '%odwoł%', false))
      order by m.time_start nulls last
    `

    let wyslane = 0
    for (const m of mecze) {
      if (m.sklad.length === 0) continue
      const kiedyGdzie = [m.start ? `Jutro o ${m.start}` : "Jutro", m.miejsce].filter(Boolean).join(" • ")
      const { sent } = await sendPushToAll({
        title: "Grasz jutro? 🏐",
        body: `${kiedyGdzie}. Jeśli nie możesz, wypisz się teraz, żeby ktoś z rezerwy zdążył się przygotować.`,
        url: `/pulpit?mecz=${m.id}`,
        onlyPlayerIds: m.sklad,
        rodzaj: "przypomnienia",
        waznosc,
      })
      wyslane += sent
    }
    return NextResponse.json({ ok: true, date: jutro, matches: mecze.length, sent: wyslane })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
