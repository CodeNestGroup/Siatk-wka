// Udostępnia stałe kolumn zapytań oraz funkcje mapujące dane.
import type { StatPlayer, StatReg } from '@/lib/stats';
import { warsawToday } from '@/lib/matchTime';

// Definiuje listę kolumn dla tabeli meczów.
export const MATCH_COLUMNS =
  'id, title, date, time_start, time_end, location, max_players, capacity, price_per_player, status_id, created_at';

// Kolumny zapisu potrzebne do ustalenia kolejności składu.
export const ORDER_COLUMNS = 'id, match_id, player_id, created_at';

// Definiuje listę kolumn dla statystyk zawodników.
export const STAT_PLAYER_COLUMNS = 'id, full_name, player_status_id, is_core_roster, core_order';

// Zwraca aktualną datę w strefie czasowej Warszawy.
export const today = (): string => warsawToday();

// Wyodrębnia pierwszy element z tablicy lub null.
export function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

// Mapuje surowe dane na obiekt StatPlayer.
export function toStatPlayer(p: any): StatPlayer {
  return {
    id: p.id,
    name: p.full_name?.trim() || 'Zawodnik',
    active: p.player_status_id === 1,
    position: p.is_core_roster ? (p.core_order ?? null) : null,
  };
}

// Mapuje surowe dane na obiekt StatReg.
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
