// Funkcje do pobierania danych o meczach z bazy Supabase.
import { db } from './client';
import { toApiError } from './errors';
import { one } from './shared';
import type { NotificationMatch } from './types';

// Pobiera listę zarejestrowanych meczów gracza od podanej daty.
export async function fetchNotificationMatches(playerId: string, fromDate: string): Promise<NotificationMatch[]> {
  const { data, error } = await db
    .from('match_registrations')
    .select('matches!inner(id, title, date, time_start, location, status_id)')
    .eq('player_id', playerId)
    .gte('matches.date', fromDate)
    .limit(500);
  if (error) throw toApiError(error, 'przypomnienia');
  const result: NotificationMatch[] = [];
  for (const row of (data ?? []) as any[]) {
    const m = one(row.matches) as any;
    if (!m) continue;
    result.push({
      id: m.id,
      title: m.title,
      date: m.date,
      time_start: m.time_start,
      location: m.location,
      status_id: m.status_id,
      isRegistered: true,
    });
  }
  return result;
}
