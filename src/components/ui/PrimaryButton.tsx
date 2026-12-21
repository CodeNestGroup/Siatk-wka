import { Text, StyleSheet, ActivityIndicator, type StyleProp, type ViewStyle } from 'react-native';
import PressableScale from './PressableScale';
import { brand, fonts, fontSize, radius, space, type Palette } from '@/constants/app-theme';

// Definicja propów komponentu przycisku.
type Props = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  c?: Palette;
};

// Główny komponent przycisku z obsługą stanu ładowania i wyłączenia.
export default function PrimaryButton({ label, onPress, disabled, loading, style, c }: Props) {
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

// Style dla przycisku, stanu disabled oraz tekstu.
const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.pill,
    minHeight: 46,
    paddingHorizontal: space.xl - 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
  text: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSize.button,
  },
});
