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

// Usuwa podane id ze zbioru w pamięci lokalnej (w tej samej kolejce co dopisania, więc żadne dopisanie nie ginie).
function removeFromSet(key: string, ids: Set<string>): Promise<void> {
  const run = setQueue.then(async () => {
    const set = await readSet(key);
    const rest = Array.from(set).filter((id) => !ids.has(id));
    if (rest.length === set.size) return;
    try {
      await AsyncStorage.setItem(key, JSON.stringify(rest));
    } catch (e) {
      logError('Odznaki: przycięcie zbioru otwartych', e);
    }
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

// Zmiana odznak: wejście na kartę albo pierwsze otwarcie elementu (zdarzenie bez danych: policz wszystko od nowa).
type BadgeChange = { kind: Kind; entered?: boolean; openedId?: string };
const OTHER_KIND: Record<Kind, Kind> = { announcements: 'matches', matches: 'announcements' };

// Zwraca id nowych elementów danego rodzaju (nowszych niż znacznik przeczytania i jeszcze nieotwartych).
async function fetchNewIds(kind: Kind): Promise<[Kind, string[]]> {
  const { seen, opened } = KEYS[kind];
  const [seenAt, openedSet] = await Promise.all([AsyncStorage.getItem(seen), readSet(opened)]);
  const stamps = await fetchCreatedStamps(kind, seenAt);
  return [kind, stamps.filter((s) => isNewItem(s.created_at, seenAt, s.id, openedSet)).map((s) => s.id)];
}

// Hook zwracający aktualne liczniki nowych odznak i funkcję odświeżania.
export function useBadgeCounts() {
  // Id nowych elementów z ostatniego liczenia; licznik to ich liczba.
  const [fresh, setFresh] = useState<Record<Kind, string[]>>({ announcements: [], matches: [] });
  // Jedno liczenie naraz; rodzaje zlecone w trakcie czekają na następne. Wejście na kartę albo otwarcie elementu
  // w trakcie liczenia unieważnia jego wynik dla tego rodzaju: starszy wynik nie przywraca kropki.
  const running = useRef(false);
  const queued = useRef(new Set<Kind>());
  const version = useRef<Record<Kind, number>>({ announcements: 0, matches: 0 });

  // Liczy nowe elementy wskazanych rodzajów na podstawie stanu lokalnego i danych z API.
  const refresh = useCallback(async (kinds: Kind[] = ['announcements', 'matches']) => {
    for (const k of kinds) queued.current.add(k);
    if (running.current) return;
    running.current = true;
    while (queued.current.size > 0) {
      const batch = Array.from(queued.current);
      queued.current.clear();
      const started = { ...version.current };
      const results = await Promise.all(batch.map(fetchNewIds)).catch((e) => {
        logError('Odznaki: odświeżenie', e);
        return [] as [Kind, string[]][];
      });
      for (const [k, ids] of results) {
        if (version.current[k] !== started[k]) queued.current.add(k);
        else setFresh((prev) => ({ ...prev, [k]: ids }));
      }
    }
    running.current = false;
  }, []);

  // Pierwsze liczenie 1,5 s po starcie (nie konkuruje z ekranem Start). Wejście na kartę zeruje jej licznik bez
  // zapytania i liczy od nowa tylko drugą kartę; otwarcie elementu zdejmuje go z licznika.
  useEffect(() => {
    const timer = setTimeout(() => {
      void refresh();
    }, 1500);
    const sub = DeviceEventEmitter.addListener(BADGES_CHANGED_EVENT, (change?: BadgeChange) => {
      if (!change) {
        void refresh();
        return;
      }
      const { kind, entered, openedId } = change;
      version.current[kind] += 1;
      if (entered) {
        setFresh((prev) => ({ ...prev, [kind]: [] }));
        void refresh([OTHER_KIND[kind]]);
      } else if (openedId) {
        setFresh((prev) => ({ ...prev, [kind]: prev[kind].filter((id) => id !== openedId) }));
      }
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [refresh]);

  return { announcementsCount: fresh.announcements.length, matchesCount: fresh.matches.length, refresh };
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
      DeviceEventEmitter.emit(BADGES_CHANGED_EVENT);
      return;
    }
    // Po nowym znaczniku przeczytania wcześniej otwarte id nic już nie znaczą: zbiór nie rośnie bez końca.
    void removeFromSet(openedKey, openedSet);
    const change: BadgeChange = { kind, entered: true };
    DeviceEventEmitter.emit(BADGES_CHANGED_EVENT, change);
  }, [seenKey, openedKey, kind]);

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
      // Element już oznaczony (np. przez Terminarz przed otwarciem meczu) nie zmienia licznika drugi raz.
      if (await addToSet(openedKey, id)) {
        const change: BadgeChange = { kind, openedId: id };
        DeviceEventEmitter.emit(BADGES_CHANGED_EVENT, change);
      }
    },
    [openedKey, kind]
  );

  return { enter, isNew, markOpened };
}
