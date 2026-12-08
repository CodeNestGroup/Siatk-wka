import React from 'react';
import { Text, StyleSheet, ActivityIndicator, type StyleProp, type ViewStyle } from 'react-native';
import PressableScale from './PressableScale';
import { brand, fonts, fontSize, radius, space, type Palette } from '@/constants/app-theme';

type Props = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  c?: Palette;
};

export default function PrimaryButton({ label, onPress, disabled, loading, style, c }: Props) {
  // Ustalanie kolorów na podstawie opcjonalnego propa c lub domyślnego brand
  const backgroundColor = c ? c.accent : brand.primary;
  const textColor = c ? c.onAccent : brand.onPrimary;

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading) }}
      style={[styles.btn, { backgroundColor }, (disabled || loading) && styles.disabled, style]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.text, { color: textColor }]}>{label}</Text>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  btn: {
    // Kształt pigułki
    borderRadius: radius.pill,
    minHeight: 46,
    paddingHorizontal: space.xl - 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    // Usunięto PRIMARY_SHADOW, shadow, paddingVertical
  },
  disabled: {
    opacity: 0.4,
  },
  text: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSize.button,
    // Usunięto fontWeight
  },
});
