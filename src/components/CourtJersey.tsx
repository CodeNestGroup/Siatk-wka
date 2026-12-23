// Renderuje koszulkę zawodnika na boisku z animacjami wejścia.
import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fonts } from '@/constants/app-theme';
import type { Palette } from '@/constants/app-theme';

// Definiuje strukturę danych dla pojedynczego miejsca (seat) na boisku.
export type CourtSeat = {
  n: string;
  kind: 'free' | 'pl' | 'me' | 'res';
  me?: boolean;
  label: string;
  caption?: string;
};

// Komponent wyświetlający koszulkę z numerem i etykietą statusu zawodnika.
export default function CourtJersey(props: {
  c: Palette;
  seat: CourtSeat;
  x: number;
  y: number;
  z: number;
  courtW: number;
  courtH: number;
  fontPx: number;
  jerseyW?: number;
  jerseyH?: number;
  fx?: 'drop' | 'pop';
}) {
  const { c, seat, x, y, z, courtW, courtH, fontPx, fx, jerseyW, jerseyH } = props;
  const w = jerseyW ?? courtW * 0.082;
  const h = jerseyH ?? courtH * 0.1315;
  const left = (x / 100) * courtW - w / 2;
  const top = (y / 100) * courtH - h * 0.9;

  // Inicjuje wartości animacji dla efektów drop i pop w zależności od fx.
  const [startFx] = useState(fx);
  const [startH] = useState(h);
  const [dropY] = useState(() => new Animated.Value(startFx === 'drop' ? -startH * 1.5 : 0));
  const [opacity] = useState(() => new Animated.Value(startFx ? 0 : 1));
  const [scale] = useState(() => new Animated.Value(startFx === 'pop' ? 0.5 : 1));
  useEffect(() => {
    if (!startFx) return;
    Animated.timing(opacity, { toValue: 1, duration: startFx === 'drop' ? 300 : 900, useNativeDriver: true }).start();
    if (startFx === 'drop') {
      Animated.sequence([
        Animated.timing(dropY, { toValue: startH * 0.12, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(dropY, { toValue: -startH * 0.1, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(dropY, { toValue: 0, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start();
    } else {
      Animated.timing(scale, { toValue: 1, duration: 1100, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
    }
  }, [startFx, startH, dropY, opacity, scale]);

  // Oblicza kolory koszulki (wypełnienie i obrys) na podstawie statusu zawodnika.
  const isDark = c.bg === '#0A0F24';
  const isPl = seat.kind === 'pl';
  const isMe = seat.kind === 'me';
  const isRes = seat.kind === 'res';
  const isFree = seat.kind === 'free';

  const jerseyFill = isPl
    ? '#FFFFFF'
    : isMe
    ? '#4DB58B'
    : isRes
    ? c.reserveSolid
    : 'rgba(255,255,255,0.08)';
  const jerseyStroke = isPl
    ? 'rgba(10,18,64,0.3)'
    : isMe
    ? '#2B7F5E'
    : isRes
    ? c.reserveDeep
    : '#FFFFFF';
  const jerseyStrokeOpacity = isFree ? 0.85 : undefined;
  const jerseyStrokeDasharray = isFree ? '1.6 1.4' : undefined;

  // Określa kolor tekstu numeru w zależności od tła i statusu miejsca.
  const textColor = isPl || isMe
    ? '#0E1433'
    : isFree
    ? 'rgba(255,255,255,0.9)'
    : isDark
    ? '#0E1433'
    : '#FFFFFF';

  return (
    <Animated.View
      style={[
        styles.root,
        {
          opacity,
          transform: [{ translateY: dropY }, { scale }],
          position: 'absolute',
          zIndex: z,
          left,
          top,
          width: w,
          height: h,
          overflow: 'visible',
        },
      ]}
      pointerEvents="none"
    >
      {!isFree && (
        <View
          style={[
            styles.shadow,
            {
              left: w * 0.07,
              width: w * 0.86,
              bottom: -h * 0.06,
              height: h * 0.26,
            },
          ]}
        />
      )}

      <Svg width={w} height={h} viewBox="0 0 24 24" style={styles.svg}>
        <Path
          d="M7.5 2.5L3 4.6L1 9L4.6 10.6L5.6 9.4V21.5H18.4V9.4L19.4 10.6L23 9L21 4.6L16.5 2.5C15.7 4.6 14.1 5.5 12 5.5C9.9 5.5 8.3 4.6 7.5 2.5Z"
          fill={jerseyFill}
          stroke={jerseyStroke}
          strokeWidth={0.7}
          strokeLinejoin="round"
          strokeOpacity={jerseyStrokeOpacity}
          strokeDasharray={jerseyStrokeDasharray}
        />
      </Svg>

      <Text
        style={[
          styles.number,
          {
            top: h * 0.57 - fontPx * 0.6,
            fontSize: fontPx,
            lineHeight: fontPx * 1.2,
            color: textColor,
          },
        ]}
      >
        {seat.n}
      </Text>

      {seat.me && (
        <View
          style={[
            styles.tag,
            {
              left: w / 2 - 14,
              top: -16,
            },
          ]}
        >
          <Text
            style={[
              styles.tagText,
              {
                fontSize: 11,
                lineHeight: 14,
              },
            ]}
          >
            Ty
          </Text>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
  },
  shadow: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(6,12,44,0.35)',
  },
  svg: {
    overflow: 'visible',
  },
  number: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: fonts.sansBold,
  },
  tag: {
    position: 'absolute',
    width: 28,
    height: 16,
    borderRadius: 999,
    backgroundColor: '#4DB58B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagText: {
    fontFamily: fonts.sansBold,
    color: '#0E1433',
  },
});
