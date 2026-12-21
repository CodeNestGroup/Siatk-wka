import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { paletteFor, type Palette } from '@/constants/app-theme';
import { logError } from '@/lib/log';

const THEME_STORAGE_KEY = 'app_theme_mode';
export type ThemeMode = 'system' | 'light' | 'dark';

export type AppTheme = {
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  c: Palette;
};

// Jedyne źródło prawdy o motywie aplikacji: wartość w pamięci modułu, zapisywana w
// AsyncStorage('app_theme_mode'). Odczyt z dysku tylko raz na uruchomienie apki, a zmiana
// motywu od razu odświeża każdy komponent korzystający z useAppTheme().
let mode: ThemeMode = 'system';
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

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

const getMode = () => mode;

async function setThemeMode(next: ThemeMode): Promise<void> {
  mode = next;
  emit();
  try {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, next);
  } catch (e) {
    logError('Błąd zapisu motywu:', e);
  }
}

export function useAppTheme(): AppTheme {
  const systemColorScheme = useRNColorScheme();
  const themeMode = useSyncExternalStore(subscribe, getMode);
  const isDark = themeMode === 'system' ? systemColorScheme === 'dark' : themeMode === 'dark';
  return { isDark, themeMode, setThemeMode, c: paletteFor(isDark) };
}
