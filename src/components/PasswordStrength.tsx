import { View, Text, StyleSheet } from 'react-native';
import { fonts, fontSize, type Palette } from '@/constants/app-theme';
import { passwordChecks, PASSWORD_LABELS } from '@/lib/validation';

// Komponent renderuje wizualizację siły hasła na podstawie spełnionych kryteriów.
export default function PasswordStrength({ c, password }: { c: Palette; password: string }) {
  // Wywołanie walidatora zwraca tablicę logiczną wskazującą na spełnione kryteria.
  const checks = passwordChecks(password);
  // Obliczenie liczby spełnionych wymogów do wyświetlenia w etykiecie dostępności.
  const done = checks.filter(Boolean).length;
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`Siła hasła: spełnione ${done} z 4 wymagań. Wymagania: ${PASSWORD_LABELS.join(', ')}.`}
    >
      <View style={styles.bars}>
        {/* Mapowanie tablicy wyników walidacji na paski postępu z odpowiednim kolorem tła. */}
        {checks.map((ok, i) => (
          <View key={i} style={[styles.bar, { backgroundColor: ok ? c.greenInk : c.lineStrong }]} />
        ))}
      </View>
      <Text style={[styles.hint, { color: c.ink3 }]}>Wymagane: {PASSWORD_LABELS.join(', ')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8 },
  bars: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  hint: { marginTop: 6, fontFamily: fonts.sans, fontSize: fontSize.caption, lineHeight: 17 },
});
