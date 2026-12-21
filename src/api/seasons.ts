import { db } from './client';
import { toApiError } from './errors';
import type { SeasonRow } from './types';

/** Sezony, od najnowszego (do 50). */
export async function fetchSeasonRows(): Promise<SeasonRow[]> {
  const { data, error } = await db
    .from('seasons')
    .select('id, name, started_at, closed_at')
    .order('started_at', { ascending: false })
    .limit(50);
  if (error) throw toApiError(error, 'sezony');
  return (data ?? []).map((s) => ({
    id: s.id,
    name: s.name ?? null,
    startedAt: s.started_at ?? null,
    closedAt: s.closed_at ?? null,
  }));
}
