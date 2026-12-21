import AsyncStorage from '@react-native-async-storage/async-storage';

import { fetchSessionPlayer } from '@/api/api';

const CURRENT_PLAYER_KEY = 'current_player_id';

export type Player = {
  id: string;
  full_name: string;
  email?: string;
  phone?: string | null;
  role?: string;
  role_id?: number | null;
  roles?: { name: string } | null;
  // Zgoda z Profilu: czy mecze, na które się zapisuje, mają trafiać do kalendarza telefonu.
  calendar_sync_enabled?: boolean;
};

// Pamięć gracza — TYLKO w RAM-ie (zmienna modułu). Nic z niej nie trafia na dysk telefonu
// i znika po zamknięciu apki. Dzięki temu kolejne ekrany nie pytają bazy o tego samego gracza.
// Po 5 minutach dane są odświeżane (np. gdy admin zmieni rolę), a zmiana w Profilu
// i wylogowanie czyszczą pamięć od razu (clearCurrentPlayerCache).
const PLAYER_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedPlayer: { player: Player; at: number } | null = null;
let inFlight: { id: string; promise: Promise<Player | null> } | null = null;

/** Czyści pamięć gracza — po zmianie jego danych (Profil) i przy wylogowaniu. */
export function clearCurrentPlayerCache(): void {
  cachedPlayer = null;
  inFlight = null;
}

// 1. Pobierz aktualnie zalogowanego gracza (id z AsyncStorage, dane z pamięci albo z bazy)
export async function getCurrentPlayer(): Promise<Player | null> {
  try {
    const savedPlayerId = await AsyncStorage.getItem(CURRENT_PLAYER_KEY);

    if (!savedPlayerId) {
      clearCurrentPlayerCache();
      return null; // Nikt nie jest zalogowany
    }

    if (cachedPlayer && cachedPlayer.player.id === savedPlayerId && Date.now() - cachedPlayer.at < PLAYER_CACHE_TTL_MS) {
      return cachedPlayer.player;
    }

    // Kilka ekranów naraz (np. layout + zakładka przy starcie) dzieli jedno zapytanie.
    if (inFlight && inFlight.id === savedPlayerId) return await inFlight.promise;

    const request = { id: savedPlayerId, promise: fetchSessionPlayer(savedPlayerId) };
    inFlight = request;
    try {
      const player = await request.promise;
      // Zapisz tylko, jeśli w międzyczasie nikt nie wyczyścił pamięci (np. wylogowanie).
      if (player && inFlight === request) cachedPlayer = { player, at: Date.now() };
      return player;
    } finally {
      if (inFlight === request) inFlight = null;
    }
  } catch (err) {
    console.error('Błąd podczas pobierania aktywnego gracza:', err);
    return null;
  }
}

// Admin widzi statusy płatności innych zawodników (patrz sekcja 4.1 instrukcji redesignu).
export function isAdminPlayer(player: Player | null): boolean {
  return player?.roles?.name === 'admin';
}

// 2. Funkcja do "logowania" – zapisuje ID wybranego gracza do AsyncStorage
export async function loginPlayer(playerId: string): Promise<boolean> {
  clearCurrentPlayerCache();
  try {
    await AsyncStorage.setItem(CURRENT_PLAYER_KEY, playerId);
    return true;
  } catch (err) {
    console.error('Błąd zapisu sesji gracza:', err);
    return false;
  }
}

// 3. Wylogowanie – czyszczenie pamięci
export async function logoutPlayer(): Promise<void> {
  clearCurrentPlayerCache();
  try {
    await AsyncStorage.removeItem(CURRENT_PLAYER_KEY);
  } catch (err) {
    console.error('Błąd wylogowania:', err);
  }
}
