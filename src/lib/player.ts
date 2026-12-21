// Sesja gracza — jedyne miejsce, które wie, kto jest zalogowany.
//
// - Id gracza w pamięci (zmienna modułu). Przy "Zapamiętaj mnie" także w expo-secure-store
//   (Android Keystore) — nie w AsyncStorage, więc nie da się go odczytać z kopii danych apki
//   ani przenieść na inny telefon. Bez "Zapamiętaj mnie" po zamknięciu apki sesji nie ma.
// - useSession() napędza strażnika tras w src/app/_layout.tsx (Stack.Protected).
// - Wylogowanie czyści wszystko, co należało do gracza: przypomnienia, wydarzenia kalendarza,
//   znaczniki "nowe".
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';

import { fetchSessionPlayer, type SessionPlayer } from '@/api/api';
import { removeAllMatchEvents } from '@/services/calendarService';
import { BADGE_STORAGE_KEYS } from '@/hooks/use-badges';
import { logError } from './log';

const SESSION_KEY = 'current_player_id';

// Klucze ze starszych wersji apki (sesja w AsyncStorage) — usuwane przy starcie.
const LEGACY_KEYS = ['current_player_id', 'remember_me_status', 'current_player_data', 'current_auth_user_id'];

/** role_id = 3 i player_status_id = 3 to konto czekające na akceptację admina. */
const PENDING_ID = 3;

export type Player = SessionPlayer;

// ── Stan sesji + subskrypcja dla Reacta ────────────────────────────────────────
type SessionState = { ready: boolean; playerId: string | null };
let state: SessionState = { ready: false, playerId: null };
const listeners = new Set<() => void>();

function setState(next: Partial<SessionState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** { ready, loggedIn } — ready = false do końca restoreSession() przy starcie. */
export function useSession(): { ready: boolean; loggedIn: boolean } {
  const snap = useSyncExternalStore(subscribe, () => state);
  return { ready: snap.ready, loggedIn: snap.playerId != null };
}

// ── Pamięć danych gracza (RAM, 5 min) ──────────────────────────────────────────
const PLAYER_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedPlayer: { player: Player; at: number } | null = null;
let inFlight: { id: string; promise: Promise<Player | null> } | null = null;

/** Czyści pamięć gracza — po zmianie jego danych (Profil). */
export function clearCurrentPlayerCache(): void {
  cachedPlayer = null;
  inFlight = null;
}

function isBlocked(player: Player | null): boolean {
  return !player || player.role_id === PENDING_ID || player.player_status_id === PENDING_ID;
}

/**
 * Aktualnie zalogowany gracz (z pamięci albo z bazy) albo null.
 * Konto usunięte albo cofnięte do "oczekujących" kończy sesję. Błąd sieci — null, sesja zostaje.
 */
export async function getCurrentPlayer(): Promise<Player | null> {
  const id = state.playerId;
  if (!id) {
    clearCurrentPlayerCache();
    return null;
  }
  if (cachedPlayer && cachedPlayer.player.id === id && Date.now() - cachedPlayer.at < PLAYER_CACHE_TTL_MS) {
    return cachedPlayer.player;
  }
  // Kilka ekranów naraz dzieli jedno zapytanie.
  if (inFlight && inFlight.id === id) return inFlight.promise;

  const load = async (): Promise<Player | null> => {
    const player = await fetchSessionPlayer(id);
    if (isBlocked(player)) {
      if (state.playerId === id) await logoutPlayer();
      return null;
    }
    // Zapisz tylko, jeśli w międzyczasie nikt nie wyczyścił pamięci ani nie wylogował.
    if (inFlight === request && state.playerId === id) cachedPlayer = { player: player!, at: Date.now() };
    return player;
  };
  const request: { id: string; promise: Promise<Player | null> } = { id, promise: Promise.resolve(null) };
  request.promise = load();
  inFlight = request;
  try {
    return await request.promise;
  } catch (err) {
    logError('Sesja: pobieranie gracza', err);
    return null;
  } finally {
    if (inFlight === request) inFlight = null;
  }
}

/** Id zalogowanego gracza bez zapytania do bazy. */
export function getSessionPlayerId(): string | null {
  return state.playerId;
}

/** Przy starcie apki: odczyt sesji, usunięcie starych kluczy, sprawdzenie konta w bazie. */
export async function restoreSession(): Promise<void> {
  let id: string | null = null;
  try {
    id = await SecureStore.getItemAsync(SESSION_KEY);
    // Migracja ze starszej wersji: sesja z AsyncStorage przechodzi tylko przy "Zapamiętaj mnie".
    if (!id) {
      const [legacyId, legacyRemember] = await Promise.all([
        AsyncStorage.getItem('current_player_id'),
        AsyncStorage.getItem('remember_me_status'),
      ]);
      if (legacyId && legacyRemember === 'true') {
        id = legacyId;
        await SecureStore.setItemAsync(SESSION_KEY, id);
      }
    }
    await AsyncStorage.multiRemove(LEGACY_KEYS);
  } catch (err) {
    logError('Sesja: odczyt', err);
  }

  if (id) {
    try {
      // Konto usunięte / oczekujące → bez sesji. Brak sieci → wpuszczamy (dane i tak się nie wczytają).
      if (isBlocked(await fetchSessionPlayer(id))) {
        await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => undefined);
        id = null;
      }
    } catch {
      // brak połączenia — zostawiamy sesję
    }
  }
  setState({ ready: true, playerId: id });
}

/** Logowanie: sesja w pamięci; przy "Zapamiętaj mnie" także w SecureStore. */
export async function loginPlayer(playerId: string, remember: boolean): Promise<void> {
  clearCurrentPlayerCache();
  try {
    if (remember) await SecureStore.setItemAsync(SESSION_KEY, playerId);
    else await SecureStore.deleteItemAsync(SESSION_KEY);
  } catch (err) {
    logError('Sesja: zapis', err);
  }
  setState({ playerId });
}

/** Wylogowanie: sesja, przypomnienia, wydarzenia kalendarza i znaczniki "nowe". */
export async function logoutPlayer(): Promise<void> {
  clearCurrentPlayerCache();
  setState({ playerId: null });
  await Promise.all([
    SecureStore.deleteItemAsync(SESSION_KEY).catch((e) => logError('Wylogowanie: sesja', e)),
    Notifications.cancelAllScheduledNotificationsAsync().catch((e) => logError('Wylogowanie: przypomnienia', e)),
    removeAllMatchEvents().catch((e) => logError('Wylogowanie: kalendarz', e)),
    AsyncStorage.multiRemove([...BADGE_STORAGE_KEYS, ...LEGACY_KEYS]).catch((e) => logError('Wylogowanie: dane', e)),
  ]);
}
