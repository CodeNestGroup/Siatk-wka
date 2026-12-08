import React from 'react';
import { Text, View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import PressableScale from './PressableScale';
import { fonts, fontSize, radius, space, touch, type Palette } from '@/constants/app-theme';

type Props = {
  label: string;
  active?: boolean;
  onPress?: () => void;
  c: Palette;
  dot?: string;
  style?: StyleProp<ViewStyle>;
};

export default function Chip({ label, active, onPress, c, dot, style }: Props) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[
        styles.chip,
        {
          backgroundColor: active ? c.accent : c.card,
          borderColor: active ? c.accent : c.lineStrong,
        },
        style,
      ]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <Text style={[styles.text, { color: active ? c.onAccent : c.ink2 }]} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: touch.min,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  text: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSize.body,
  },
});
