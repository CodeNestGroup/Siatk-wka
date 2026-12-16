import React, { useEffect } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { brand, fonts, fontSize, motion, radius, space, touch, type Palette } from '@/constants/app-theme';
import { tapHaptic } from '@/lib/haptics';

const EASING = Easing.bezier(0.2, 0.8, 0.2, 1);

export type SegmentOption = { key: string; label: string; icon?: keyof typeof Ionicons.glyphMap };

type Props = {
  options: SegmentOption[];
  activeKey: string;
  onChange: (key: string) => void;
  c: Palette;
  role?: 'button' | 'tab';
};

export default function SegmentButtons({ options, activeKey, onChange, c, role = 'button' }: Props) {
  return (
    <View
      style={[styles.row, { backgroundColor: c.sunken }]}
      accessibilityRole={role === 'tab' ? 'tablist' : undefined}
    >
      {options.map((opt) => (
        <SegmentButton
          key={opt.key}
          label={opt.label}
          icon={opt.icon}
          active={opt.key === activeKey}
          onPress={() => onChange(opt.key)}
          c={c}
          role={role}
        />
      ))}
    </View>
  );
}

function SegmentButton({
  label,
  icon,
  active,
  onPress,
  c,
  role,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  active: boolean;
  onPress: () => void;
  c: Palette;
  role: 'button' | 'tab';
}) {
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(active ? 1 : 0, { duration: motion.enterMin, easing: EASING });
  }, [active, progress]);

  // Animowany styl segmentu: tło i cień
  const animatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [c.sunken, c.card]),
    shadowOpacity: progress.value * 0.1,
    elevation: progress.value,
  }));

  // Animowany kolor tekstu
  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [c.ink2, c.ink]),
  }));

  return (
    <Pressable
      style={styles.flex}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={() => {
        tapHaptic();
        onPress();
      }}
    >
      <Animated.View
        style={[
          styles.btn,
          // Stałe style cienia segmentu
          {
            shadowColor: brand.ticketBase,
            shadowOffset: { width: 0, height: 1 },
            shadowRadius: 2,
          },
          animatedStyle,
        ]}
      >
        <View style={styles.contentRow}>
          {icon && <Ionicons name={icon} size={16} color={active ? c.ink : c.ink2} />}
          <Animated.Text style={[styles.text, textStyle]} numberOfLines={1}>
            {label}
          </Animated.Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Kontener główny: szyna segmentów
  row: {
    flexDirection: 'row',
    gap: 2,
    padding: 3,
    borderRadius: radius.md,
  },
  // Przycisk zewnętrzny (dotykowy)
  flex: {
    flex: 1,
  },
  // Animowany widok segmentu
  btn: {
    borderRadius: radius.md - 3,
    minHeight: touch.min,
    paddingHorizontal: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Wiersz zawartości (ikona + tekst)
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm - 2,
  },
  // Styl tekstu
  text: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSize.button,
  },
});
