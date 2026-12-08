import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, DeviceEventEmitter } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import PressableScale from './PressableScale';
import { brand, dark, fonts, fontSize, motion, radius, shadow, space, touch, type Palette } from '@/constants/app-theme';
import { TOAST_EVENT, type ToastPayload } from '@/lib/toast';

const EASING = Easing.bezier(0.2, 0.8, 0.2, 1);
const DURATION = 5000;

type Props = {
  c: Palette;
  isDark: boolean;
  bottom: number;
};

// Kolejka toastów trzymana w jednym miejscu (ten hook + DeviceEventEmitter) —
// każdy ekran montuje własny ToastHost we właściwej dla siebie pozycji (nad zakładkami / nad kompozytorem).
export default function ToastHost({ c, isDark, bottom }: Props) {
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const progress = useSharedValue(1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(TOAST_EVENT, (payload: ToastPayload) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setToast(payload);
      progress.value = 1;
      progress.value = withTiming(0, { duration: DURATION, easing: EASING });
      timerRef.current = setTimeout(() => setToast(null), DURATION);
    });
    return () => {
      sub.remove();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [progress]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  if (!toast) return null;

  const close = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast(null);
  };

  // Kolor akcentu (sukcesu) zależny od motywu
  const accentColor = isDark ? brand.success : dark.greenInk;

  return (
    <Animated.View
      entering={ZoomIn.duration(motion.toast)}
      style={[styles.wrap, { bottom, backgroundColor: c.tooltipBg }, shadow(isDark).sheet]}
      key={toast.id}
    >
      {/* Ikona bez pudełka */}
      <Ionicons name={(toast.icon as any) ?? 'checkmark-circle'} size={20} color={accentColor} />
      
      {/* Tekst powiadomienia */}
      <Text style={[styles.text, { color: c.tooltipFg }]} numberOfLines={2}>
        {toast.message}
      </Text>
      
      {/* Przycisk zamykania z ikoną */}
      <PressableScale onPress={close} accessibilityLabel="Zamknij powiadomienie" accessibilityRole="button" style={styles.closeContainer}>
        <Ionicons name="close" size={18} color={c.tooltipFg} />
      </PressableScale>
      
      {/* Pasek postępu */}
      <View style={styles.barTrack}>
        <Animated.View style={[styles.barFill, { backgroundColor: accentColor }, barStyle]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Główny kontener toastu
  wrap: {
    left: space.lg,
    right: space.lg,
    borderRadius: radius.md,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 6,
    paddingLeft: space.lg,
    paddingRight: 6,
    overflow: 'hidden',
    zIndex: 50,
    position: 'absolute',
  },
  // Tekst powiadomienia
  text: {
    fontFamily: fonts.sans,
    fontSize: fontSize.bodyLg,
    lineHeight: 22,
    flex: 1,
  },
  // Kontener przycisku zamykania
  closeContainer: {
    width: touch.min,
    height: touch.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.xs,
  },
  // Tło paska postępu
  barTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: 'transparent',
  },
  // Wypełnienie paska postępu
  barFill: {
    height: 3,
  },
});
