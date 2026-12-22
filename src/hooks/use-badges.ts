// Zarządza licznikami odznak dla ogłoszeń i meczów w pamięci lokalnej.
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';

import { fetchCreatedStamps } from '@/api/api';
import { logError } from '@/lib/log';

// Klucze do przechowywania stanu przeglądania i otwierania elementów.
const SEEN_ANN_KEY = 'seen_announcements_at';
const SEEN_MATCH_KEY = 'seen_matches_at';
const OPENED_ANN_KEY = 'opened_announcements';
const OPENED_MATCH_KEY = 'opened_matches';
const BADGES_CHANGED_EVENT = 'badgesChanged';
// Lista wszystkich kluczy magazynu używanych przez ten moduł.
export const BADGE_STORAGE_KEYS = [SEEN_ANN_KEY, SEEN_MATCH_KEY, OPENED_ANN_KEY, OPENED_MATCH_KEY];

// Odczytuje tablicę JSON z AsyncStorage jako obiekt Set.
async function readSet(key: string): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

// Dopisania idą po kolei: dwa równoległe (np. Terminarz i otwierany mecz) nie gubią sobie nawzajem zapisu.
let setQueue: Promise<unknown> = Promise.resolve();

// Dodaje identyfikator do zbioru w pamięci lokalnej, jeśli jeszcze nie istnieje. Zwraca, czy zbiór się zmienił.
function addToSet(key: string, id: string): Promise<boolean> {
  const run = setQueue.then(async () => {
    const set = await readSet(key);
    if (set.has(id)) return false;
    set.add(id);
    try {
      await AsyncStorage.setItem(key, JSON.stringify(Array.from(set)));
    } catch (e) {
      logError('Odznaki: zapis znacznika otwarcia', e);
    }
    return true;
  });
  setQueue = run.catch(() => undefined);
  return run;
}

// Sprawdza, czy element jest nowy względem ostatniego czasu przeglądania i otwarcia.
function isNewItem(createdAt: string, seenAt: string | null, id: string, opened: Set<string>): boolean {
  if (opened.has(id)) return false;
  if (!seenAt) return true;
  return new Date(createdAt).getTime() > new Date(seenAt).getTime();
}

// Typ określający kategorię elementów: ogłoszenia lub mecze.
type Kind = 'announcements' | 'matches';

// Mapowanie kategorii na odpowiednie klucze magazynu danych.
const KEYS: Record<Kind, { seen: string; opened: string }> = {
  announcements: { seen: SEEN_ANN_KEY, opened: OPENED_ANN_KEY },
  matches: { seen: SEEN_MATCH_KEY, opened: OPENED_MATCH_KEY },
};

// Hook zwracający aktualne liczniki nowych odznak i funkcję odświeżania.
export function useBadgeCounts() {
  const [announcementsCount, setAnnouncementsCount] = useState(0);
  const [matchesCount, setMatchesCount] = useState(0);
  // Jedno liczenie naraz. Zmiana w trakcie liczenia zleca jedno kolejne po nim: starszy wynik
  // (sprzed wejścia na kartę) nie przychodzi po nowszym i kropka nie wraca, a zapytania się nie dublują.
  const running = useRef(false);
  const again = useRef(false);

  // Oblicza liczbę nowych elementów na podstawie stanu lokalnego i danych z API.
  const refresh = useCallback(async () => {
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    try {
      do {
        again.current = false;
        try {
          const [seenAnnAt, seenMatchAt, openedAnn, openedMatch] = await Promise.all([
            AsyncStorage.getItem(SEEN_ANN_KEY),
            AsyncStorage.getItem(SEEN_MATCH_KEY),
            readSet(OPENED_ANN_KEY),
            readSet(OPENED_MATCH_KEY),
          ]);
          const [annData, matchData] = await Promise.all([
            fetchCreatedStamps('announcements', seenAnnAt),
            fetchCreatedStamps('matches', seenMatchAt),
          ]);
          setAnnouncementsCount(annData.filter((a) => isNewItem(a.created_at, seenAnnAt, a.id, openedAnn)).length);
          setMatchesCount(matchData.filter((m) => isNewItem(m.created_at, seenMatchAt, m.id, openedMatch)).length);
        } catch (e) {
          logError('Odznaki: odświeżenie', e);
        }
      } while (again.current);
    } finally {
      running.current = false;
    }
  }, []);

  // Pierwsze liczenie 1,5 s po starcie (nie konkuruje z ekranem Start); zmiany odznak odświeżają od razu.
  useEffect(() => {
    const timer = setTimeout(() => {
      void refresh();
    }, 1500);
    const sub = DeviceEventEmitter.addListener(BADGES_CHANGED_EVENT, refresh);
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [refresh]);

  return { announcementsCount, matchesCount, refresh };
}

// Hook zarządzający stanem przeglądania dla konkretnej kategorii elementów.
export function useItemBadges(kind: Kind) {
  const { seen: seenKey, opened: openedKey } = KEYS[kind];
  const [baselineSeenAt, setBaselineSeenAt] = useState<string | null>(null);
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const initedRef = useRef(false);

  // Przechodzi do widoku elementu, zapisując aktualny czas jako punkt odniesienia.
  const enter = useCallback(async () => {
    const [previousSeenAt, openedSet] = await Promise.all([AsyncStorage.getItem(seenKey), readSet(openedKey)]);
    setBaselineSeenAt(previousSeenAt);
    setOpened(openedSet);
    initedRef.current = true;
    try {
      await AsyncStorage.setItem(seenKey, new Date().toISOString());
    } catch (e) {
      logError('Odznaki: zapis znacznika przeczytania', e);
    }
    DeviceEventEmitter.emit(BADGES_CHANGED_EVENT);
  }, [seenKey, openedKey]);

  // Sprawdza, czy konkretny identyfikator jest nowy względem stanu inicjalnego.
  const isNew = useCallback(
    (id: string, createdAt: string) => {
      if (!initedRef.current) return false;
      return isNewItem(createdAt, baselineSeenAt, id, opened);
    },
    [baselineSeenAt, opened]
  );

  // Oznacza element jako otwarty i aktualizuje liczniki odznak w aplikacji.
  const markOpened = useCallback(
    async (id: string) => {
      setOpened((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      // Mecz już oznaczony (np. przez Terminarz przed otwarciem) nie wysyła drugiego liczenia odznak.
      if (await addToSet(openedKey, id)) DeviceEventEmitter.emit(BADGES_CHANGED_EVENT);
    },
    [openedKey]
  );

  return { enter, isNew, markOpened };
}
