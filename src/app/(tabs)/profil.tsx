import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Switch,
  ActivityIndicator,
  Modal,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useRefreshWhenStale } from '@/hooks/use-refresh-when-stale';
import { markFresh, SLOW_TTL_MS } from '@/lib/freshness';
import { showToast } from '@/lib/toast';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSecureScreen } from '@/hooks/use-secure-screen';

import { changePassword, fetchPlayerProfile, updatePlayerSettings, type PlayerProfile } from '@/api/api';

import { validatePassword } from '@/lib/validation';
import { clearCurrentPlayerCache, getSessionPlayerId, logoutPlayer } from '@/lib/player';
import { logWarn } from '@/lib/log';
import { ensureCalendarPermission, isCalendarAutoSyncEnabled, setCalendarAutoSyncEnabled } from '@/services/calendarService';
import { setMatchReminders } from '@/services/notificationService';
import { tapHaptic } from '@/lib/haptics';
import { useAppTheme, type ThemeMode } from '@/hooks/use-theme';
import { useAlert } from '@/hooks/use-alert';
import { radius, space, touch, fontSize, shadow, type Palette, fonts } from '@/constants/app-theme';
import { DELETE_ACCOUNT_URL, LEGAL_LINKS } from '@/constants/legal';
import CustomAlert from '@/components/CustomAlert';
import PressableScale from '@/components/ui/PressableScale';
import PrimaryButton from '@/components/ui/PrimaryButton';
import DangerButton from '@/components/ui/DangerButton';
import SegmentButtons from '@/components/ui/SegmentButtons';

type CustomConfirmProps = {
  visible: boolean;
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  c: Palette;
};

function CustomConfirm({
  visible,
  title,
  message,
  onCancel,
  onConfirm,
  confirmText = 'Tak',
  cancelText = 'Anuluj',
  destructive = false,
  c,
}: CustomConfirmProps) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <View style={[confirmStyles.overlay, { backgroundColor: c.veil }]}>
        <View style={[confirmStyles.alertBox, { backgroundColor: c.card, borderColor: c.line }]}>
          <View style={[confirmStyles.iconBox, { backgroundColor: destructive ? c.tintR : c.tintB }]}>
            <Ionicons
              name={destructive ? 'log-out-outline' : 'help-circle-outline'}
              size={24}
              color={destructive ? c.redInk : c.accent}
            />
          </View>
          <Text style={[confirmStyles.title, { color: c.ink }]} accessibilityRole="header">
            {title}
          </Text>
          <Text style={[confirmStyles.message, { color: c.ink2 }]}>{message}</Text>
          <View style={confirmStyles.confirmButtonsRow}>
            <PressableScale
              style={[confirmStyles.confirmButton, { backgroundColor: c.card, borderColor: c.lineStrong, borderWidth: 1 }]}
              onPress={onCancel}
              accessibilityRole="button"
            >
              <Text style={[confirmStyles.cancelButtonText, { color: c.ink }]}>{cancelText}</Text>
            </PressableScale>
            <PressableScale
              style={[
                confirmStyles.confirmButton,
                destructive ? { backgroundColor: c.redInk } : { backgroundColor: c.accent },
              ]}
              onPress={onConfirm}
              accessibilityRole="button"
            >
              <Text style={[confirmStyles.primaryButtonText, { color: destructive ? c.card : c.onAccent }]}>
                {confirmText}
              </Text>
            </PressableScale>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// Komponent ekranu profilu z danymi użytkownika i ustawieniami.
