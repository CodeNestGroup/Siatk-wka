import React from 'react';
import { Text, View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { brand, light, fonts, fontSize, radius, space, type Palette } from '@/constants/app-theme';

export type PillVariant =
  | 'blue'
  | 'amber'
  | 'green'
  | 'red'
  | 'neutral'
  | 'solidAmber'
  | 'solidBlue'
  | 'solidGreen'
  | 'solidGold'
  | 'purple';

type Props = {
  label: string;
  variant?: PillVariant;
  c: Palette;
  style?: StyleProp<ViewStyle>;
};

function colorsFor(variant: PillVariant, c: Palette): { bg: string; fg: string } {
  switch (variant) {
    case 'blue':
      return { bg: 'transparent', fg: c.accent };
    case 'amber':
      return { bg: 'transparent', fg: c.amberInk };
    case 'green':
      return { bg: 'transparent', fg: c.greenInk };
    case 'red':
      return { bg: 'transparent', fg: c.redInk };
    case 'purple':
      return { bg: 'transparent', fg: c.reserveInk };
    case 'neutral':
      return { bg: 'transparent', fg: c.ink2 };
    case 'solidAmber':
      return { bg: brand.accent, fg: light.ink };
    case 'solidGold':
      return { bg: brand.accent, fg: light.ink };
    case 'solidBlue':
      return { bg: c.accent, fg: c.onAccent };
    case 'solidGreen':
      return { bg: brand.success, fg: brand.onPrimary };
    default:
      return { bg: 'transparent', fg: c.ink2 };
  }
}

function isSolid(variant: PillVariant): boolean {
  return variant.startsWith('solid');
}

export default function Pill({ label, variant = 'neutral', c, style }: Props) {
  const { bg, fg } = colorsFor(variant, c);
  const solid = isSolid(variant);

  return (
    <View style={[styles.pill, { backgroundColor: bg }, solid && styles.pillSolid, style]}>
      <Text style={[styles.text, { color: fg }, solid && styles.textSolid]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Wspólny styl kontenera
  pill: {
    alignSelf: 'flex-start',
  },
  // Dodatkowe style dla wariantów solid (wypełniona pigułka)
  pillSolid: {
    borderRadius: radius.pill,
    paddingVertical: space.xs,
    paddingHorizontal: space.md - 2,
  },
  // Wspólny styl tekstu
  text: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSize.body,
  },
  // Dodatkowe style dla tekstu w wariantach solid
  textSolid: {
    fontSize: fontSize.caption,
  },
});
