import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';

/**
 * Blokuje zrzuty i nagrywanie ekranu (Android: FLAG_SECURE, także miniatura w przełączniku
 * aplikacji) tylko wtedy, gdy ten ekran jest widoczny. Zakładki są montowane wszystkie naraz
 * (lazy: false), więc zwykłe usePreventScreenCapture zablokowałoby całą aplikację.
 */
export function useSecureScreen(key: string): void {
  useFocusEffect(
    useCallback(() => {
      preventScreenCaptureAsync(key).catch(() => undefined);
      return () => {
        allowScreenCaptureAsync(key).catch(() => undefined);
      };
    }, [key])
  );
}
