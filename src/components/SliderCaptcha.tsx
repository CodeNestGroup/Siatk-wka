import { useCallback, useState } from 'react';
import { StyleSheet, type AccessibilityActionEvent, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  interpolateColor,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Ionicons } from '@expo/vector-icons';
import { fonts, fontSize, radius, type Palette } from '@/constants/app-theme';
import { successHaptic } from '@/lib/haptics';

// Stałe definiujące wymiary i progi dla suwaka CAPTCHA.
const HANDLE_SIZE = 44;
const TRACK_HEIGHT = 56;
const SUCCESS_THRESHOLD = 0.92;

// Typy właściwości wymagane przez komponent SliderCaptcha.
type Props = {
  onVerified: (verified: boolean) => void;
  c: Palette;
};

// Komponent renderujący interaktywny suwak weryfikacyjny.
export default function SliderCaptcha({ onVerified, c }: Props) {
  const [trackWidth, setTrackWidth] = useState(0);
  const translateX = useSharedValue(0);
  const verified = useSharedValue(false);
  const maxTranslate = useSharedValue(0);

  // Oblicza dostępną szerokość toru przesuwania po jego zlayoutowaniu.
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    setTrackWidth(width);
    maxTranslate.value = Math.max(0, width - HANDLE_SIZE);
  }, [maxTranslate]);

  const [iconVerified, setIconVerified] = useState(false);

  // Obsługuje pomyślne potwierdzenie, generując wibrację i stan.
  const handleVerified = useCallback(() => {
    successHaptic();
    setIconVerified(true);
    onVerified(true);
  }, [onVerified]);

  // Konfiguruje gest przesuwania z ograniczeniami ruchu pionowego.
  const pan = usePanGesture({
    activeOffsetX: [-5, 5],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      if (verified.value) return;
      const next = translateX.value + e.changeX;
      translateX.value = Math.max(0, Math.min(maxTranslate.value, next));
    },
    onDeactivate: () => {
      if (verified.value) return;
      if (maxTranslate.value > 0 && translateX.value >= maxTranslate.value * SUCCESS_THRESHOLD) {
        translateX.value = withTiming(maxTranslate.value, { duration: 150 });
        verified.value = true;
        scheduleOnRN(handleVerified);
      } else {
        translateX.value = withSpring(0, { damping: 16 });
      }
    },
  });

  // Obsługuje akcję dostępności (dwukrotne kliknięcie) do weryfikacji.
  const onAccessibilityAction = useCallback(
    (e: AccessibilityActionEvent) => {
      if (e.nativeEvent.actionName !== 'activate' || verified.value) return;
      translateX.value = withTiming(maxTranslate.value, { duration: 150 });
      verified.value = true;
      handleVerified();
    },
    [handleVerified, maxTranslate, translateX, verified]
  );

  // Animuje pozycję i kolor uchwytu suwaka na podstawie stanu.
  const handleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    backgroundColor: interpolateColor(verified.value ? 1 : 0, [0, 1], [c.accent, c.greenInk]),
  }));

  // Animuje szerokość paska wypełniającego tor przesuwania.
  const fillStyle = useAnimatedStyle(() => ({
    width: translateX.value + HANDLE_SIZE / 2,
    backgroundColor: interpolateColor(verified.value ? 1 : 0, [0, 1], [c.tintG, c.tintG]),
  }));

  // Zmniejsza przezroczystość etykiety w miarę przesuwania uchwytu.
  const labelStyle = useAnimatedStyle(() => ({
    opacity: maxTranslate.value > 0 ? 1 - translateX.value / maxTranslate.value : 1,
  }));

  // Utrzymuje stały kolor obramowania toru podczas animacji.
  const trackAnimatedStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(verified.value ? 1 : 0, [0, 1], [c.lineStrong, c.lineStrong]),
  }));

  return (
    <Animated.View
      style={[styles.track, { backgroundColor: c.sunken }, trackAnimatedStyle]}
      onLayout={onLayout}
      accessible
      accessibilityRole="button"
      accessibilityLabel="Potwierdź, że jesteś człowiekiem"
      accessibilityHint="Stuknij dwukrotnie, aby potwierdzić"
      accessibilityState={{ checked: iconVerified }}
      accessibilityActions={[{ name: 'activate', label: 'Potwierdź' }]}
      onAccessibilityAction={onAccessibilityAction}
    >
      <Animated.View style={[styles.fill, fillStyle]} />
      <Animated.Text style={[styles.label, { color: c.ink2 }, labelStyle]} numberOfLines={2}>
        Przesuń, aby potwierdzić że jesteś człowiekiem
      </Animated.Text>
      {trackWidth > 0 && (
        <GestureDetector gesture={pan}>
          <Animated.View style={[styles.handle, handleStyle]}>
            <Ionicons name={iconVerified ? 'checkmark' : 'chevron-forward'} size={20} color={c.onAccent} />
          </Animated.View>
        </GestureDetector>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: TRACK_HEIGHT,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  label: {
    textAlign: 'left',
    fontFamily: fonts.sans,
    fontSize: fontSize.body,
    lineHeight: 18,
    paddingLeft: HANDLE_SIZE + 16,
    paddingRight: 12,
  },
  handle: {
    position: 'absolute',
    left: 0,
    top: 5,
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
