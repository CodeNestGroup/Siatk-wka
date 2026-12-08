import React from 'react';
import { Text, View, StyleSheet, ActivityIndicator, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PressableScale from './PressableScale';
import { radius, space, touch, fonts, fontSize, type Palette } from '@/constants/app-theme';

type Props = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  c: Palette;
  style?: StyleProp<ViewStyle>;
  icon?: keyof typeof Ionicons.glyphMap;
};

export default function DangerButton({
  label,
  onPress,
  disabled,
  loading,
  c,
  style,
  icon = 'log-out-outline',
}: Props) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading) }}
      style={[
        styles.btn,
        { backgroundColor: 'transparent', borderColor: c.redInk },
        (disabled || loading) && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.redInk} />
      ) : (
        <View style={styles.row}>
          <Ionicons name={icon} size={18} color={c.redInk} />
          <Text style={[styles.text, { color: c.redInk }]}>{label}</Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.pill,
    borderWidth: 1.5,
    minHeight: touch.min + 2,
    paddingHorizontal: space.xl - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.45 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2 },
  text: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.button },
});
