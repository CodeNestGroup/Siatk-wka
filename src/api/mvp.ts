import { db } from './client';
import { ApiError, chunk, toApiError } from './errors';
import type { MvpVote } from '@/lib/mvp';
import type { StatVote } from '@/lib/stats';

/** Głosy MVP jednego meczu. Rzuca ApiError z komunikatem gotowym do pokazania. */
export async function fetchMatchVotes(matchId: string): Promise<MvpVote[]> {
  const { data, error } = await db
    .from('match_mvp_votes')
    .select('voter_id, voted_for_id')
    .eq('match_id', matchId)
    .limit(200);
  if (error) throw new ApiError('Nie udało się wczytać głosowania.', toApiError(error, 'MVP: odczyt głosów').code, error);
  return (data ?? []).map((row) => ({
    voterId: String(row.voter_id),
    votedForId: String(row.voted_for_id),
  }));
}

/** Oddaje lub zmienia głos gracza w meczu (jeden głos na gracza). */
export async function castMvpVote(matchId: string, voterId: string, votedForId: string): Promise<void> {
  const { error } = await db
    .from('match_mvp_votes')
    .upsert({ match_id: matchId, voter_id: voterId, voted_for_id: votedForId }, { onConflict: 'match_id,voter_id' });
  if (error) {
    throw new ApiError('Nie udało się zapisać głosu. Spróbuj ponownie.', toApiError(error, 'MVP: zapis głosu').code, error);
  }
}

/** Głosy MVP z wielu meczów (statystyki). Kawałki równolegle. */
export async function fetchVotesForMatches(matchIds: string[]): Promise<StatVote[]> {
  if (matchIds.length === 0) return [];
  const results = await Promise.all(
    chunk(matchIds).map((part) =>
      db.from('match_mvp_votes').select('match_id, voted_for_id').in('match_id', part).limit(10000)
    )
  );
  const out: StatVote[] = [];
  for (const { data, error } of results) {
    if (error) throw toApiError(error, 'głosy MVP');
    for (const v of data ?? []) out.push({ matchId: v.match_id, votedForId: v.voted_for_id });
  }
  return out;
}
