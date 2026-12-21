// Animowany przycisk z efektem skalowania i wibracji.
import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, useReducedMotion } from 'react-native-reanimated';
import { Easing, withTiming } from 'react-native-reanimated';
import { tapHaptic } from '@/lib/haptics';
import { motion } from '@/constants/app-theme';

// Tworzy animowaną wersję standardowego Pressable.
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Propsy Pressable rozszerzone o opcje animacji.
type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  disableHaptic?: boolean;
  children?: React.ReactNode;
};

// Komponent przycisku z animacją naciśnięcia i opcjonalną haptiką.
export default function PressableScale({
  style,
  scaleTo = motion.pressScale,
  disableHaptic,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: Props) {
  // Wartość współdzielona do sterowania skalą w czasie rzeczywistym.
  const scale = useSharedValue(1);
  const reduced = useReducedMotion();

  // Oblicza styl animacji na podstawie bieżącej wartości skali.
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      style={[animatedStyle, style]}
      android_ripple={{ color: 'rgba(124,147,255,0.14)' }}
      // Obsługa początku naciśnięcia: animacja zmniejszenia i wibracja.
      onPressIn={(e) => {
        scale.value = reduced ? 1 : withTiming(scaleTo, { duration: motion.pressDuration, easing: Easing.out(Easing.quad) });
        if (!disableHaptic) tapHaptic();
        onPressIn?.(e);
      }}
      // Obsługa końca naciśnięcia: powrót do normalnej wielkości.
      onPressOut={(e) => {
        scale.value = reduced ? 1 : withTiming(1, { duration: motion.pressDuration, easing: Easing.out(Easing.quad) });
        onPressOut?.(e);
      }}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