export default function ProfilScreen() {
  useSecureScreen('profil');
  const router = useRouter();
  const { themeMode, setThemeMode, c } = useAppTheme();
  const styles = useMemo(() => getStyles(c), [c]);

  const [loadingUser, setLoadingUser] = useState(true);
  const [playerId, setPlayerId] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleName, setRoleName] = useState('');
  const [playerStatusName, setPlayerStatusName] = useState('');

  const [showSensitiveData, setShowSensitiveData] = useState(false);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const [notifMatchReminders, setNotifMatchReminders] = useState(true);
  const [calendarSyncEnabled, setCalendarSyncEnabled] = useState(false);

  const { showAlert, showConfirm, alertProps } = useAlert();

  const [logoutConfirmVisible, setLogoutConfirmVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

  // Ustawienie kalendarza jest zapisane na telefonie, więc wczytuje się od razu i bez sieci.
  useEffect(() => {
    isCalendarAutoSyncEnabled().then(setCalendarSyncEnabled);
  }, []);

  // Czy dane były już na ekranie: nieudane odświeżenie w tle zostawia je i pokazuje tylko krótki komunikat.
  const loadedOnceRef = useRef(false);

  // Funkcja pobierająca dane użytkownika z bazy danych.
  const loadPlayerData = useCallback(async () => {
    const startedAt = performance.now();
    const storedPlayerId = getSessionPlayerId();
    if (!storedPlayerId) {
      setLoadingUser(false);
      return;
    }

    setPlayerId(storedPlayerId);

    let data: PlayerProfile;
    try {
      data = await fetchPlayerProfile(storedPlayerId);
    } catch {
      if (loadedOnceRef.current) showToast('Nie udało się odświeżyć profilu. Sprawdź połączenie.', 'alert-circle');
      else showAlert('Błąd', 'Nie udało się pobrać danych profilu.');
      setLoadingUser(false);
      return;
    }

    setFullName(data.full_name ?? '');
    setEmail(data.email ?? '');
    setPhone(data.phone ?? '');

    const fetchedRole = data.roles?.name || 'user';
    setRoleName(fetchedRole.toUpperCase());

    const fetchedStatus = data.player_status?.name || 'aktywny';
    setPlayerStatusName(fetchedStatus);

    setNotifMatchReminders(data.notif_match_reminders ?? true);
    loadedOnceRef.current = true;
    markFresh('profile', startedAt);
    setLoadingUser(false);
  }, [showAlert]);

  // Dane pobierają się przy wejściu, gdy są starsze niż 5 minut (także po powrocie z tła).
  useRefreshWhenStale('profile', SLOW_TTL_MS, loadPlayerData);

  // Przełącznik powiadomień o nadchodzących meczach siatkówki.
  const toggleMatchReminders = async () => {
    if (!playerId) return;
    tapHaptic();

    const newValue = !notifMatchReminders;
    setNotifMatchReminders(newValue);

    try {
      await updatePlayerSettings(playerId, { notif_match_reminders: newValue });
      clearCurrentPlayerCache();
      void setMatchReminders({ id: playerId }, newValue);
    } catch {
      showAlert('Błąd', 'Nie udało się zapisać ustawienia powiadomień.');
      setNotifMatchReminders(!newValue);
    }
  };

  // Automatyczne dodawanie meczów do kalendarza przy zapisie (ustawienie tylko na tym telefonie).
  const toggleCalendarSync = async () => {
    tapHaptic();

    const newValue = !calendarSyncEnabled;

    if (newValue) {
      const granted = await ensureCalendarPermission();
      if (!granted) {
        showAlert(
          'Brak uprawnień',
          'Aby dodawać mecze do kalendarza, zezwól aplikacji na dostęp do kalendarza w ustawieniach telefonu.'
        );
        return;
      }
    }

    setCalendarSyncEnabled(newValue);
    try {
      await setCalendarAutoSyncEnabled(newValue);
    } catch {
      showAlert('Błąd', 'Nie udało się zapisać ustawienia kalendarza.');
      setCalendarSyncEnabled(!newValue);
    }
  };

  // Funkcja walidująca i zapisująca nowe hasło użytkownika.
  const handleChangePassword = async () => {
    if (!oldPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
      showAlert('Błąd', 'Wypełnij wszystkie pola dotyczące hasła.');
      return;
    }
    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      showAlert('Błąd', passwordError);
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert('Błąd', 'Nowe hasła nie są takie same.');
      return;
    }
    if (!playerId) return;

    setChangingPassword(true);

    try {
      let result: Awaited<ReturnType<typeof changePassword>>;
      try {
        result = await changePassword(playerId, oldPassword, newPassword);
      } catch {
        setChangingPassword(false);
        showAlert('Błąd', 'Nie udało się zmienić hasła. Spróbuj ponownie później.');
        return;
      }

      setChangingPassword(false);

      if (result === 'wrong_password') {
        showAlert('Błąd', 'Stare hasło jest niepoprawne.');
        return;
      }

      if (result === 'failed') {
        showAlert('Błąd', 'Nie udało się zmienić hasła.');
        return;
      }

      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showAlert('Sukces', 'Hasło zostało zmienione.');
    } catch (e: any) {
      setChangingPassword(false);
      logWarn('Zmiana hasła: nieoczekiwany błąd', e?.message);
      showAlert('Błąd', 'Wystąpił nieoczekiwany błąd.');
    }
  };

  // Potwierdzenie wylogowania przed zakończeniem sesji.
  const handleLogoutPress = () => setLogoutConfirmVisible(true);

  // Wylogowuje gracza po potwierdzeniu.
  const executeLogout = async () => {
    setLogoutConfirmVisible(false);
    await logoutPlayer();
  };

  // Otwiera dokument albo e-mail z sekcji „Dokumenty i kontakt”.
  const openLegalLink = (url: string) => {
    Linking.openURL(url).catch((e) => {
      logWarn('Profil: nie udało się otworzyć linku', e);
      showAlert('Błąd', 'Nie udało się otworzyć linku. Spróbuj ponownie później.');
    });
  };

  // Otwiera e-mail z prośbą o usunięcie konta.
  const executeDeleteRequest = async () => {
    setDeleteConfirmVisible(false);
    const adminEmail = process.env.EXPO_PUBLIC_ADMIN_EMAIL?.trim();
    if (adminEmail) {
      const subject = encodeURIComponent('Prośba o usunięcie konta — ESCO VolleyManager');
      const body = encodeURIComponent(
        `Proszę o usunięcie mojego konta i danych osobowych z aplikacji ESCO VolleyManager.\n\nImię i nazwisko: ${fullName}\nE-mail konta: ${email}`
      );
      try {
        await Linking.openURL(`mailto:${encodeURIComponent(adminEmail)}?subject=${subject}&body=${body}`);
        return;
      } catch (e) {
        logWarn('Usuń konto: brak aplikacji poczty', e);
      }
    }
    const message = 'Napisz do osoby, która prowadzi Twoją drużynę, z prośbą o usunięcie konta. Podaj imię i nazwisko oraz e-mail konta.';
    const deleteUrl = DELETE_ACCOUNT_URL;
    if (deleteUrl) {
      showConfirm(
        'Usunięcie konta',
        `${message} Możesz też poprosić o usunięcie konta przez stronę.`,
        'Otwórz stronę',
        () => openLegalLink(deleteUrl),
        'Zamknij'
      );
    } else {
      showAlert('Usunięcie konta', message);
    }
  };

  if (loadingUser) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={c.accent} />
      </SafeAreaView>
    );
  }

  const maskedPhone = phone ? phone.replace(/.(?=.{4})/g, '*') : 'Brak numeru';
  const shownPhone = phone || 'Brak numeru';
  const maskedEmail = email ? email.replace(/^([^@]{0,2})[^@]*(@.*)$/, '$1***$2') : '';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <CustomAlert {...alertProps} />

      <CustomConfirm
        visible={logoutConfirmVisible}
        title="Wylogowanie"
        message="Czy na pewno chcesz się wylogować?"
        cancelText="Anuluj"
        confirmText="Wyloguj"
        destructive
        onCancel={() => setLogoutConfirmVisible(false)}
        onConfirm={executeLogout}
        c={c}
      />

      <CustomConfirm
        visible={deleteConfirmVisible}
        title="Usunięcie konta"
        message="Otworzymy e-mail do osoby, która prowadzi Twoją drużynę. Wyślij go, aby poprosić o usunięcie konta. Kontynuować?"
        cancelText="Anuluj"
        confirmText="Otwórz e-mail"
        destructive
        onCancel={() => setDeleteConfirmVisible(false)}
        onConfirm={executeDeleteRequest}
        c={c}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={styles.headerTitle} accessibilityRole="header">Profil</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Wygląd i motyw</Text>
          <SegmentButtons
            c={c}
            activeKey={themeMode}
            onChange={(key) => setThemeMode(key as ThemeMode)}
            options={[
              { key: 'system', label: 'Urządzenia', icon: 'phone-portrait-outline' },
              { key: 'light', label: 'Biały', icon: 'sunny-outline' },
              { key: 'dark', label: 'Czarny', icon: 'moon-outline' },
            ]}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dane profilu</Text>

          <View style={styles.profileHeaderBox}>
            <View style={styles.profileAvatar}>
              <Text style={styles.profileAvatarText}>{fullName ? fullName.charAt(0).toUpperCase() : 'P'}</Text>
            </View>
            <View style={styles.profileInfoWrap}>
              <Text style={styles.profileFullName} numberOfLines={1}>
                {fullName || 'Gracz'}
              </Text>
              <View style={styles.badgesRow}>
                <Text style={styles.badgeText}>{roleName}</Text>
                <Text style={styles.badgeText}>{playerStatusName}</Text>
              </View>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Imię i nazwisko</Text>
            <TextInput style={[styles.input, styles.inputReadOnly]} value={fullName} editable={false} />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Telefon</Text>
            <TextInput
              style={[styles.input, styles.inputReadOnly]}
              value={showSensitiveData ? shownPhone : maskedPhone}
              editable={false}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>E-mail</Text>
            <TextInput
              style={[styles.input, styles.inputReadOnly]}
              value={showSensitiveData ? email : maskedEmail}
              editable={false}
            />
          </View>

          <PressableScale
            style={styles.revealButton}
            onPressIn={() => setShowSensitiveData(true)}
            onPressOut={() => setShowSensitiveData(false)}
            accessibilityRole="button"
          >
            <Ionicons name={showSensitiveData ? 'lock-open-outline' : 'lock-closed-outline'} size={16} color={c.ink2} />
            <Text style={styles.revealButtonText}>
              {showSensitiveData ? 'Dane odsłonięte' : 'Przytrzymaj, aby zobaczyć telefon i email'}
            </Text>
          </PressableScale>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Zmiana hasła</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Stare hasło</Text>
            <TextInput
              style={styles.input}
              placeholder="Wpisz obecne hasło"
              placeholderTextColor={c.ink3}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
              value={oldPassword}
              onChangeText={setOldPassword}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nowe hasło</Text>
            <TextInput
              style={styles.input}
              placeholder="Min. 8 znaków, wielka litera, cyfra, znak specjalny"
              placeholderTextColor={c.ink3}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              value={newPassword}
              onChangeText={setNewPassword}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Powtórz nowe hasło</Text>
            <TextInput
              style={styles.input}
              placeholder="Powtórz nowe hasło"
              placeholderTextColor={c.ink3}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
          </View>

          <PrimaryButton
            c={c}
            label={changingPassword ? 'Zmienianie...' : 'Zmień hasło'}
            onPress={handleChangePassword}
            loading={changingPassword}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Powiadomienia</Text>

          <View style={[styles.prefRow, styles.prefRowDivider]}>
            <Text style={styles.prefLabel}>Przypomnienia o meczach</Text>
            <Switch
              value={notifMatchReminders}
              onValueChange={toggleMatchReminders}
              trackColor={{ false: c.ink3, true: c.accent }}
              thumbColor={notifMatchReminders ? c.onAccent : '#FFFFFF'}
              accessibilityLabel="Przypomnienia o meczach"
            />
          </View>

          <View style={styles.prefRow}>
            <Text style={styles.prefLabel}>Dodawaj mecze do kalendarza</Text>
            <Switch
              value={calendarSyncEnabled}
              onValueChange={toggleCalendarSync}
              trackColor={{ false: c.ink3, true: c.accent }}
              thumbColor={calendarSyncEnabled ? c.onAccent : '#FFFFFF'}
              accessibilityLabel="Dodawaj mecze do kalendarza"
            />
          </View>
          <Text style={styles.prefHint}>Zapis na mecz doda go do kalendarza, a wypis usunie.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dokumenty i kontakt</Text>
          {LEGAL_LINKS.map((link) => (
            <PressableScale
              key={link.label}
              style={[styles.prefRow, styles.prefRowDivider]}
              onPress={() => openLegalLink(link.url)}
              accessibilityRole="link"
            >
              <Text style={styles.prefLabel}>{link.label}</Text>
              <Ionicons name={link.url.startsWith('mailto:') ? 'mail-outline' : 'open-outline'} size={18} color={c.ink3} />
            </PressableScale>
          ))}
          <PressableScale
            style={styles.prefRow}
            onPress={() => router.push('/licencje')}
            accessibilityRole="button"
          >
            <Text style={styles.prefLabel}>Licencje open source</Text>
            <Ionicons name="chevron-forward" size={18} color={c.ink3} />
          </PressableScale>
        </View>

        <DangerButton label="Wyloguj się" onPress={handleLogoutPress} c={c} style={styles.logoutButton} />

        <PressableScale
          style={styles.deleteAccountButton}
          onPress={() => setDeleteConfirmVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Poproś o usunięcie konta"
        >
          <Ionicons name="trash-outline" size={16} color={c.redInk} />
          <Text style={[styles.revealButtonText, { color: c.redInk }]}>Poproś o usunięcie konta</Text>
        </PressableScale>
      </ScrollView>
    </SafeAreaView>
  );
}

