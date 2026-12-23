import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { SafeAreaView } from 'react-native-safe-area-context';

import { checkRegistrationAvailability, registerPlayer } from '@/api/api';

import { useHumanCheck } from '@/lib/antiBot';
import { logWarn } from '@/lib/log';
import { PRIVACY_URL, TERMS_URL } from '@/constants/legal';
import { useAppTheme } from '@/hooks/use-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { radius, space, touch, fontSize, type Palette, fonts } from '@/constants/app-theme';
import EscoLogo from '@/components/EscoLogo';
import PasswordStrength from '@/components/PasswordStrength';
import { isValidEmail, normalizeEmail, normalizeInput, validatePassword, validatePersonName } from '@/lib/validation';
import CustomAlert from '@/components/CustomAlert';
import { useAlert } from '@/hooks/use-alert';
import PressableScale from '@/components/ui/PressableScale';
import PrimaryButton from '@/components/ui/PrimaryButton';
import SliderCaptcha from '@/components/SliderCaptcha';

// Ekran rejestracji nowego gracza z walidacją i zabezpieczeniami.
export default function RegisterScreen() {
  const router = useRouter();
  usePreventScreenCapture('register');
  const { c } = useAppTheme();
  const styles = getStyles(c);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const { showAlert, alertProps } = useAlert();

  const human = useHumanCheck();

  // Otwiera regulamin albo politykę prywatności w przeglądarce.
  const openDocument = (url: string | undefined) => {
    if (!url) return;
    Linking.openURL(url).catch((e) => {
      logWarn('Rejestracja: nie udało się otworzyć dokumentu', e);
      showAlert('Błąd', 'Nie udało się otworzyć strony. Spróbuj ponownie później.');
    });
  };

  // Główna logika rejestracji: walidacja pól, weryfikacja unikalności i zapis do bazy.
  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) {
      showAlert('Błąd', 'Wypełnij wszystkie wymagane pola.');
      return;
    }
    if (!isValidEmail(email)) {
      showAlert('Błąd', 'Podaj poprawny adres email.');
      return;
    }

    const nameError = validatePersonName(name);
    if (nameError) {
      showAlert('Błąd', nameError);
      return;
    }

    if (phone.trim() && !/^\+?[\d -]{6,20}$/.test(normalizeInput(phone))) {
      showAlert('Błąd', 'Podaj poprawny numer telefonu (same cyfry, opcjonalnie + na początku).');
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      showAlert('Błąd', passwordError);
      return;
    }

    if (password !== confirmPassword) {
      showAlert('Błąd', 'Hasła nie są takie same.');
      return;
    }

    if (TERMS_URL && !termsAccepted) {
      showAlert('Błąd', 'Aby założyć konto, zaakceptuj regulamin.');
      return;
    }

    if (!human.verifyHuman()) {
      showAlert('Błąd weryfikacji', 'Nie udało się potwierdzić, że formularz wypełnia człowiek. Spróbuj ponownie.');
      human.regenerate();
      return;
    }

    // Włączenie stanu ładowania przed rozpoczęciem operacji sieciowych.
    setLoading(true);

    // Normalizacja danych wejściowych użytkownika przed wysłaniem do API.
    const cleanEmail = normalizeEmail(email);
    const cleanName = normalizeInput(name);
    const cleanPhone = normalizeInput(phone);
    const newPlayer = { fullName: cleanName, email: cleanEmail, phone: cleanPhone || null, password };

    let availability: { emailTaken: boolean; nameTaken: boolean };
    // Sprawdzenie, czy podany email i nazwa są już zajęte w systemie.
    try {
      availability = await checkRegistrationAvailability(cleanEmail, cleanName);
    } catch {
      setLoading(false);
      showAlert('Błąd', 'Nie udało się zweryfikować unikalności danych.');
      human.regenerate();
      return;
    }

    const { emailTaken, nameTaken } = availability;

    if (emailTaken || nameTaken) {
      setLoading(false);
      if (emailTaken && nameTaken) {
        showAlert('Błąd', 'Ten adres email oraz nazwa są już zajęte.');
      } else if (emailTaken) {
        showAlert('Błąd', 'Ten adres email jest już zajęty.');
      } else {
        showAlert('Błąd', 'Ta nazwa użytkownika jest już zajęta.');
      }
      human.regenerate();
      return;
    }

    // Wywołanie endpointu tworzącego nowe konto użytkownika w bazie danych.
    try {
      await registerPlayer(newPlayer);
    } catch {
      setLoading(false);
      showAlert('Błąd rejestracji', 'Nie udało się utworzyć konta. Spróbuj ponownie później.');
      human.regenerate();
      return;
    }

    setLoading(false);

    showAlert('Rejestracja zakończona sukcesem', 'Twoje konto zostało utworzone i czeka na zatwierdzenie przez administratora.', () => router.back(), 'success');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <CustomAlert {...alertProps} />
      <KeyboardAvoidingView
        style={styles.container}
        behavior="height"
        keyboardVerticalOffset={20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.backRow}>
            <PressableScale
              style={styles.backButton}
              onPress={() => router.back()}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Wstecz"
            >
              <Ionicons name="chevron-back" size={20} color={c.ink} />
              <Text style={styles.backButtonText}>Wstecz</Text>
            </PressableScale>
          </View>

          <View style={styles.header}>
            <EscoLogo c={c} width={80} />
            <View style={styles.headerDivider} />
            <Text style={styles.wordmark}>
              <Text style={{ color: c.accent }}>VOLLEY</Text>MANAGER
            </Text>
          </View>
          <Text accessibilityRole="header" style={styles.srOnly}>Dołącz do gry</Text>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Imię i nazwisko</Text>
              <TextInput
                style={styles.input}
                placeholder="Jan Kowalski"
                placeholderTextColor={c.ink3}
                autoCapitalize="words"
                value={name}
                onChangeText={setName}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>E-mail</Text>
              <TextInput
                style={styles.input}
                placeholder="twoj@email.com"
                placeholderTextColor={c.ink3}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Numer telefonu (opcjonalnie)</Text>
              <TextInput
                style={styles.input}
                placeholder="np. 123456789"
                placeholderTextColor={c.ink3}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Hasło</Text>
              <TextInput
                style={styles.input}
                placeholder="Hasło"
                placeholderTextColor={c.ink3}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
                value={password}
                onChangeText={setPassword}
              />
              <PasswordStrength c={c} password={password} />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Powtórz hasło</Text>
              <TextInput
                style={styles.input}
                placeholder="Powtórz hasło"
                placeholderTextColor={c.ink3}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
            </View>

            <View style={styles.honeypot} pointerEvents="none">
              <Text nativeID="website">Strona internetowa</Text>
              <TextInput
                accessibilityLabel="Strona internetowa"
                autoComplete="off"
                importantForAutofill="no"
                importantForAccessibility="no-hide-descendants"
                tabIndex={-1}
                value={human.honeypot}
                onChangeText={human.setHoneypot}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Zabezpieczenie przed botami</Text>
              <SliderCaptcha key={human.widgetResetKey} c={c} onVerified={human.setSliderVerified} />
            </View>

            {TERMS_URL && (
              <View style={styles.termsGroup}>
                <PressableScale
                  onPress={() => setTermsAccepted((v) => !v)}
                  style={styles.termsRow}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: termsAccepted }}
                >
                  <Ionicons
                    name={termsAccepted ? 'checkbox' : 'square-outline'}
                    size={24}
                    color={termsAccepted ? c.accent : c.field}
                  />
                  <Text style={styles.termsText}>Akceptuję regulamin.</Text>
                </PressableScale>
                <Text style={styles.termsNote}>
                  Przeczytaj{' '}
                  <Text style={styles.termsLink} onPress={() => openDocument(TERMS_URL)} accessibilityRole="link">
                    regulamin
                  </Text>
                  {PRIVACY_URL ? (
                    <>
                      {' '}i{' '}
                      <Text style={styles.termsLink} onPress={() => openDocument(PRIVACY_URL)} accessibilityRole="link">
                        politykę prywatności
                      </Text>
                    </>
                  ) : null}
                  .
                </Text>
              </View>
            )}

            <PrimaryButton
              c={c}
              label={loading ? 'Tworzenie konta...' : 'Zarejestruj się'}
              onPress={handleRegister}
              loading={loading}
            />
          </View>

          <View style={styles.loginRow}>
            <Text style={styles.loginText}>Masz już konto?</Text>
            <PressableScale onPress={() => router.back()} style={styles.linkHit}>
              <Text style={styles.loginLink}>Zaloguj się</Text>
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
    scrollContent: { flexGrow: 1, paddingHorizontal: space.screen, paddingBottom: 34 },
    backRow: { height: 52, justifyContent: 'center' },
    backButton: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: touch.min, marginLeft: -6, paddingHorizontal: 8 },
    backButtonText: { color: c.ink, fontSize: fontSize.bodyLg, fontFamily: fonts.sansMedium },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 12 },
    headerDivider: { width: 1, height: 24, backgroundColor: c.lineStrong },
    wordmark: { fontFamily: fonts.displayMedium, fontSize: fontSize.caption, letterSpacing: 3.6, color: c.ink },
    srOnly: { position: 'absolute', width: 1, height: 1, opacity: 0 },
    form: {
      marginTop: 24,
      padding: 20,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
    },
    inputGroup: { marginBottom: 14 },
    label: { fontFamily: fonts.sansMedium, fontSize: fontSize.body, color: c.ink, marginBottom: 6 },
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
    honeypot: { position: 'absolute', width: 0, height: 0, overflow: 'hidden', opacity: 0 },
    termsGroup: { marginBottom: 14 },
    termsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: touch.min },
    termsText: { flex: 1, fontFamily: fonts.sansMedium, fontSize: fontSize.button, color: c.ink },
    termsNote: { fontFamily: fonts.sans, fontSize: fontSize.small, lineHeight: 20, color: c.ink2, marginTop: 4 },
    termsLink: { color: c.accent, fontFamily: fonts.sansMedium, textDecorationLine: 'underline' },
    linkHit: { minHeight: touch.min, justifyContent: 'center' },
    loginRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 12 },
    loginText: { color: c.ink2, fontFamily: fonts.sans, fontSize: fontSize.button },
    loginLink: {
      color: c.accent,
      fontSize: fontSize.button,
      fontFamily: fonts.sansMedium,
      textDecorationLine: 'underline',
    },
  });
