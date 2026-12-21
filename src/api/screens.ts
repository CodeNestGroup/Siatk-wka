import { db } from './client';
import { one, toApiError } from './errors';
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

// Funkcje "cały ekran w jednym zapytaniu". Baza zwraca powiązane tabele zagnieżdżone
// (embedding PostgREST), więc ekran czeka na jedną odpowiedź zamiast na kilka po kolei.
// Przy zmianie hostingu wystarczy zachować zwracany kształt — można to wtedy zrobić
// jednym JOIN-em, widokiem w bazie albo kilkoma zapytaniami.

const MATCH_COLUMNS =
  'id, title, date, time_start, time_end, location, max_players, capacity, price_per_player, status_id, created_at';
const ORDER_COLUMNS = 'match_id, player_id, is_paid, created_at';
const utcToday = () => new Date().toISOString().split('T')[0];

/** Oddziela zagnieżdżone zapisy od meczu: { match bez zapisów, zapisy rosnąco po created_at }. */
function splitRegs(row: any): { match: Match; regs: RegistrationOrderRow[] } {
  const { match_registrations, ...match } = row;
  return { match: match as Match, regs: (match_registrations ?? []) as RegistrationOrderRow[] };
}

/** Terminarz: mecze od `fromDate` + 50 starszych, każdy z zapisami. Dwa równoległe zapytania. */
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
  for (const row of [...(recent.data ?? []), ...(older.data ?? [])]) {
    const { match, regs } = splitRegs(row);
    matches.push(match);
    registrations.push(...regs);
  }
  return { matches, registrations };
}

/** Moje zapisy: moje zapisy z meczami i kolejnością wszystkich zapisów — jedno zapytanie. */
export async function fetchMyRegistrationsWithOrder(playerId: string): Promise<MyRegistrationsData> {
  const { data, error } = await db
    .from('match_registrations')
    .select(
      `id, match_id, player_id, is_paid, created_at,
       matches(id, title, date, time_start, time_end, location, price_per_player, max_players, capacity, status_id,
               match_registrations(${ORDER_COLUMNS}))`
    )
    .eq('player_id', playerId)
    .order('created_at', { referencedTable: 'matches.match_registrations', ascending: true });
  if (error) throw toApiError(error, 'moje zapisy');

  const registrations: MyRegistrationRow[] = [];
  const order: RegistrationOrderRow[] = [];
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

const MATCH_VIEW_SELECT = `${MATCH_COLUMNS},
  match_registrations(id, match_id, player_id, is_paid, created_at,
    players:player_id(full_name, is_core_roster, core_order, roles:role_id(name))),
  announcements(id, title, content, category_id, is_pinned, author_id, created_at, match_id,
    players:author_id(full_name))`;

function toMatchView(row: any, isNearest: boolean): MatchViewData {
  const { match_registrations, announcements, ...match } = row;
  const participants = ((match_registrations ?? []) as any[]).map((r) => {
    const p = one(r.players) as any;
    return { ...r, players: p ? { ...p, roles: one(p.roles) } : null };
  }) as MatchParticipant[];
  const anns = ((announcements ?? []) as any[]).map((a) => ({ ...a, players: one(a.players) })) as MatchAnnouncement[];
  return { match: match as Match, participants, announcements: anns, isNearest };
}

// kolejność zagnieżdżonych list: skład po created_at, ogłoszenia przypięte → najnowsze
function withViewOrder<Q extends { order: (...a: any[]) => Q }>(q: Q): Q {
  return q
    .order('created_at', { referencedTable: 'match_registrations', ascending: true })
    .order('is_pinned', { referencedTable: 'announcements', ascending: false })
    .order('created_at', { referencedTable: 'announcements', ascending: false });
}

/**
 * Widok meczu. Z `matchId` — ten mecz (rzuca ApiError 'not_found', gdy go nie ma).
 * Bez `matchId` (ekran Start) — najbliższy mecz albo null, gdy nic nie zaplanowano.
 */
export async function fetchMatchView(matchId: string | null): Promise<MatchViewData | null> {
  if (!matchId) {
    const { data, error } = await withViewOrder(
      db
        .from('matches')
        .select(MATCH_VIEW_SELECT)
        .gte('date', utcToday())
        .order('date', { ascending: true })
        .order('time_start', { ascending: true })
        .limit(1)
    ).maybeSingle();
    if (error) throw toApiError(error, 'najbliższy mecz');
    return data ? toMatchView(data, true) : null;
  }

  // Mecz i "id najbliższego meczu" równolegle.
  const [res, nearest] = await Promise.all([
    withViewOrder(db.from('matches').select(MATCH_VIEW_SELECT).eq('id', matchId)).single(),
    db
      .from('matches')
      .select('id')
      .gte('date', utcToday())
      .order('date', { ascending: true })
      .order('time_start', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);
  if (res.error || !res.data) throw toApiError(res.error, 'mecz po id');
  return toMatchView(res.data, nearest.data?.id === matchId);
}

/**
 * Finanse w jednym zapytaniu: moje zapisy (z płatnościami), ich mecze i wszystkie zapisy
 * na te mecze (do ustalenia, czy byłem w składzie).
 */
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

function toStatReg(r: any): StatReg {
  return {
    id: String(r.id),
    matchId: r.match_id,
    playerId: r.player_id,
    createdAt: r.created_at ?? null,
    isPaid: !!r.is_paid,
    paidFromCredit: !!r.paid_from_credit,
  };
}

function toStatPlayer(p: any): StatPlayer {
  return {
    id: p.id,
    name: p.full_name?.trim() || 'Zawodnik',
    active: p.player_status_id === 1,
    position: p.is_core_roster ? (p.core_order ?? null) : null,
  };
}

const STAT_PLAYER = 'id, full_name, player_status_id, is_core_roster, core_order';

/**
 * Statystyki sezonu w jednym zapytaniu: mecze sezonu, ich zapisy i głosy MVP
 * oraz gracze występujący w zapisach/głosach (bez osobnego dociągania brakujących).
 */
export async function fetchSeasonData(
  seasonId: string
): Promise<{ matches: StatMatch[]; regs: StatReg[]; votes: StatVote[]; players: StatPlayer[] }> {
  const { data, error } = await db
    .from('matches')
    .select(
      `id, date, time_end, price_per_player, capacity, max_players, status_id,
       match_registrations(id, match_id, player_id, created_at, is_paid, paid_from_credit, players:player_id(${STAT_PLAYER})),
       match_mvp_votes(match_id, voted_for_id, voted:voted_for_id(${STAT_PLAYER}))`
    )
    .eq('season_id', seasonId)
    .order('date', { ascending: true })
    .limit(400);
  if (error) throw toApiError(error, 'statystyki sezonu');

  const matches: StatMatch[] = [];
  const regs: StatReg[] = [];
  const votes: StatVote[] = [];
  const players = new Map<string, StatPlayer>();
  for (const m of (data ?? []) as any[]) {
    matches.push({
      id: m.id,
      date: m.date,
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
