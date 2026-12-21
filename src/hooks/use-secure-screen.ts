// Hook blokujący i odblokowujący przechwytywanie ekranu w zależności od widoczności.
import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';

// Konfiguruje ochronę przed zrzutami ekranu podczas aktywności widoku.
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
