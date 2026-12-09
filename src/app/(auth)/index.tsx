import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { syncMatchNotifications } from '@/services/notificationService';
import { useAppTheme } from '@/hooks/use-theme';
import { Ionicons } from '@expo/vector-icons';
import { radius, space, touch, fontSize, type Palette, fonts } from '@/constants/app-theme';
import EscoLogo from '@/components/EscoLogo';
import CustomAlert from '@/components/CustomAlert';
import PressableScale from '@/components/ui/PressableScale';
import PrimaryButton from '@/components/ui/PrimaryButton';

const CURRENT_PLAYER_KEY = 'current_player_id';
const REMEMBER_ME_KEY = 'remember_me_status';

// Logowanie nie korzysta z Supabase Auth — nie ma tu prawdziwej sesji/JWT. "Zalogowanie" to
// zapisanie player.id z RPC verify_login w AsyncStorage; wszystkie kolejne zapytania w apce
// identyfikują gracza właśnie po tym id (patrz src/lib/player.ts: getCurrentPlayer()).
export default function LoginScreen() {
  const router = useRouter();
  const { isDark, c } = useAppTheme();
  const styles = getStyles(c);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  // Nie ma samoobsługowego resetu hasła (brak Supabase Auth, więc brak maila resetującego) —
  // jedyna ścieżka to admin ręcznie ustawiający nowe hasło startowe w bazie.
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  const [alertState, setAlertState] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: 'error' | 'success' | 'info';
    onConfirm: () => void;
  }>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
    onConfirm: () => {},
  });

  const showAlert = (
    title: string,
    message: string,
    type: 'error' | 'success' | 'info' = 'error',
    onCloseCallback?: () => void
  ) => {
    setAlertState({
      visible: true,
      title,
      message,
      type,
      onConfirm: () => {
        setAlertState((prev) => ({ ...prev, visible: false }));
        if (onCloseCallback) onCloseCallback();
      },
    });
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      showAlert('Błąd', 'Wypełnij pole e-mail oraz hasło.', 'error');
      return;
    }

    setLoading(true);

    try {
      // verify_login robi po stronie bazy to, czego apka nigdy nie powinna: porównuje hasło
      // z zaszyfrowanym (bcrypt/pgcrypto) players.password i sprawdza rolę konta. Zwraca albo
      // dane gracza, albo { error: 'wrong_password' | 'pending' | ... } — nigdy samego hasła.
      const { data, error } = await supabase.rpc('verify_login', {
        p_email: email.trim().toLowerCase(),
        p_password: password,
      });

      if (error || !data || data.error) {
        setLoading(false);
        const errType = data?.error;
        // role_id = 3 ("pending") = konto czeka na akceptację admina — patrz players_role w bazie.
        if (errType === 'pending') {
          showAlert(
            'Konto oczekuje na zatwierdzenie',
            'Twoje konto nie zostało jeszcze zatwierdzone przez administratora. Spróbuj ponownie później.',
            'info'
          );
        } else {
          showAlert('Błąd logowania', 'Nieprawidłowy e-mail lub hasło.', 'error');
        }
        return;
      }

      const player = data;

      await AsyncStorage.setItem(CURRENT_PLAYER_KEY, player.id);
      await AsyncStorage.setItem(REMEMBER_ME_KEY, rememberMe ? 'true' : 'false');
      await AsyncStorage.removeItem('current_player_data'); // pełne dane gracza (e-mail, telefon) nie są już zapisywane lokalnie

      // Przypomnienia dotyczą tylko przyszłych meczów, więc pobieramy tylko potrzebne kolumny i daty od dziś
      const nowDate = new Date();
      const todayStr = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
      const { data: matchesData } = await supabase.from('matches').select('id, title, date, time_start, location, status_id').gte('date', todayStr);
      const { data: regsData } = await supabase
        .from('match_registrations')
        .select('match_id, player_id')
        .eq('player_id', player.id);

      if (matchesData) {
        const registeredMatchIds = new Set((regsData || []).map((r) => r.match_id));
        const formattedMatches = matchesData.map((m) => ({
          id: m.id,
          title: m.title,
          date: m.date,
          time_start: m.time_start,
          location: m.location,
          status_id: m.status_id,
          isRegistered: registeredMatchIds.has(m.id),
        }));
        try {
          await syncMatchNotifications(formattedMatches);
        } catch (e) {
          console.warn('Logowanie: błąd synchronizacji powiadomień', e);
        }
      }

      setLoading(false);
      router.replace('/(tabs)');
    } catch (err) {
      setLoading(false);
      showAlert('Błąd', 'Wystąpił nieoczekiwany błąd podczas logowania.', 'error');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <CustomAlert
        visible={alertState.visible}
        title={alertState.title}
        message={alertState.message}
        type={alertState.type}
        confirmText="OK"
        onClose={alertState.onConfirm}
      />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <EscoLogo c={c} />
            <View style={styles.headerDivider} />
            <Text style={styles.wordmark}>
              <Text style={{ color: c.accent }}>VOLLEY</Text>MANAGER
            </Text>
          </View>
          <Text accessibilityRole="header" style={styles.srOnly}>Zaloguj się</Text>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>E-mail</Text>
              <TextInput
                style={styles.input}
                placeholder="twoj@email.com"
                placeholderTextColor={c.ink3}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Hasło</Text>
                <PressableScale onPress={() => setShowForgotHelp((v) => !v)} disableHaptic style={styles.linkHit}>
                  <Text style={styles.forgotLink}>Zapomniałeś hasła?</Text>
                </PressableScale>
              </View>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={c.ink3}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="current-password"
                value={password}
                onChangeText={setPassword}
              />
              {showForgotHelp && (
                <View style={styles.forgotBox}>
                  <Ionicons name="information-circle-outline" size={18} color={c.accent} style={{ marginTop: 2 }} />
                  <Text style={styles.forgotBoxText}>
                    Skontaktuj się z administratorem klubu — ustawi Ci nowe hasło startowe, którym się zalogujesz.
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.rememberRow}>
              <Text style={styles.rememberText}>Pozostań zalogowany</Text>
              <Switch
                value={rememberMe}
                onValueChange={setRememberMe}
                trackColor={{ false: c.ink3, true: c.accent }}
                thumbColor={rememberMe ? c.onAccent : '#FFFFFF'}
                accessibilityLabel="Pozostań zalogowany"
              />
            </View>

            <PrimaryButton c={c} label={loading ? 'Logowanie...' : 'Zaloguj się'} onPress={handleLogin} loading={loading} />
          </View>

          <View style={styles.registerRow}>
            <Text style={styles.registerText}>Nie masz konta?</Text>
            <PressableScale onPress={() => router.push('/(auth)/register')} style={styles.linkHit}>
              <Text style={styles.registerLink}>Zarejestruj się</Text>
            </PressableScale>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const getStyles = (c: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: c.bg },
    container: { flex: 1 },
    scrollContent: { flexGrow: 1, paddingHorizontal: space.screen, paddingTop: 32, paddingBottom: 34 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 52 },
    headerDivider: { width: 1, height: 31, backgroundColor: c.lineStrong },
    wordmark: { fontFamily: fonts.displayMedium, fontSize: fontSize.body, letterSpacing: 4.2, color: c.ink },
    srOnly: { position: 'absolute', width: 1, height: 1, opacity: 0 },
    form: {
      padding: 20,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
    },
    inputGroup: { marginBottom: 16 },
    label: { fontFamily: fonts.sansMedium, fontSize: fontSize.body, color: c.ink, marginBottom: 6 },
    labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    linkHit: { minHeight: touch.min, justifyContent: 'center' },
    forgotLink: {
      fontFamily: fonts.sansMedium,
      fontSize: fontSize.body,
      color: c.accent,
      textDecorationLine: 'underline',
    },
    forgotBox: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: radius.md,
      backgroundColor: c.selected,
      borderWidth: 1,
      borderColor: c.line,
    },
    forgotBoxText: { flex: 1, fontFamily: fonts.sans, fontSize: fontSize.body, lineHeight: 20, color: c.ink },
    input: {
      height: 48,
      borderWidth: 1,
      borderColor: c.field,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      fontFamily: fonts.sans,
      fontSize: fontSize.bodyLg,
      backgroundColor: c.card,
      color: c.ink,
    },
    rememberRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 56, marginBottom: 4 },
    rememberText: { fontFamily: fonts.sansMedium, fontSize: fontSize.button, color: c.ink },
    registerRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 12 },
    registerText: { fontFamily: fonts.sans, color: c.ink2, fontSize: fontSize.button },
    registerLink: {
      fontFamily: fonts.sansMedium,
      color: c.accent,
      fontSize: fontSize.button,
      textDecorationLine: 'underline',
    },
  });
