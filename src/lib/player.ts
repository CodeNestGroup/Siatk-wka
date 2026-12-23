import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import {
  dropNearestMatchViewPrefetch,
  fetchSessionPlayer,
  prefetchNearestMatchView,
  type SessionPlayer,
} from '@/api/api';
import { removeAllMatchEvents } from '@/services/calendarService';
import { cancelMatchNotifications, setReminderSession } from '@/services/notificationService';
import { BADGE_STORAGE_KEYS } from '@/hooks/use-badges';
import { logError } from './log';
import { setFreshnessSession } from './freshness';

// Klucz do przechowywania ID aktualnego gracza w pamięci bezpiecznej.
const SESSION_KEY = 'current_player_id';

// Klucze sesji ze starszych wersji (AsyncStorage) do usunięcia.
const LEGACY_KEYS = ['current_player_id', 'remember_me_status', 'current_player_data', 'current_auth_user_id'];

// Identyfikator roli/statusu oznaczający gracza oczekującego na weryfikację lub blokadę.
const PENDING_ID = 3;

// Najdłuższe czekanie na sprawdzenie konta przy starcie; potem aplikacja wpuszcza z zapisaną sesją.
const SESSION_CHECK_TIMEOUT_MS = 4000;

// Alias typu reprezentujący dane aktualnie zalogowanego użytkownika.
export type Player = SessionPlayer;

type SessionState = { ready: boolean; playerId: string | null };
let state: SessionState = { ready: false, playerId: null };
const listeners = new Set<() => void>();

// Funkcja aktualizująca stan sesji i powiadamiająca wszystkich obserwatorów o zmianach.
function setState(next: Partial<SessionState>) {
  state = { ...state, ...next };
  setReminderSession(state.playerId);
  setFreshnessSession(state.playerId);
  listeners.forEach((l) => l());
}

// Rejestracja funkcji callback do nasłuchiwania zmian w stanie sesji (pattern observer).
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Hook zwracający gotowość sesji i stan zalogowania.
export function useSession(): { ready: boolean; loggedIn: boolean } {
  const snap = useSyncExternalStore(subscribe, () => state);
  return { ready: snap.ready, loggedIn: snap.playerId != null };
}

const PLAYER_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedPlayer: { player: Player; at: number } | null = null;
let inFlight: { id: string; promise: Promise<Player | null> } | null = null;

// Czyści pamięć podręczną gracza oraz anuluje ewentualne trwające żądania sieciowe.
export function clearCurrentPlayerCache(): void {
  cachedPlayer = null;
  inFlight = null;
}

// Sprawdza, czy gracz nie został zablokowany lub oczekuje na akceptację administratora.
function isBlocked(player: Player | null): boolean {
  return !player || player.role_id === PENDING_ID || player.player_status_id === PENDING_ID;
}

// Pobiera dane gracza z cache'u lub serwera, chroniąc przed podwójnym ładowaniem.
export async function getCurrentPlayer(): Promise<Player | null> {
  const id = state.playerId;
  if (!id) {
    clearCurrentPlayerCache();
    return null;
  }
  if (cachedPlayer && cachedPlayer.player.id === id && performance.now() - cachedPlayer.at < PLAYER_CACHE_TTL_MS) {
    return cachedPlayer.player;
  }
  if (inFlight && inFlight.id === id) return inFlight.promise;

  // Asynchroniczna logika pobierania danych gracza z backendu i walidacji jego statusu.
  const load = async (): Promise<Player | null> => {
    const player = await fetchSessionPlayer(id);
    if (isBlocked(player)) {
      if (state.playerId === id) await logoutPlayer();
      return null;
    }
    if (inFlight === request && state.playerId === id) cachedPlayer = { player: player!, at: performance.now() };
    return player;
  };
  // Błąd daje null także ekranom, które w tym czasie czekają na to samo pobranie
  // (dotąd dostawały wyjątek, a np. Start albo Terminarz kręciły się bez końca).
  const request: { id: string; promise: Promise<Player | null> } = { id, promise: Promise.resolve(null) };
  request.promise = load()
    .catch((err): null => {
      logError('Sesja: pobieranie gracza', err);
      return null;
    })
    .finally(() => {
      if (inFlight === request) inFlight = null;
    });
  inFlight = request;
  return request.promise;
}

