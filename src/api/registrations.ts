import { db } from './client';
import { chunk, one, toApiError } from './errors';
import type { MatchParticipant, MyRegistrationRow, RegistrationOrderRow } from './types';
import type { StatReg } from '@/lib/stats';
import type { MyReg } from '@/lib/finance';

// Zapisy na mecze. W bazie nie ma flagi "rezerwa": pierwsze `capacity` zapisów
// (posortowanych po created_at) to skład główny, reszta to lista rezerwowa.

/**
 * Zapisy wszystkich graczy na podane mecze, rosnąco po created_at — do liczenia składu/rezerwy.
 * Kawałki po 40 meczów lecą równolegle.
 */
export async function fetchRegistrationOrder(matchIds: string[]): Promise<RegistrationOrderRow[]> {
  if (matchIds.length === 0) return [];
  const results = await Promise.all(
    chunk(matchIds).map((part) =>
      db
        .from('match_registrations')
        .select('match_id, player_id, is_paid, created_at')
        .in('match_id', part)
        .order('created_at', { ascending: true })
    )
  );
  const out: RegistrationOrderRow[] = [];
  for (const { data, error } of results) {
    if (error) throw toApiError(error, 'kolejność zapisów');
    out.push(...((data ?? []) as RegistrationOrderRow[]));
  }
  return out;
}

/** Zapisy gracza razem z danymi meczów (Moje zapisy). */
export async function fetchMyRegistrations(playerId: string): Promise<MyRegistrationRow[]> {
  const { data, error } = await db
    .from('match_registrations')
    .select(
      'id, match_id, player_id, is_paid, created_at, matches(id, title, date, time_start, time_end, location, price_per_player, max_players, capacity, status_id)'
    )
    .eq('player_id', playerId);
  if (error) throw toApiError(error, 'moje zapisy');
  return (data ?? []).map((r: any) => ({ ...r, matches: one(r.matches) })) as MyRegistrationRow[];
}

/** Uczestnicy meczu z danymi graczy, rosnąco po created_at (widok meczu). */
export async function fetchMatchParticipants(matchId: string): Promise<MatchParticipant[]> {
  const { data, error } = await db
    .from('match_registrations')
    .select(
      'id, match_id, player_id, is_paid, created_at, players:player_id ( full_name, is_core_roster, core_order, roles:role_id ( name ) )'
    )
    .eq('match_id', matchId)
    .order('created_at', { ascending: true });
  if (error) throw toApiError(error, 'uczestnicy meczu');
  return (data ?? []).map((r: any) => {
    const p = one(r.players) as any;
    return { ...r, players: p ? { ...p, roles: one(p.roles) } : null };
  }) as MatchParticipant[];
}

/** Zapisuje gracza na mecz. */
export async function signUpForMatch(matchId: string, playerId: string): Promise<void> {
  const { error } = await db.from('match_registrations').insert({ match_id: matchId, player_id: playerId });
  if (error) throw toApiError(error, 'zapis na mecz');
}

/** Wypisuje gracza z meczu. */
export async function cancelMatchSignUp(matchId: string, playerId: string): Promise<void> {
  const { error } = await db.from('match_registrations').delete().eq('match_id', matchId).eq('player_id', playerId);
  if (error) throw toApiError(error, 'wypis z meczu');
}

/** Usuwa wskazane zapisy — tylko te należące do gracza (pojedynczy i zbiorczy wypis). */
export async function cancelRegistrations(registrationIds: string[], playerId: string): Promise<void> {
  if (registrationIds.length === 0) return;
  const { error } = await db
    .from('match_registrations')
    .delete()
    .in('id', registrationIds)
    .eq('player_id', playerId);
  if (error) throw toApiError(error, 'wypis zbiorczy');
}

/** Zapisy wszystkich graczy na podane mecze (statystyki, skład w finansach). Kawałki równolegle. */
export async function fetchRegistrationsForMatches(matchIds: string[]): Promise<StatReg[]> {
  if (matchIds.length === 0) return [];
  const results = await Promise.all(
    chunk(matchIds).map((part) =>
      db
        .from('match_registrations')
        .select('id, match_id, player_id, created_at, is_paid, paid_from_credit')
        .in('match_id', part)
        .limit(5000)
    )
  );
  const out: StatReg[] = [];
  for (const { data, error } of results) {
    if (error) throw toApiError(error, 'zapisy na mecze');
    for (const r of data ?? []) {
      out.push({
        id: String(r.id),
        matchId: r.match_id,
        playerId: r.player_id,
        createdAt: r.created_at ?? null,
        isPaid: !!r.is_paid,
        paidFromCredit: !!r.paid_from_credit,
      });
    }
  }
  return out;
}

/**
 * Zapisy gracza z polami płatności (finanse), najnowsze pierwsze.
 * Jeśli baza nie ma jeszcze kolumn payment_reported_at / payment_method, wracają jako null.
 */
export async function fetchMyFinanceRegistrations(playerId: string): Promise<MyReg[]> {
  const run = (columns: string) =>
    db
      .from('match_registrations')
      .select(columns)
      .eq('player_id', playerId)
      .order('created_at', { ascending: false })
      .limit(1000);

  let hasReported = true;
  let res = await run('id, match_id, is_paid, paid_from_credit, payment_reported_at, payment_method');
  const msg = res.error?.message ?? '';
  if (msg.includes('payment_reported_at') || msg.includes('payment_method')) {
    hasReported = false;
    res = await run('id, match_id, is_paid, paid_from_credit');
  }
  if (res.error) throw toApiError(res.error, 'finanse: moje zapisy');

  return ((res.data ?? []) as any[]).map((r) => ({
    id: String(r.id),
    matchId: r.match_id,
    isPaid: !!r.is_paid,
    paidFromCredit: !!r.paid_from_credit,
    reportedAt: hasReported ? (r.payment_reported_at ?? null) : null,
    method: hasReported ? (r.payment_method ?? null) : null,
  }));
}
