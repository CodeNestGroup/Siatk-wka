// Moduł API do obsługi głosowania na MVP w meczach.
import { db } from './client';
import { toApiError } from './errors';
import type { MvpVote } from '@/lib/mvp';
import { invalidate } from '@/lib/freshness';

// Pobiera listę głosów oddanych dla danego meczu z bazy danych.
export async function fetchMatchVotes(matchId: string): Promise<MvpVote[]> {
  const { data, error } = await db
    .from('match_mvp_votes')
    .select('voter_id, voted_for_id')
    .eq('match_id', matchId)
    .limit(200);
  if (error) throw toApiError(error, 'MVP: odczyt głosów', 'Nie udało się wczytać głosowania.');
  return (data ?? []).map((row) => ({
    voterId: String(row.voter_id),
    votedForId: String(row.voted_for_id),
  }));
}

// Zapisuje lub aktualizuje głos użytkownika za pomocą upsert.
export async function castMvpVote(matchId: string, voterId: string, votedForId: string): Promise<void> {
  const { error } = await db
    .from('match_mvp_votes')
    .upsert({ match_id: matchId, voter_id: voterId, voted_for_id: votedForId }, { onConflict: 'match_id,voter_id' });
  if (error) throw toApiError(error, 'MVP: zapis głosu', 'Nie udało się zapisać głosu. Spróbuj ponownie.');
  invalidate('stats');
}
