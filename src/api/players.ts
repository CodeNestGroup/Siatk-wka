import { db } from './client';
import { toApiError } from './errors';
import { one, STAT_PLAYER_COLUMNS, toStatPlayer } from './shared';
import type { PlayerProfile, PlayerSettings, SessionPlayer } from './types';
import type { StatPlayer } from '@/lib/stats';

/** Gracz zapisany w sesji telefonu. null = nie istnieje (np. usunięty). Rzuca ApiError przy błędzie. */
export async function fetchSessionPlayer(playerId: string): Promise<SessionPlayer | null> {
  const { data, error } = await db
    .from('players')
    .select('id, full_name, role_id, player_status_id, calendar_sync_enabled, roles:role_id ( name )')
    .eq('id', playerId)
    .maybeSingle();
  if (error) throw toApiError(error, 'gracz w sesji');
  if (!data) return null;
  return { ...data, roles: one(data.roles as any) } as SessionPlayer;
}

/** Dane ekranu Profil. Rzuca ApiError (code 'not_found', gdy gracza nie ma). */
export async function fetchPlayerProfile(playerId: string): Promise<PlayerProfile> {
  const { data, error } = await db
    .from('players')
    .select(
      `
      id, full_name, email, phone, notif_match_reminders, calendar_sync_enabled,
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

/** Zapisuje przełączniki z Profilu. Do bazy trafiają WYŁĄCZNIE pola z białej listy. */
export async function updatePlayerSettings(playerId: string, settings: PlayerSettings): Promise<void> {
  const patch: PlayerSettings = {};
  if (typeof settings.notif_match_reminders === 'boolean') patch.notif_match_reminders = settings.notif_match_reminders;
  if (typeof settings.calendar_sync_enabled === 'boolean') patch.calendar_sync_enabled = settings.calendar_sync_enabled;
  if (Object.keys(patch).length === 0) return;
  const { error } = await db.from('players').update(patch).eq('id', playerId);
  if (error) throw toApiError(error, 'ustawienia gracza');
}

/** Aktywni zawodnicy (player_status_id = 1) do statystyk. */
export async function fetchActivePlayers(): Promise<StatPlayer[]> {
  const { data, error } = await db.from('players').select(STAT_PLAYER_COLUMNS).eq('player_status_id', 1).limit(500);
  if (error) throw toApiError(error, 'aktywni zawodnicy');
  return (data ?? []).map(toStatPlayer);
}
