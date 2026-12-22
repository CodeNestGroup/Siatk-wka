// Zapytania pobierające całe ekrany: dane meczów, zapisów i statystyk z Supabase.
import { db } from './client';
import { toApiError } from './errors';
import { MATCH_COLUMNS, one, ORDER_COLUMNS, STAT_PLAYER_COLUMNS, toStatPlayer, toStatReg, today } from './shared';
import type {
  Match,
  MatchAnnouncement,
  MatchParticipant,
  MatchViewData,
  MyRegistrationRow,
  MyRegistrationsData,
  RegistrationOrderRow,
  ScheduleData,
} from './types';
import type { FinMatch, MyReg } from '@/lib/finance';
import type { StatMatch, StatPlayer, StatReg, StatVote } from '@/lib/stats';

// Rozdziela wiersz zapytania na obiekt meczu i tablicę jego zapisów.
function splitRegs(row: any): { match: Match; regs: RegistrationOrderRow[] } {
  const { match_registrations, ...match } = row;
  return { match: match as Match, regs: (match_registrations ?? []) as RegistrationOrderRow[] };
}

// Pobiera terminarz nadchodzących i zakończonych meczów.
export async function fetchSchedule(fromDate: string): Promise<ScheduleData> {
  const select = `${MATCH_COLUMNS}, match_registrations(${ORDER_COLUMNS})`;
  const byCreated = { referencedTable: 'match_registrations', ascending: true };
  const [recent, older] = await Promise.all([
    db.from('matches').select(select).gte('date', fromDate).order('created_at', byCreated),
    db
      .from('matches')
      .select(select)
      .lt('date', fromDate)
      .order('date', { ascending: false })
      .limit(50)
      .order('created_at', byCreated),
  ]);
  if (recent.error) throw toApiError(recent.error, 'terminarz: nadchodzące');
  if (older.error) throw toApiError(older.error, 'terminarz: zakończone');

  const matches: Match[] = [];
  const registrations: RegistrationOrderRow[] = [];
  // Iteruje po wynikach, rozpakowując każdy wiersz do osobnych kolekcji.
  for (const row of [...(recent.data ?? []), ...(older.data ?? [])]) {
    const { match, regs } = splitRegs(row);
    matches.push(match);
    registrations.push(...regs);
  }
  return { matches, registrations };
}

// Pobiera listę zapisów gracza wraz z danymi meczu i kolejnością.
export async function fetchMyRegistrationsWithOrder(playerId: string): Promise<MyRegistrationsData> {
  const { data, error } = await db
    .from('match_registrations')
    .select(
      `id, match_id, player_id, is_paid, created_at,
       matches(id, title, date, time_start, time_end, location, price_per_player, max_players, capacity, status_id,
               match_registrations(${ORDER_COLUMNS}))`
    )
    .eq('player_id', playerId)
    .order('created_at', { ascending: false })
    .limit(300)
    .order('created_at', { referencedTable: 'matches.match_registrations', ascending: true });
  if (error) throw toApiError(error, 'moje zapisy');

  const registrations: MyRegistrationRow[] = [];
  const order: RegistrationOrderRow[] = [];
  // Przetwarza surowe dane, oddzielając rekordy zapisów od kolejności.
  for (const r of (data ?? []) as any[]) {
    const m = one(r.matches) as any;
    if (m) {
      const { match_registrations, ...match } = m;
      order.push(...((match_registrations ?? []) as RegistrationOrderRow[]));
      registrations.push({ ...r, matches: match });
    } else {
      registrations.push({ ...r, matches: null });
    }
  }
  return { registrations, order };
}

// Definiuje złożony select dla widoku meczu z uczestnikami i ogłoszeniami.
const MATCH_VIEW_SELECT = `${MATCH_COLUMNS},
  match_registrations(id, match_id, player_id, is_paid, created_at,
    players:player_id(full_name, is_core_roster, core_order, roles:role_id(name))),
  announcements(id, title, content, category_id, is_pinned, author_id, created_at, match_id,
    players:author_id(full_name))`;

// Konwertuje surowy wiersz bazy danych na strukturę MatchViewData.
function toMatchView(row: any, isNearest: boolean): MatchViewData {
  const { match_registrations, announcements, ...match } = row;
  const participants = ((match_registrations ?? []) as any[]).map((r) => {
    const p = one(r.players) as any;
    return { ...r, players: p ? { ...p, roles: one(p.roles) } : null };
  }) as MatchParticipant[];
  const anns = ((announcements ?? []) as any[]).map((a) => ({ ...a, players: one(a.players) })) as MatchAnnouncement[];
  return { match: match as Match, participants, announcements: anns, isNearest };
}

// Dodaje wielopoziomowe sortowanie do zapytania Supabase.
function withViewOrder<Q extends { order: (...a: any[]) => Q }>(q: Q): Q {
  return q
    .order('created_at', { referencedTable: 'match_registrations', ascending: true })
    .order('is_pinned', { referencedTable: 'announcements', ascending: false })
    .order('created_at', { referencedTable: 'announcements', ascending: false });
}

