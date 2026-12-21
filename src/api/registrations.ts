import { db } from './client';
import { ApiError, toApiError } from './errors';

// Zapisuje gracza na mecz w bazie danych.
export async function signUpForMatch(matchId: string, playerId: string): Promise<void> {
  const { error } = await db.from('match_registrations').insert({ match_id: matchId, player_id: playerId });
  if (error) throw toApiError(error, 'zapis na mecz');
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
}
