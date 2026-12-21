import { db } from './client';
import { chunk, one, toApiError } from './errors';
import type { PlayerProfile, PlayerSettings, SessionPlayer } from './types';
import type { StatPlayer } from '@/lib/stats';

/** Gracz zapisany w sesji telefonu. null = nie istnieje (np. usunięty). Rzuca ApiError przy błędzie. */
export async function fetchSessionPlayer(playerId: string): Promise<SessionPlayer | null> {
  const { data, error } = await db
    .from('players')
    .select('id, full_name, email, phone, role_id, calendar_sync_enabled, roles:role_id ( name )')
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

/** Zapisuje przełączniki z Profilu (tylko podane pola). */
export async function updatePlayerSettings(playerId: string, settings: PlayerSettings): Promise<void> {
  const { error } = await db.from('players').update(settings).eq('id', playerId);
  if (error) throw toApiError(error, 'ustawienia gracza');
}

const STAT_PLAYER_COLUMNS = 'id, full_name, player_status_id, is_core_roster, core_order';

function toStatPlayer(p: any): StatPlayer {
  return {
    id: p.id,
    name: p.full_name?.trim() || 'Zawodnik',
    active: p.player_status_id === 1,
    position: p.is_core_roster ? (p.core_order ?? null) : null,
  };
}

/** Aktywni zawodnicy (player_status_id = 1) do statystyk. */
export async function fetchActivePlayers(): Promise<StatPlayer[]> {
  const { data, error } = await db.from('players').select(STAT_PLAYER_COLUMNS).eq('player_status_id', 1).limit(500);
  if (error) throw toApiError(error, 'aktywni zawodnicy');
  return (data ?? []).map(toStatPlayer);
}

/** Zawodnicy o podanych id (statystyki). Kawałki lecą równolegle. */
export async function fetchPlayersByIds(ids: string[]): Promise<StatPlayer[]> {
  if (ids.length === 0) return [];
  const results = await Promise.all(
    chunk(ids).map((part) => db.from('players').select(STAT_PLAYER_COLUMNS).in('id', part).limit(500))
  );
  const out: StatPlayer[] = [];
  for (const { data, error } of results) {
    if (error) throw toApiError(error, 'zawodnicy po id');
    out.push(...(data ?? []).map(toStatPlayer));
  }
  return out;
}