// Zwraca identyfikator aktualnie zapisanej sesji użytkownika bez ładowania pełnych danych.
export function getSessionPlayerId(): string | null {
  return state.playerId;
}

// Przywraca sesję użytkownika z bezpiecznego magazynu lub migruje dane ze starego storage'u.
export async function restoreSession(): Promise<void> {
  let id: string | null = null;
  try {
    id = await SecureStore.getItemAsync(SESSION_KEY);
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
    // Kasowanie starych kluczy nie musi wstrzymywać startu.
    AsyncStorage.multiRemove(LEGACY_KEYS).catch((err) => logError('Sesja: stare klucze', err));
  } catch (err) {
    logError('Sesja: odczyt', err);
  }

  // Walidacja gracza z zapisanej sesji; usuwa zapis, jeśli konto jest zablokowane albo usunięte.
  if (id) {
    // Dane Startu nie zależą od gracza, więc pobierają się równolegle ze sprawdzeniem konta.
    prefetchNearestMatchView();
    const sessionId = id;
    // undefined = błąd sieci: zostawiamy sesję, jak dotąd.
    const check = fetchSessionPlayer(sessionId).catch((): undefined => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), SESSION_CHECK_TIMEOUT_MS);
    });
    const result = await Promise.race([check, timedOut]);
    clearTimeout(timer);

    if (result === 'timeout') {
      // Wolna sieć: wpuszczamy z zapisaną sesją, a sprawdzenie kończy się w tle.
      // Pierwsze ekrany czekają w getCurrentPlayer na to samo sprawdzenie, zamiast pytać serwer drugi raz.
      const request: { id: string; promise: Promise<Player | null> } = { id: sessionId, promise: Promise.resolve(null) };
      request.promise = check
        .then(async (player): Promise<Player | null> => {
          if (player === undefined || state.playerId !== sessionId) return null;
          if (isBlocked(player)) {
            await logoutPlayer();
            return null;
          }
          if (inFlight === request) cachedPlayer = { player: player!, at: performance.now() };
          return player;
        })
        .catch((err): null => {
          logError('Sesja: sprawdzenie w tle', err);
          return null;
        })
        .finally(() => {
          if (inFlight === request) inFlight = null;
        });
      inFlight = request;
    } else if (result !== undefined) {
      if (isBlocked(result)) {
        await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => undefined);
        dropNearestMatchViewPrefetch();
        id = null;
      } else {
        // Ten sam gracz nie będzie pobierany drugi raz przez pierwszy ekran.
        cachedPlayer = { player: result!, at: performance.now() };
      }
    }
  }
  setState({ ready: true, playerId: id });
}

// Loguje użytkownika do systemu, zapisując jego ID w bezpiecznym magazynie zgodnie z opcją zapamiętania.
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

// Wylogowuje użytkownika, czyszcząc sesję, powiadomienia, kalendarz i wszystkie lokalne dane.
export async function logoutPlayer(): Promise<void> {
  clearCurrentPlayerCache();
  dropNearestMatchViewPrefetch();
  setState({ playerId: null });
  await Promise.all([
    SecureStore.deleteItemAsync(SESSION_KEY).catch((e) => logError('Wylogowanie: sesja', e)),
    cancelMatchNotifications(),
    removeAllMatchEvents().catch((e) => logError('Wylogowanie: kalendarz', e)),
    AsyncStorage.multiRemove([...BADGE_STORAGE_KEYS, ...LEGACY_KEYS]).catch((e) => logError('Wylogowanie: dane', e)),
  ]);
}
