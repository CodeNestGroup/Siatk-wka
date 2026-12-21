// Wspólne kawałki zapytań i mapowania wierszy używane przez kilka plików src/api/.
import type { StatPlayer, StatReg } from '@/lib/stats';
import { warsawToday } from '@/lib/matchTime';

/** Jawna lista kolumn meczu zamiast select('*') — kontrakt typu Match. */
export const MATCH_COLUMNS =
  'id, title, date, time_start, time_end, location, max_players, capacity, price_per_player, status_id, created_at';

/** Kolumny zapisu potrzebne do ustalenia składu/rezerwy (kolejność = created_at). */
export const ORDER_COLUMNS = 'match_id, player_id, created_at';

export const STAT_PLAYER_COLUMNS = 'id, full_name, player_status_id, is_core_roster, core_order';

/** "Dziś" w czasie polskim (daty meczów w bazie są w czasie polskim). */
export const today = (): string => warsawToday();

/** Relacje 1:1 z PostgREST potrafią przyjść jako obiekt albo tablica — API zawsze oddaje obiekt. */
export function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export function toStatPlayer(p: any): StatPlayer {
  return {
    id: p.id,
    name: p.full_name?.trim() || 'Zawodnik',
    active: p.player_status_id === 1,
    position: p.is_core_roster ? (p.core_order ?? null) : null,
  };
}

export function toStatReg(r: any): StatReg {
  return {
    id: String(r.id),
    matchId: r.match_id,
    playerId: r.player_id,
    createdAt: r.created_at ?? null,
    isPaid: !!r.is_paid,
    paidFromCredit: !!r.paid_from_credit,
  };
}
