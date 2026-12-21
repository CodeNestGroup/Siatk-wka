import { useEffect, useState, useCallback } from 'react';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, Linking } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import CustomAlert from '@/components/CustomAlert';
import { useAppTheme } from '@/hooks/use-theme';
import { fonts } from '@/constants/app-theme';
import { restoreSession, useSession } from '@/lib/player';
import { logError } from '@/lib/log';

// Splash zostaje, dopóki nie wiadomo, czy ktoś jest zalogowany (bez mignięcia ekranu logowania).
SplashScreen.preventAutoHideAsync().catch(() => undefined);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function RootLayout() {
  const router = useRouter();
  const { c } = useAppTheme();
  const { ready, loggedIn } = useSession();

  // Czcionki nowego wyglądu (Inter + Instrument Sans). Ładują się w tle: do czasu załadowania
  // tekst używa czcionki systemowej, renderowanie ani nawigacja nie są blokowane.
  useFonts({
    [fonts.sans]: require('../../assets/fonts/Inter-Regular.ttf'),
    [fonts.sansMedium]: require('../../assets/fonts/Inter-Medium.ttf'),
    [fonts.sansSemiBold]: require('../../assets/fonts/Inter-SemiBold.ttf'),
    [fonts.sansBold]: require('../../assets/fonts/Inter-Bold.ttf'),
    [fonts.display]: require('../../assets/fonts/InstrumentSans-Regular.ttf'),
    [fonts.displayMedium]: require('../../assets/fonts/InstrumentSans-Medium.ttf'),
    [fonts.displaySemiBold]: require('../../assets/fonts/InstrumentSans-SemiBold.ttf'),
  });

  // Stan alertu – scentralizowane zarządzanie komunikatami dla użytkownika z użyciem CustomAlert.tsx
  const [alert, setAlert] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: 'error' | 'success' | 'info';
    confirmText: string;
    cancelText?: string;
    onConfirm: () => void;
    onCancel?: () => void;
  }>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
    confirmText: 'OK',
    onConfirm: () => {},
  });

  // Sesja z SecureStore + sprawdzenie konta w bazie. Do tego czasu widać splash.
  useEffect(() => {
    restoreSession();
  }, []);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  // Logika uprawnień i optymalizacji baterii (Android specific) z użyciem palety INK/COBALT/CORAL
  const requestPermissionsAndBatteryCheck = useCallback(async () => {
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      
      if (status === 'granted') {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Powiadomienia o meczach',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            // Na zablokowanym ekranie bez treści (miejsce i godzina meczu).
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
          });
          
          const hasShownBatteryAlert = await AsyncStorage.getItem('has_shown_battery_alert');

          if (hasShownBatteryAlert !== 'true') {
            setAlert({
              visible: true,
              title: 'Optymalizacja baterii',
              message: 'Aby powiadomienia dochodziły na czas, wyłącz oszczędzanie energii dla tej aplikacji.',
              type: 'info',
              confirmText: 'Ustawienia',
              cancelText: 'Później',
              onConfirm: async () => {
                await AsyncStorage.setItem('has_shown_battery_alert', 'true');
                setAlert(prev => ({ ...prev, visible: false }));
                Linking.openSettings();
              },
              onCancel: async () => {
                await AsyncStorage.setItem('has_shown_battery_alert', 'true');
                setAlert(prev => ({ ...prev, visible: false }));
              }
            });
          }
        }
      } else {
        setAlert({
          visible: true,
          title: 'Brak uprawnień',
          message: 'Włącz powiadomienia w ustawieniach, aby otrzymywać informacje o meczach.',
          type: 'error',
          confirmText: 'Ustawienia',
          cancelText: 'Anuluj',
          onConfirm: () => {
            setAlert(prev => ({ ...prev, visible: false }));
            Linking.openSettings();
          },
          onCancel: () => setAlert(prev => ({ ...prev, visible: false }))
        });
      }
    } catch (err) {
      logError('Uprawnienia powiadomień', err);
    }
  }, []);

  useEffect(() => {
    // Opóźnienie startowe dla lepszego UX przy starcie aplikacji
    const timer = setTimeout(() => {
      requestPermissionsAndBatteryCheck();
    }, 1500);

    // Nasłuchiwanie kliknięć w powiadomienia
    const subscription = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data as { screen?: unknown; matchId?: unknown };
      // Ekran meczu jest chroniony (Stack.Protected) — bez sesji nawigacja nic nie zrobi.
      if (data?.screen === 'match-detail' && typeof data.matchId === 'string' && UUID_RE.test(data.matchId)) {
        router.push(`/(match)/${data.matchId}`);
      }
    });

    return () => {
      subscription.remove();
      clearTimeout(timer);
    };
  }, [requestPermissionsAndBatteryCheck, router]);

  if (!ready) return null;

  return (
    // SafeAreaProvider musi być na samej górze drzewa — bez niego useSafeAreaInsets()/SafeAreaView
    // działają na nieaktualnych/domyślnych wartościach zamiast rzeczywistych wcięć urządzenia,
    // co na części telefonów (Android edge-to-edge domyślnie włączone od SDK 53) objawiało się
    // dolnym paskiem zakładek zasłoniętym przez systemowy pasek nawigacji/gesty.
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        {/* Stack ukrywa domyślny header, co pozwala na pełną kontrolę wyglądu zależną od motywu */}
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: c.bg },
          }}
        >
          {/* Strażnik sesji: bez logowania dostępny jest tylko (auth) — także z deep linka
              i z powiadomienia. Po zalogowaniu/wylogowaniu stos sam przechodzi na właściwą grupę. */}
          <Stack.Protected guard={!loggedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={loggedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="(match)"
              options={{ animation: 'slide_from_right', gestureEnabled: true, gestureDirection: 'horizontal' }}
            />
            <Stack.Screen
              name="(announcement)"
              options={{ animation: 'slide_from_right', gestureEnabled: true, gestureDirection: 'horizontal' }}
            />
          </Stack.Protected>
        </Stack>

        {/* Globalny komponent CustomAlert widoczny nad całą aplikacją */}
        <CustomAlert
          visible={alert.visible}
          title={alert.title}
          message={alert.message}
          type={alert.type}
          confirmText={alert.confirmText}
          cancelText={alert.cancelText}
          onClose={alert.onConfirm}
          onCancel={alert.onCancel}
        />
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
