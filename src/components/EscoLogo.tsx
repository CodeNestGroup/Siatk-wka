import { useEffect } from 'react';
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedProps, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path, Circle, Defs, LinearGradient, Stop, ClipPath, G, Rect } from 'react-native-svg';
import type { Palette } from '@/constants/app-theme';

// Definicja ścieżki SVG dla napisu ESCO.
const WORD =
  'M55.55 68.89C51.7 68.69 47.87 68.06 44.36 67.05C42.12 66.4 39.7 65.4 39.7 65.11C39.7 64.87 41.32 57.66 41.39 57.58C41.43 57.53 41.84 57.66 42.3 57.86C45.17 59.07 49.2 60.07 53.25 60.59C59.44 61.38 63.5 60.92 65.3 59.24C65.57 58.99 65.92 58.52 66.07 58.21C66.31 57.72 66.35 57.53 66.35 56.75C66.35 55.61 66.1 55 65.37 54.34C64.34 53.42 62.97 52.93 58.55 51.9C51.06 50.17 48.21 49.27 45.55 47.78C42.67 46.16 41.19 44.5 40.43 42.03C40.18 41.21 40.16 41.03 40.16 39.2C40.15 37.49 40.18 37.15 40.38 36.4C41.18 33.37 43.35 30.94 46.61 29.41C49.02 28.28 51.63 27.71 55.32 27.49C61.17 27.15 67.74 28.36 72.83 30.73C73.59 31.08 73.71 31.16 73.66 31.34C73.63 31.46 73.24 33.17 72.79 35.15C72.33 37.13 71.94 38.78 71.9 38.82C71.87 38.87 71.48 38.76 71.05 38.59C66.72 36.92 62.07 35.8 58.14 35.49C54.97 35.24 52.12 35.7 50.62 36.7C49.56 37.41 49.1 38.27 49.1 39.53C49.1 41.84 50.5 42.58 59.3 44.9C65.09 46.43 67.2 47.12 69.45 48.2C73.01 49.93 74.74 51.92 75.26 54.92C75.5 56.3 75.41 58.71 75.07 60.01C73.39 66.44 66.69 69.48 55.55 68.89ZM102.66 68.9C96.24 68.43 90.83 66.09 86.99 62.13C83.02 58.04 81.11 52.59 81.5 46.44C81.71 43.21 82.44 40.62 83.85 38.1C85.84 34.56 88.67 31.96 92.62 30.05C97.28 27.8 102.78 26.99 108.9 27.66C113.68 28.18 118.27 29.86 122.33 32.58C122.7 32.82 123 33.06 123 33.11C123 33.18 117.81 39.6 117.4 40.04C117.22 40.22 117.19 40.21 116.08 39.51C114.07 38.23 111.59 37.06 109.86 36.56C107.22 35.79 103.7 35.65 100.86 36.2C96.81 36.98 93.84 38.93 91.99 42.03C90.08 45.23 89.9 50.06 91.58 53.53C91.85 54.09 92.28 54.84 92.53 55.19C93.52 56.59 95.3 58.1 96.89 58.89C98.04 59.46 99.85 60.03 101.39 60.3C103.26 60.63 106.32 60.58 108.25 60.19C111.45 59.54 114.43 57.83 116.01 55.72C116.25 55.41 116.47 55.11 116.51 55.07C116.56 55.01 122.82 59.83 123.43 60.39C123.47 60.43 123.3 60.76 123.04 61.11C119.98 65.3 114.82 68.01 108.49 68.74C106.85 68.93 104.14 69.01 102.66 68.9ZM149.75 68.9C144.79 68.53 140.72 67.06 137.02 64.28C129.51 58.63 127.05 47.85 131.29 39.15C133.46 34.71 137.02 31.41 141.95 29.3C146.66 27.27 153.36 26.86 158.84 28.24C161.72 28.97 164.58 30.34 166.92 32.11C167.98 32.91 169.79 34.72 170.59 35.78C173.59 39.75 175.08 44.76 174.71 49.64C174.22 56.23 170.75 62.03 165.27 65.42C163.19 66.72 160.51 67.81 158.09 68.34C155.82 68.84 152.27 69.08 149.75 68.9ZM0.1 48.2L0.1 28L16 28L31.9 28L31.9 32.2L31.9 36.4L20.45 36.4L9 36.4L9 40L9 43.6L20.35 43.6L31.7 43.6L31.7 47.65L31.7 51.7L20.35 51.7L9 51.7L9 55.85L9 60L20.55 60L32.1 60L32.1 64.2L32.1 68.4L16.1 68.4L0.1 68.4L0.1 48.2ZM154.73 60.34C160.53 59.55 164.71 55.71 165.65 50.33C165.84 49.22 165.84 47.16 165.65 46.04C165.22 43.59 164.13 41.5 162.36 39.75C159.95 37.35 156.77 36.1 152.7 35.93C146.73 35.69 141.57 38.34 139.45 42.73C138.53 44.65 138.25 45.94 138.25 48.25C138.25 50.57 138.56 51.95 139.5 53.82C141.94 58.71 147.93 61.27 154.73 60.34Z';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

// Komponent wyświetlający logo z animacją błysku i kolorami motywu.
export default function EscoLogo({ c, width = 104 }: { c: Palette; width?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withRepeat(
        withSequence(
          withDelay(4060, withTiming(1, { duration: 2100, easing: Easing.inOut(Easing.ease) })),
          withDelay(840, withTiming(0, { duration: 0 }))
        ),
        -1
      )
    );
    return () => cancelAnimation(t);
  }, [t]);

  // Pozycja X błysku liczona na wątku UI.
  const shineProps = useAnimatedProps(() => ({ x: interpolate(t.get(), [0, 1], [-55, 235]) }));

  return (
    <Svg width={width} height={(width * 77) / 210} viewBox="-2 -3 210 77" accessibilityLabel="ESCO">
      <Defs>
        <LinearGradient id="escoShine" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={c.wordmarkShine} stopOpacity={0} />
          <Stop offset="0.5" stopColor={c.wordmarkShine} stopOpacity={0.75} />
          <Stop offset="1" stopColor={c.wordmarkShine} stopOpacity={0} />
        </LinearGradient>
        <ClipPath id="escoClip">
          <Path d={WORD} clipRule="evenodd" />
        </ClipPath>
      </Defs>
      <Path d={WORD} fill={c.wordmark} fillRule="evenodd" />
      <G clipPath="url(#escoClip)">
        <AnimatedRect animatedProps={shineProps} y={-5} width={26} height={85} fill="url(#escoShine)" transform="skewX(-18)" />
      </G>
      <Circle cx={182.81} cy={7.23} r={7.28} fill="#005189" />
      <Circle cx={170.91} cy={19.12} r={7.28} fill="#4DB58B" />
      <Circle cx={194.7} cy={19.12} r={7.28} fill="#E3000F" />
      <Circle cx={182.8} cy={31.01} r={7.28} fill="#FFCD00" />
    </Svg>
  );
}
