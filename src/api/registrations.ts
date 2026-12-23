import { db } from './client';
import { ApiError, toApiError } from './errors';
import { invalidate } from '@/lib/freshness';

// Dane ekranów, które zmienia zapis albo wypis: skład, listy zapisów i należności.
const REGISTRATION_DATA = ['start', 'match:', 'schedule', 'my-registrations', 'finance'];

// Zapisuje gracza na mecz w bazie danych. Zwraca nowy zapis (id do wypisu, created_at do kolejności składu),
// żeby ekran mógł go pokazać, gdy odświeżenie po zapisie się nie uda.
export async function signUpForMatch(
  matchId: string,
  playerId: string
): Promise<{ id: string; created_at: string } | null> {
  const { data, error } = await db
    .from('match_registrations')
    .insert({ match_id: matchId, player_id: playerId })
    .select('id, created_at');
  if (error) throw toApiError(error, 'zapis na mecz');
  invalidate(...REGISTRATION_DATA);
  return data?.[0] ?? null;
}

// Anuluje zapisy gracza na podstawie ID.
export async function cancelRegistrations(registrationIds: string[], playerId: string): Promise<void> {
  if (registrationIds.length === 0) return;
  const { data, error } = await db
    .from('match_registrations')
    .delete()
    .in('id', registrationIds)
    .eq('player_id', playerId)
    .select('id');
  if (error) throw toApiError(error, 'wypis');
  if (!data?.length) throw new ApiError('not_found', 'Nie udało się wypisać — zapis nie istnieje albo brak uprawnień.');
  invalidate(...REGISTRATION_DATA);
}