// Style okna potwierdzenia.
const confirmStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  alertBox: {
    width: '100%',
    maxWidth: 342,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 24,
    alignItems: 'flex-start',
    ...shadow(false).sheet,
  },
  iconBox: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, lineHeight: 26, fontFamily: fonts.sansMedium, marginTop: 12 },
  message: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, marginTop: 8 },
  confirmButtonsRow: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 22 },
  confirmButton: { flex: 1, minHeight: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  cancelButtonText: { fontSize: 15, fontFamily: fonts.sansMedium },
  primaryButtonText: { fontSize: 15, fontFamily: fonts.sansSemiBold },
});

// Funkcja generująca style CSS dla głównego układu ekranu profilu.
const getStyles = (c: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: c.bg },
    loadingContainer: { flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' },
    scrollContent: { paddingHorizontal: space.screen, paddingTop: 8, paddingBottom: 24 },

    headerTitle: { fontFamily: fonts.display, fontSize: 32, lineHeight: 35, letterSpacing: -0.64, color: c.ink, paddingHorizontal: 4, marginBottom: space.lg },

    card: { paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: c.line, marginBottom: space.gap },
    cardTitle: { fontSize: fontSize.lead, lineHeight: 22, fontFamily: fonts.sansMedium, color: c.ink, marginBottom: 14 },

    profileHeaderBox: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
    profileAvatar: {
      width: 56,
      height: 56,
      borderRadius: radius.lg + 2,
      backgroundColor: c.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileAvatarText: { color: c.onAccent, fontSize: 26, fontFamily: fonts.displayMedium },
    profileInfoWrap: { flex: 1, gap: 6 },
    profileFullName: { fontSize: 22, lineHeight: 25, fontFamily: fonts.display, color: c.ink, letterSpacing: -0.22 },
    badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    badgeText: { fontSize: fontSize.body, fontFamily: fonts.sansSemiBold, color: c.ink2 },

    inputGroup: { marginBottom: 14 },
    label: { fontSize: fontSize.body, fontFamily: fonts.sansMedium, color: c.ink, marginBottom: 6 },
    input: {
      height: 48,
      borderWidth: 1,
      borderColor: c.field,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      fontSize: fontSize.bodyLg,
      backgroundColor: c.card,
      color: c.ink,
      fontFamily: fonts.sans,
    },
    inputReadOnly: { color: c.ink2, backgroundColor: c.card2, borderColor: c.line },

    revealButton: {
      flexDirection: 'row',
      minHeight: touch.min,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 4,
    },
    revealButtonText: { color: c.ink2, fontSize: fontSize.body, fontFamily: fonts.sansMedium },

    logoutButton: { marginTop: 4, marginBottom: 8 },
    deleteAccountButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: touch.min,
      marginBottom: 16,
    },

    prefRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 56, paddingVertical: 12 },
    prefRowDivider: { borderBottomWidth: 1, borderBottomColor: c.line },
    prefLabel: { flex: 1, paddingRight: 12, fontSize: fontSize.bodyLg, lineHeight: 22, fontFamily: fonts.sansMedium, color: c.ink },
    prefHint: { marginTop: -4, paddingBottom: 8, fontSize: fontSize.small, lineHeight: 18, fontFamily: fonts.sans, color: c.ink3 },
  });
