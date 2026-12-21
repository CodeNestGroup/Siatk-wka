import { db } from './client';
import { toApiError } from './errors';

// Zapisy na mecze. W bazie nie ma flagi "rezerwa": pierwsze `capacity` zapisów
// (posortowanych po created_at) to skład główny, reszta to lista rezerwowa.
// Odczyty zapisów są w screens.ts (cały ekran jednym zapytaniem).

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
