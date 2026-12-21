import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { paletteFor, type Palette } from '@/constants/app-theme';
import { logError } from '@/lib/log';

// Klucz do przechowywania wybranego motywu w pamięci urządzenia.
const THEME_STORAGE_KEY = 'app_theme_mode';
// Typy obsługiwanych trybów kolorystycznych aplikacji.
export type ThemeMode = 'system' | 'light' | 'dark';

// Interfejs obiektu motywu udostępniającego dane i metody zmiany.
export type AppTheme = {
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  c: Palette;
};

let mode: ThemeMode = 'system';
let loaded = false;
const listeners = new Set<() => void>();

// Powiadamia subskrybentów o zmianie motywu.
function emit() {
  listeners.forEach((l) => l());
}

// Rejestruje słuchacza i inicjalizuje wczytanie zapisanego motywu przy pierwszym wywołaniu.
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loaded) {
    loaded = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if ((saved === 'light' || saved === 'dark' || saved === 'system') && saved !== mode) {
          mode = saved;
          emit();
        }
      })
      .catch((e) => logError('Błąd wczytywania motywu:', e));
  }
  return () => {
    listeners.delete(listener);
  };
}

// Zwraca aktualny tryb motywu dla funkcji subscribe.
const getMode = () => mode;

// Aktualizuje tryb motywu i synchronizuje go z pamięcią urządzenia.
async function setThemeMode(next: ThemeMode): Promise<void> {
  mode = next;
  emit();
  try {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, next);
  } catch (e) {
    logError('Błąd zapisu motywu:', e);
  }
}

// Hook dostarczający obiekt motywu oparty na stanie globalnym i systemie.
export function useAppTheme(): AppTheme {
  const systemColorScheme = useRNColorScheme();
  const themeMode = useSyncExternalStore(subscribe, getMode);
  const isDark = themeMode === 'system' ? systemColorScheme === 'dark' : themeMode === 'dark';
  return { isDark, themeMode, setThemeMode, c: paletteFor(isDark) };
}
