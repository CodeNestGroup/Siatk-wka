import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { fonts, fontSize, type Palette } from '@/constants/app-theme';

/** Cztery wymagania hasła — każde spełnione zapala jeden pasek na zielono. */
export function passwordChecks(password: string): boolean[] {
  return [
    password.length >= 8,
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[\W_]/.test(password),
  ];
}

export function isPasswordStrong(password: string): boolean {
  return passwordChecks(password).every(Boolean);
}

const LABELS = ['min. 8 znaków', 'duża litera', 'cyfra', 'znak specjalny'];

export default function PasswordStrength({ c, password }: { c: Palette; password: string }) {
  const checks = passwordChecks(password);
  const done = checks.filter(Boolean).length;
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`Siła hasła: spełnione ${done} z 4 wymagań. Wymagania: ${LABELS.join(', ')}.`}
    >
      <View style={styles.bars}>
        {checks.map((ok, i) => (
          <View key={i} style={[styles.bar, { backgroundColor: ok ? c.greenInk : c.lineStrong }]} />
        ))}
      </View>
      <Text style={[styles.hint, { color: c.ink3 }]}>Wymagane: {LABELS.join(', ')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8 },
  bars: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  hint: { marginTop: 6, fontFamily: fonts.sans, fontSize: fontSize.caption, lineHeight: 17 },
});
