import { supabase } from '@/lib/supabase';
import type { MvpVote } from '@/lib/mvp';

export async function fetchMatchVotes(matchId: string): Promise<MvpVote[]> {
  try {
    const { data, error } = await supabase
      .from('match_mvp_votes')
      .select('voter_id, voted_for_id')
      .eq('match_id', matchId)
      .limit(200);

    if (error) {
      console.warn('MVP: odczyt głosów', error.message);
      throw new Error('Nie udało się wczytać głosowania.');
    }

    return (data || []).map((row: any) => ({
      voterId: String(row.voter_id),
      votedForId: String(row.voted_for_id),
    }));
  } catch (error: any) {
    if (error instanceof Error && error.message === 'Nie udało się wczytać głosowania.') {
      throw error;
    }
    console.warn('MVP: odczyt głosów', error.message);
    throw new Error('Nie udało się wczytać głosowania.');
  }
}

export async function castMvpVote(matchId: string, voterId: string, votedForId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('match_mvp_votes')
      .upsert(
        {
          match_id: matchId,
          voter_id: voterId,
          voted_for_id: votedForId,
        },
        {
          onConflict: 'match_id,voter_id',
        },
      );

    if (error) {
      console.warn('MVP: zapis głosu', error.message);
      throw new Error('Nie udało się zapisać głosu. Spróbuj ponownie.');
    }
  } catch (error: any) {
    if (error instanceof Error && error.message === 'Nie udało się zapisać głosu. Spróbuj ponownie.') {
      throw error;
    }
    console.warn('MVP: zapis głosu', error.message);
    throw new Error('Nie udało się zapisać głosu. Spróbuj ponownie.');
  }
}
