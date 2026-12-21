// Karta z kolorowym akcentem albo czerwonym obramowaniem ostrzeżenia.
import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { radius, space, type Palette } from '@/constants/app-theme';

// Definicja kolorów akcentu stosowanych do oznaczania kategorii.
export type CardAccent = 'blue' | 'amber' | 'green' | 'red';

// Typy propsów dla karty, w tym kolory motywu i opcjonalne style.
type Props = {
  c: Palette;
  isDark: boolean;
  accent?: CardAccent;
  danger?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

// Mapuje nazwy akcentów na konkretne wartości kolorystyczne z palety.
const getAccentColor = (c: Palette): Record<CardAccent, string> => ({
  blue: c.accent,
  amber: c.amberInk,
  green: c.greenInk,
  red: c.redInk,
});

// Renderuje kontener View z dynamicznymi stylami zależnymi od stanu.
export default function Card({ c, accent, danger, style, children }: Props) {
  const accentColors = getAccentColor(c);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: 'transparent', borderBottomWidth: 1, borderBottomColor: c.line },
        danger
          ? {
              backgroundColor: c.tintR,
              borderWidth: 1,
              borderColor: c.redInk,
              borderRadius: radius.md,
              paddingHorizontal: space.md,
              paddingVertical: space.md,
            }
          : null,
        accent
          ? {
              borderLeftWidth: 4,
              borderLeftColor: accentColors[accent],
              paddingLeft: space.md,
            }
          : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

// Definiuje domyślne style podstawowe dla elementu karty.
const styles = StyleSheet.create({
  card: {
    paddingVertical: space.lg + space.xs,
    paddingHorizontal: 0,
  },
});
