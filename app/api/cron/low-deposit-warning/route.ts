/**
 * GET /api/cron/low-deposit-warning — przypomnienie "Twój depozyt się kończy"
 *
 * Co to jest: endpoint wywoływany raz dziennie rano przez Vercel Cron (patrz vercel.json),
 * a nie przez przeglądarkę. Sprawdza salda z `player_balances` (Nadpłaty Graczy — patrz
 * supabase/player-credit-ledger-migration.sql) i wysyła spersonalizowany push do każdego
 * gracza, którego depozyt jest DODATNI, ale niższy niż cena najbliższego meczu — czyli za
 * mało, żeby automatycznie pokryć kolejny zapis (handleJoinMatch w match-detail.tsx).
 * Eksportuje / robi: GET — ustala próg jako cenę najbliższego, nieodwołanego meczu (fallback
 * 25 zł, gdy żaden nie jest zaplanowany), pobiera `player_balances` z `0 < balance < próg`,
 * i dla każdego woła `sendPushToAll` z `onlyPlayerIds: [gracz]` (jeden, spersonalizowany push
 * na osobę — inni gracze nic nie dostają).
 * Używany przez: Vercel Cron (harmonogram w vercel.json) — nie jest wołany z appki.
 * Uwagi: celowo `balance > 0` (nie `>= 0`) — gracz z zerowym/wyczerpanym depozytem po prostu
 * wraca do płacenia gotówką na hali, to nie jest "kończący się" depozyt, tylko już skończony;
 * to osobna, mniej pilna sytuacja niż ta, którą łapie ten cron. Harmonogram odpala go codziennie,
 * ale push wychodzi tylko w poniedziałek: codzienne powtórki tej samej treści skłaniały do
 * wyłączenia przypomnień, a razem z nimi znikało „Dziś masz mecz”.
 * Pomija osoby, które w Ustawieniach wyłączyły przypomnienia (rodzaj "przypomnienia").
 * Dane: serwerowa baza przez lib/db.ts (nie klucz anon), więc cron działa też po odebraniu
 * praw roli anon. Linki w powiadomieniach prowadzą na ekrany nowego wyglądu.
 */
import { NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { sendPushToAll } from "@/lib/push-server"
import { autoryzowany, blad, dzisWPolsce, poniedzialek } from "../wspolne"

export async function GET(request: Request) {
  if (!autoryzowany(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const todayStr = dzisWPolsce()
  if (!poniedzialek(todayStr)) return NextResponse.json({ ok: true, dzien: "nie poniedziałek", sent: 0 })

  let threshold: number
  let niskie: { id: string; balance: number }[]
  try {
    // Najbliższy nieodwołany mecz jako cena odniesienia (gdy brak — 25 zł).
    const [mecz] = await sql<{ cena: number | null }[]>`
      select m.price_per_player::float8 as cena
      from matches m left join matches_status s on s.id = m.status_id
      where m.date >= ${todayStr}::date and not (m.status_id is not distinct from 4 or coalesce(s.name ilike '%odwoł%', false))
      order by m.date, m.time_start nulls last
      limit 1
    `
    threshold = Number(mecz?.cena) || 25
    niskie = await sql<{ id: string; balance: number }[]>`
      select id, balance::float8 as balance from player_balances
      where balance > 0 and balance < ${threshold}
    `
  } catch (e) {
    return blad(e)
  }

  let totalSent = 0
  for (const p of niskie) {
    const balanceStr = Number(p.balance).toFixed(2).replace(/\.00$/, "").replace(".", ",")
    const { sent } = await sendPushToAll({
      title: "Twój depozyt się kończy",
      body: `Zostało Ci ${balanceStr} zł — dopłać depozyt, żeby kolejny zapis znów pokrył się automatycznie.`,
      url: "/finanse",
      onlyPlayerIds: [p.id],
      rodzaj: "przypomnienia",
    })
    totalSent += sent
  }

  return NextResponse.json({ ok: true, threshold, warned: niskie.length, sent: totalSent })
}
