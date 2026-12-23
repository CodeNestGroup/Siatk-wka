import { db } from './client';
import { ApiError, toApiError } from './errors';
import { one, STAT_PLAYER_COLUMNS, toStatPlayer } from './shared';
import type { PlayerProfile, PlayerSettings, SessionPlayer } from './types';
import type { StatPlayer } from '@/lib/stats';
import { invalidate } from '@/lib/freshness';

// Pobiera podstawowe dane gracza dla sesji meczu.
export async function fetchSessionPlayer(playerId: string): Promise<SessionPlayer | null> {
  const { data, error } = await db
    .from('players')
    .select('id, full_name, role_id, player_status_id, notif_match_reminders, roles:role_id ( name )')
    .eq('id', playerId)
    .maybeSingle();
  if (error) throw toApiError(error, 'gracz w sesji');
  if (!data) return null;
  return { ...data, roles: one(data.roles as any) } as SessionPlayer;
}

// Pobiera pełny profil zawodnika z rolami i statusem.
export async function fetchPlayerProfile(playerId: string): Promise<PlayerProfile> {
  const { data, error } = await db
    .from('players')
    .select(
      `
      id, full_name, email, phone, notif_match_reminders,
      roles:role_id ( name ),
      player_status:player_status_id ( name )
    `
    )
    .eq('id', playerId)
    .single();
  if (error || !data) throw toApiError(error, 'profil');
  return {
    ...data,
    roles: one(data.roles as any),
    player_status: one(data.player_status as any),
  } as PlayerProfile;
}

// Aktualizuje ustawienia powiadomień gracza.
export async function updatePlayerSettings(playerId: string, settings: PlayerSettings): Promise<void> {
  const patch: PlayerSettings = {};
  if (typeof settings.notif_match_reminders === 'boolean') patch.notif_match_reminders = settings.notif_match_reminders;
  if (Object.keys(patch).length === 0) return;
  const { data, error } = await db.from('players').update(patch).eq('id', playerId).select('id');
  if (error) throw toApiError(error, 'ustawienia gracza');
  if (!data?.length) throw new ApiError('not_found');
  invalidate('profile');
}

// Pobiera listę aktywnych zawodników do statystyk.
export async function fetchActivePlayers(): Promise<StatPlayer[]> {
  const { data, error } = await db.from('players').select(STAT_PLAYER_COLUMNS).eq('player_status_id', 1).limit(500);
  if (error) throw toApiError(error, 'aktywni zawodnicy');
  return (data ?? []).map(toStatPlayer);
}
