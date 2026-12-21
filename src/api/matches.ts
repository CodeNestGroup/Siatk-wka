import { db } from './client';
import { toApiError } from './errors';
import type { NotificationMatch } from './types';

/**
 * Mecze od `fromDate` z flagą, czy gracz jest na nie zapisany — wejście do przypomnień.
 * Mecze i zapisy gracza pobierane równolegle.
 */
export async function fetchNotificationMatches(playerId: string, fromDate: string): Promise<NotificationMatch[]> {
  const [matchesRes, regsRes] = await Promise.all([
    db.from('matches').select('id, title, date, time_start, location, status_id').gte('date', fromDate).limit(500),
    db.from('match_registrations').select('match_id').eq('player_id', playerId).limit(1000),
  ]);
  if (matchesRes.error) throw toApiError(matchesRes.error, 'przypomnienia: mecze');
  if (regsRes.error) throw toApiError(regsRes.error, 'przypomnienia: zapisy');
  const registered = new Set((regsRes.data ?? []).map((r) => r.match_id));
  return (matchesRes.data ?? []).map((m) => ({
    id: m.id,
    title: m.title,
    date: m.date,
    time_start: m.time_start,
    location: m.location,
    status_id: m.status_id,
    isRegistered: registered.has(m.id),
  }));
}
