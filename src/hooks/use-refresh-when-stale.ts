// Pobiera dane widocznego ekranu przy wejściu i po powrocie aplikacji z tła, ale tylko gdy są stare.
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';

import { isStale } from '@/lib/freshness';

// key null: ekran nic teraz nie pobiera (np. niewybrana zakładka). Stare dane zostają na ekranie do przyjścia nowych.
// useIsFocused zamiast useFocusEffect: przy zimnym starcie karta Start staje się aktywna bez zdarzenia „focus”.
export function useRefreshWhenStale(key: string | null, ttlMs: number, load: () => unknown): void {
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!isFocused || key === null) return;
    if (isStale(key, ttlMs)) load();
    // Zdarzenie „active” przychodzi też po oknach systemowych (zgody, kalendarz); próg wieku danych je odsiewa.
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && isStale(key, ttlMs)) load();
    });
    return () => sub.remove();
  }, [isFocused, key, ttlMs, load]);
}
