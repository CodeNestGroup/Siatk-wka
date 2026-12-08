import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, useReducedMotion } from 'react-native-reanimated';
import { Easing, withTiming } from 'react-native-reanimated';
import { tapHaptic } from '@/lib/haptics';
import { motion } from '@/constants/app-theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  /** Wyłącza lekką wibrację dotyku (np. dla kontrolek, które i tak mają własny, mocniejszy sygnał). */
  disableHaptic?: boolean;
  children?: React.ReactNode;
};

// Wspólny "klikalny" element całej aplikacji: skalowanie przy dotyku + jedno miejsce,
// z którego każdy przycisk/kafelek dostaje lekką wibrację (zob. src/lib/haptics.ts).
export default function PressableScale({
  style,
  scaleTo = motion.pressScale,
  disableHaptic,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: Props) {
  const scale = useSharedValue(1);
  const reduced = useReducedMotion();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      style={[animatedStyle, style]}
      android_ripple={{ color: 'rgba(124,147,255,0.14)' }}
      onPressIn={(e) => {
        scale.value = reduced ? 1 : withTiming(scaleTo, { duration: motion.pressDuration, easing: Easing.out(Easing.quad) });
        if (!disableHaptic) tapHaptic();
        onPressIn?.(e);
      }}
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
