import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { useHumanCheck } from '@/lib/antiBot';
import { useAppTheme } from '@/hooks/use-theme';
import { Ionicons } from '@expo/vector-icons';
import { radius, space, touch, fontSize, type Palette, fonts } from '@/constants/app-theme';
import EscoLogo from '@/components/EscoLogo';
import PasswordStrength, { isPasswordStrong } from '@/components/PasswordStrength';
import { isValidEmail, validatePersonName } from '@/lib/validation';
import CustomAlert from '@/components/CustomAlert';
import PressableScale from '@/components/ui/PressableScale';
import PrimaryButton from '@/components/ui/PrimaryButton';
import SliderCaptcha from '@/components/SliderCaptcha';

export default function RegisterScreen() {
  const router = useRouter();
  const { isDark, c } = useAppTheme();
  const styles = getStyles(c);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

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

  const human = useHumanCheck();

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) {
      showAlert('Błąd', 'Wypełnij wszystkie wymagane pola.', 'error');
      return;
    }
    if (!isValidEmail(email)) {
      showAlert('Błąd', 'Podaj poprawny adres email.', 'error');
      return;
    }

    const nameError = validatePersonName(name);
    if (nameError) {
      showAlert('Błąd', nameError, 'error');
      return;
    }

    if (!isPasswordStrong(password)) {
      showAlert(
        'Błąd',
        'Hasło musi mieć co najmniej 8 znaków, zawierać jedną wielką literę, jedną cyfrę oraz jeden znak specjalny.',
        'error'
      );
      return;
    }

    if (password !== confirmPassword) {
      showAlert('Błąd', 'Hasła nie są takie same.', 'error');
      return;
    }

    if (!human.verifyHuman()) {
      showAlert('Błąd weryfikacji', 'Nie udało się potwierdzić, że formularz wypełnia człowiek. Spróbuj ponownie.', 'error');
      human.regenerate();
      return;
    }

    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();

    try {
      // players.full_name jest UNIQUE w bazie, tak samo jak email — dwóch graczy nie może
      // nazywać się identycznie, nie tylko mieć tego samego adresu email. Sprawdzamy oba pola
      // z wyprzedzeniem, żeby dać konkretny komunikat zamiast surowego błędu bazy przy insercie.
      const { data: byEmail, error: emailCheckError } = await supabase
        .from('players')
        .select('id')
        .eq('email', cleanEmail)
        .limit(1);

      const { data: byName, error: nameCheckError } = await supabase
        .from('players')
        .select('id')
        .eq('full_name', cleanName)
        .limit(1);

      if (emailCheckError || nameCheckError) {
        setLoading(false);
        showAlert('Błąd', 'Nie udało się zweryfikować unikalności danych.', 'error');
        human.regenerate();
        return;
      }

      const emailTaken = !!byEmail && byEmail.length > 0;
      const nameTaken = !!byName && byName.length > 0;

      if (emailTaken || nameTaken) {
        setLoading(false);
        if (emailTaken && nameTaken) {
          showAlert('Błąd', 'Ten adres email oraz nazwa są już zajęte.', 'error');
        } else if (emailTaken) {
          showAlert('Błąd', 'Ten adres email jest już zajęty.', 'error');
        } else {
          showAlert('Błąd', 'Ta nazwa użytkownika jest już zajęta.', 'error');
        }
        human.regenerate();
        return;
      }

      // Wysyłamy hasło jawnym tekstem w tym insercie, ale nim faktycznie trafi do bazy, trigger
      // po stronie Supabase zamienia je na hash bcrypt — players.password nigdy nie przechowuje
      // czystego tekstu (potwierdzone empirycznie: to samo dzieje się przy każdym UPDATE hasła).
      // Nowe konto dostaje domyślnie role_id "pending" — stąd komunikat o oczekiwaniu na admina.
      const { data, error: insertError } = await supabase
        .from('players')
        .insert({
          full_name: cleanName,
          email: cleanEmail,
          phone: cleanPhone || null,
          password: password,
        })
        .select('id')
        .single();

      if (insertError || !data) {
        if (insertError) console.warn('Rejestracja: błąd zapisu', insertError.message);
        setLoading(false);
        showAlert('Błąd rejestracji', 'Nie udało się utworzyć konta. Spróbuj ponownie później.', 'error');
        human.regenerate();
        return;
      }

      setLoading(false);

      showAlert('Rejestracja zakończona sukcesem', 'Twoje konto zostało utworzone i czeka na zatwierdzenie przez administratora.', 'success', () =>
        router.back()
      );
    } catch (err) {
      setLoading(false);
      showAlert('Błąd', 'Wystąpił nieoczekiwany błąd podczas rejestracji.', 'error');
      human.regenerate();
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
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
            </View>

            {/* Honeypot: pole niewidoczne dla człowieka. Boty wypełniające każdy input w drzewie
                komponentów zwykle je uzupełniają — jeśli tak, traktujemy zgłoszenie jako boty
                (patrz src/lib/antiBot.ts).
                WAŻNE: importantForAutofill="no" jest tu krytyczne na Androidzie — bez tego usługa
                autouzupełniania (np. Google Autofill) potrafi sama wypełnić to pole (np. zapisanym
                adresem URL), co blokowało rejestrację KAŻDEMU realnemu użytkownikowi (honeypot
                "wykrywał bota" tam, gdzie było tylko autouzupełnianie telefonu). To osobny
                mechanizm od importantForAccessibility (ten dotyczy czytników ekranu, nie autofill). */}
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
    // Poza ekranem i o zerowym rozmiarze — honeypot musi być niewidoczny i niedotykalny dla człowieka.
    honeypot: { position: 'absolute', width: 0, height: 0, overflow: 'hidden', opacity: 0 },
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