// Pobiera szczegóły meczu lub najbliższy nadchodzący, jeśli ID jest puste.
export async function fetchMatchView(matchId: string | null): Promise<MatchViewData | null> {
  if (!matchId) {
    const { data, error } = await withViewOrder(
      db
        .from('matches')
        .select(MATCH_VIEW_SELECT)
        .gte('date', today())
        .order('date', { ascending: true })
        .order('time_start', { ascending: true })
        .limit(1)
    ).maybeSingle();
    if (error) throw toApiError(error, 'najbliższy mecz');
    return data ? toMatchView(data, true) : null;
  }

  // Równolegle pobiera dane konkretnego meczu i info o najbliższym.
  const [res, nearest] = await Promise.all([
    withViewOrder(db.from('matches').select(MATCH_VIEW_SELECT).eq('id', matchId)).single(),
    db
      .from('matches')
      .select('id')
      .gte('date', today())
      .order('date', { ascending: true })
      .order('time_start', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);
  if (res.error || !res.data) throw toApiError(res.error, 'mecz po id');
  return toMatchView(res.data, nearest.data?.id === matchId);
}

// Dane Startu pobrane z wyprzedzeniem przy przywracaniu sesji: jednorazowe i ważne krótko.
const PREFETCH_MAX_AGE_MS = 30_000;
let nearestPrefetch: { promise: Promise<MatchViewData | null>; at: number } | null = null;

// Zaczyna pobierać najbliższy mecz, zanim zamontuje się ekran Start.
export function prefetchNearestMatchView(): void {
  const promise = fetchMatchView(null);
  promise.catch(() => undefined);
  nearestPrefetch = { promise, at: Date.now() };
}

// Pierwsze wczytanie Startu bierze dane pobrane z wyprzedzeniem, kolejne pytają serwer.
// Nieudane pobranie trafia od razu do ekranu (komunikat i „Spróbuj ponownie”): klient bazy już je ponawiał,
// więc drugie zapytanie bez sieci tylko wydłużało spinner o kolejne ponowienia albo limit czasu.
export function takeNearestMatchView(): Promise<MatchViewData | null> {
  const prefetched = nearestPrefetch;
  nearestPrefetch = null;
  if (prefetched && Date.now() - prefetched.at <= PREFETCH_MAX_AGE_MS) return prefetched.promise;
  return fetchMatchView(null);
}

// Wylogowanie albo zablokowane konto: dane z wyprzedzeniem nie są już potrzebne.
export function dropNearestMatchViewPrefetch(): void {
  nearestPrefetch = null;
}

// Pobiera dane finansowe gracza oraz powiązane zapisy drużyny.
export async function fetchMyFinanceData(
  playerId: string
): Promise<{ myRegs: MyReg[]; matches: FinMatch[]; squadRegs: StatReg[] }> {
  const { data, error } = await db
    .from('match_registrations')
    .select(
      `id, match_id, is_paid, paid_from_credit, payment_reported_at, payment_method,
       matches(id, date, time_start, title, price_per_player, capacity, max_players, status_id, season_id, is_settled,
               match_registrations(id, match_id, player_id, created_at, is_paid, paid_from_credit))`
    )
    .eq('player_id', playerId)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) throw toApiError(error, 'finanse');

  const myRegs: MyReg[] = [];
  const matches = new Map<string, FinMatch>();
  const squadRegs: StatReg[] = [];
  // Przetwarza surowe dane, budując mapę unikalnych meczów i listy rejestracji.
  for (const r of (data ?? []) as any[]) {
    myRegs.push({
      id: String(r.id),
      matchId: r.match_id,
      isPaid: !!r.is_paid,
      paidFromCredit: !!r.paid_from_credit,
      reportedAt: r.payment_reported_at ?? null,
      method: r.payment_method ?? null,
    });
    const m = one(r.matches) as any;
    if (!m || matches.has(m.id)) continue;
    matches.set(m.id, {
      id: m.id,
      date: m.date,
      timeStart: m.time_start ?? null,
      title: m.title ?? null,
      price: Number(m.price_per_player) || 0,
      capacity: m.capacity,
      maxPlayers: m.max_players,
      statusId: m.status_id ?? null,
      seasonId: m.season_id ?? null,
      settled: !!m.is_settled,
    });
    for (const s of m.match_registrations ?? []) squadRegs.push(toStatReg(s));
  }
  return { myRegs, matches: [...matches.values()], squadRegs };
}

// Pobiera kompletne dane statystyczne sezonu: mecze, zapisy, głosy i graczy.
export async function fetchSeasonData(
  seasonId: string
): Promise<{ matches: StatMatch[]; regs: StatReg[]; votes: StatVote[]; players: StatPlayer[] }> {
  const { data, error } = await db
    .from('matches')
    .select(
      `id, date, time_start, time_end, price_per_player, capacity, max_players, status_id,
       match_registrations(id, match_id, player_id, created_at, is_paid, paid_from_credit, players:player_id(${STAT_PLAYER_COLUMNS})),
       match_mvp_votes(match_id, voted_for_id, voted:voted_for_id(${STAT_PLAYER_COLUMNS}))`
    )
    .eq('season_id', seasonId)
    .order('date', { ascending: true })
    .limit(400);
  if (error) throw toApiError(error, 'statystyki sezonu');

  const matches: StatMatch[] = [];
  const regs: StatReg[] = [];
  const votes: StatVote[] = [];
  const players = new Map<string, StatPlayer>();
  // Iteruje po meczach, agregując statystyki graczy i wyników głosowań.
  for (const m of (data ?? []) as any[]) {
    matches.push({
      id: m.id,
      date: m.date,
      timeStart: m.time_start ?? null,
      timeEnd: m.time_end ?? null,
      price: Number(m.price_per_player) || 0,
      capacity: m.capacity,
      maxPlayers: m.max_players,
      statusId: m.status_id ?? null,
    });
    for (const r of m.match_registrations ?? []) {
      regs.push(toStatReg(r));
      const p = one(r.players) as any;
      if (p && !players.has(p.id)) players.set(p.id, toStatPlayer(p));
    }
    for (const v of m.match_mvp_votes ?? []) {
      votes.push({ matchId: v.match_id, votedForId: v.voted_for_id });
      const p = one(v.voted) as any;
      if (p && !players.has(p.id)) players.set(p.id, toStatPlayer(p));
    }
  }
  return { matches, regs, votes, players: [...players.values()] };
}
