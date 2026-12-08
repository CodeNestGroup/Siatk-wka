import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { radius, space, type Palette } from '@/constants/app-theme';

export type CardAccent = 'blue' | 'amber' | 'green' | 'red';

type Props = {
  c: Palette;
  isDark: boolean;
  accent?: CardAccent;
  /** Subtelne czerwone tło + obramowanie — np. dla odwołanego meczu. Celowo stonowane (tintR), nie pełna czerwień. */
  danger?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

// Funkcja zwracająca mapę kolorów akcentów zależną od motywu (palety)
const getAccentColor = (c: Palette): Record<CardAccent, string> => ({
  blue: c.accent,
  amber: c.amberInk,
  green: c.greenInk,
  red: c.redInk,
});

export default function Card({ c, accent, danger, style, children }: Props) {
  // Pobranie koloru akcentu dla aktualnej palety
  const accentColors = getAccentColor(c);

  return (
    <View
      style={[
        styles.card,
        // Bazowy styl: płaski, z linią oddzielającą
        { backgroundColor: 'transparent', borderBottomWidth: 1, borderBottomColor: c.line },
        // Styl dla danger: nadpisuje linię, dodaje ramkę i tło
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
        // Styl dla accent: pionowy pasek po lewej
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

const styles = StyleSheet.create({
  card: {
    // Płaska sekcja: bez zaokrągleń i cienia, tylko odstęp góra/dół
    paddingVertical: space.lg + space.xs,
    paddingHorizontal: 0,
  },
});
