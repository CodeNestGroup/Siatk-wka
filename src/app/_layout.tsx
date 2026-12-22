// Główny komponent korzenia aplikacji z konfiguracją nawigacji i sesji.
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

SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Reguła walidująca poprawny format identyfikatora UUID.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Komponent główny zarządzający stanem początkowym i uprawnieniami.
export default function RootLayout() {
  const router = useRouter();
  const { c } = useAppTheme();
  const { ready, loggedIn } = useSession();

  const [fontsLoaded, fontError] = useFonts({
    [fonts.sans]: require('../../assets/fonts/Inter-Regular.ttf'),
    [fonts.sansMedium]: require('../../assets/fonts/Inter-Medium.ttf'),
    [fonts.sansSemiBold]: require('../../assets/fonts/Inter-SemiBold.ttf'),
    [fonts.sansBold]: require('../../assets/fonts/Inter-Bold.ttf'),
    [fonts.display]: require('../../assets/fonts/InstrumentSans-Regular.ttf'),
    [fonts.displayMedium]: require('../../assets/fonts/InstrumentSans-Medium.ttf'),
    [fonts.displaySemiBold]: require('../../assets/fonts/InstrumentSans-SemiBold.ttf'),
  });

  // Splash znika dopiero po czcionkach (albo po błędzie ich wczytania), żeby tekst nie mignął innym krojem.
  const fontsReady = fontsLoaded || fontError != null;

  // Stan do kontrolowania widoczności i treści globalnego okna alertów.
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

  // Przywrócenie ważnej sesji użytkownika przy pierwszym renderowaniu.
  useEffect(() => {
    restoreSession();
  }, []);
  useEffect(() => {
    if (ready && fontsReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready, fontsReady]);

  // Funkcja żądająca uprawnień do powiadomień i sprawdzająca optymalizację baterii.
  const requestPermissionsAndBatteryCheck = useCallback(async () => {
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      
      if (status === 'granted') {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Powiadomienia o meczach',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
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
        // Alert o odmowie tylko raz: powiadomienia można potem włączyć w ustawieniach telefonu.
        const hasShownDeniedAlert = await AsyncStorage.getItem('has_shown_notif_denied_alert');
        if (hasShownDeniedAlert !== 'true') {
          await AsyncStorage.setItem('has_shown_notif_denied_alert', 'true');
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
      }
    } catch (err) {
      logError('Uprawnienia powiadomień', err);
    }
  }, []);

  // Prośba o uprawnienia chwilę po starcie.
  useEffect(() => {
    const timer = setTimeout(() => {
      requestPermissionsAndBatteryCheck();
    }, 1500);
    return () => clearTimeout(timer);
  }, [requestPermissionsAndBatteryCheck]);

  // Dotknięcie przypomnienia otwiera mecz, także gdy aplikacja była zamknięta: odpowiedź czeka na gotową sesję.
  const lastResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!ready || !loggedIn || !lastResponse) return;
    const data = lastResponse.notification.request.content.data as { screen?: unknown; matchId?: unknown };
    try {
      Notifications.clearLastNotificationResponse();
    } catch (err) {
      logError('Powiadomienie: czyszczenie odpowiedzi', err);
    }
    if (data?.screen === 'match-detail' && typeof data.matchId === 'string' && UUID_RE.test(data.matchId)) {
      router.push(`/(match)/${data.matchId}`);
    }
  }, [ready, loggedIn, lastResponse, router]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: c.bg },
          }}
        >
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
