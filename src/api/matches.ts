import { db } from './client';
import { chunk, toApiError } from './errors';
import type { Match, NotificationMatch } from './types';
import type { StatMatch } from '@/lib/stats';
import type { FinMatch } from '@/lib/finance';

// Jawna lista kolumn zamiast select('*') — kontrakt typu Match.
const MATCH_COLUMNS =
  'id, title, date, time_start, time_end, location, max_players, capacity, price_per_player, status_id, created_at';

// Najbliższy mecz liczony od daty UTC — tak jak wcześniej w widoku meczu.
const utcToday = () => new Date().toISOString().split('T')[0];

/**
 * Terminarz: wszystkie mecze od `fromDate` wzwyż + 50 starszych (zakładka Zakończone).
 * Oba zapytania lecą równolegle.
 */
export async function fetchScheduleMatches(fromDate: string): Promise<Match[]> {
  const [recent, older] = await Promise.all([
    db.from('matches').select(MATCH_COLUMNS).gte('date', fromDate),
    db.from('matches').select(MATCH_COLUMNS).lt('date', fromDate).order('date', { ascending: false }).limit(50),
  ]);
  if (recent.error) throw toApiError(recent.error, 'terminarz: nadchodzące');
  if (older.error) throw toApiError(older.error, 'terminarz: zakończone');
  return [...(recent.data ?? []), ...(older.data ?? [])] as Match[];
}

/** Jeden mecz po id. Rzuca ApiError (code 'not_found', gdy brak). */
export async function fetchMatchById(matchId: string): Promise<Match> {
  const { data, error } = await db.from('matches').select(MATCH_COLUMNS).eq('id', matchId).single();
  if (error || !data) throw toApiError(error, 'mecz po id');
  return data as Match;
}

/** Najbliższy nadchodzący mecz (ekran Start) albo null, gdy nic nie zaplanowano. */
export async function fetchNearestMatch(): Promise<Match | null> {
  const { data, error } = await db
    .from('matches')
    .select(MATCH_COLUMNS)
    .gte('date', utcToday())
    .order('date', { ascending: true })
    .order('time_start', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw toApiError(error, 'najbliższy mecz');
  return (data as Match) ?? null;
}

/** Samo id najbliższego meczu — do sprawdzenia, czy oglądany mecz jest "tym z ekranu Start". */
export async function fetchNearestMatchId(): Promise<string | null> {
  const { data, error } = await db
    .from('matches')
    .select('id')
    .gte('date', utcToday())
    .order('date', { ascending: true })
    .order('time_start', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw toApiError(error, 'id najbliższego meczu');
  return data?.id ?? null;
}

/**
 * Mecze od `fromDate` z flagą, czy gracz jest na nie zapisany — wejście do przypomnień.
 * Mecze i zapisy gracza pobierane równolegle.
 */
export async function fetchNotificationMatches(playerId: string, fromDate: string): Promise<NotificationMatch[]> {
  const [matchesRes, regsRes] = await Promise.all([
    db.from('matches').select('id, title, date, time_start, location, status_id').gte('date', fromDate),
    db.from('match_registrations').select('match_id').eq('player_id', playerId),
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

/** Mecze sezonu (statystyki), rosnąco po dacie. */
export async function fetchSeasonMatches(seasonId: string): Promise<StatMatch[]> {
  const { data, error } = await db
    .from('matches')
    .select('id, date, time_end, price_per_player, capacity, max_players, status_id')
    .eq('season_id', seasonId)
    .order('date', { ascending: true })
    .limit(400);
  if (error) throw toApiError(error, 'mecze sezonu');
  return (data ?? []).map((m) => ({
    id: m.id,
    date: m.date,
    timeEnd: m.time_end ?? null,
    price: Number(m.price_per_player) || 0,
    capacity: m.capacity,
    maxPlayers: m.max_players,
    statusId: m.status_id ?? null,
  }));
}

const FIN_COLUMNS = 'id, date, time_start, title, price_per_player, capacity, max_players, status_id, season_id';

/**
 * Mecze o podanych id do rozliczeń (finanse). Kawałki lecą równolegle.
 * Jeśli baza nie ma jeszcze kolumny is_settled, mecze wracają z settled = false.
 */
export async function fetchFinanceMatches(ids: string[]): Promise<FinMatch[]> {
  if (ids.length === 0) return [];
  const run = (columns: string) =>
    Promise.all(chunk(ids).map((part) => db.from('matches').select(columns).in('id', part).limit(1000)));

  let hasSettled = true;
  let results = await run(`${FIN_COLUMNS}, is_settled`);
  if (results.some((r) => r.error?.message?.includes('is_settled'))) {
    hasSettled = false;
    results = await run(FIN_COLUMNS);
  }

  const out: FinMatch[] = [];
  for (const { data, error } of results) {
    if (error) throw toApiError(error, 'finanse: mecze');
    for (const m of (data ?? []) as any[]) {
      out.push({
        id: m.id,
        date: m.date,
        timeStart: m.time_start ?? null,
        title: m.title ?? null,
        price: Number(m.price_per_player) || 0,
        capacity: m.capacity,
        maxPlayers: m.max_players,
        statusId: m.status_id ?? null,
        seasonId: m.season_id ?? null,
        settled: hasSettled ? !!m.is_settled : false,
      });
    }
  }
  return out;
}
