import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Svg, { Path, Defs, LinearGradient, RadialGradient, Stop, Rect } from 'react-native-svg';
import { fonts } from '@/constants/app-theme';
import type { Palette } from '@/constants/app-theme';
import CourtJersey, { type CourtSeat } from './CourtJersey';

export type { CourtSeat };

export default function CourtRoster(props: {
  c: Palette;
  width: number;
  seats: CourtSeat[];
  onPress: () => void;
  accessibilityLabel: string;
  fx?: { type: 'in' | 'out'; at: number } | null;
}) {
  const { c, width, seats, onPress, accessibilityLabel, fx } = props;
  const H = Math.round(width * 1.18);
  const fontPx = Math.max(10, Math.round(width * 0.032));

  // Indeks mojego miejsca (0..11); pamiętamy ostatni, żeby po wypisie
  // wiedzieć, które miejsce się zwolniło.
  const meIdx = seats.findIndex((x) => x.me || x.kind === 'me');
  const curMe = meIdx >= 0 ? meIdx : -1;
  const lastMe = useRef(-1);
  useEffect(() => {
    if (curMe >= 0) lastMe.current = curMe;
  }, [curMe]);

  const fxFor = (seat: CourtSeat, idx: number): 'drop' | 'pop' | undefined => {
    if (!fx) return undefined;
    if (fx.type === 'in' && (seat.me || seat.kind === 'me')) return 'drop';
    if (fx.type === 'out' && seat.kind === 'free' && idx === lastMe.current) return 'pop';
    return undefined;
  };

  // Ustawienia rzędów: środek Y (%), wcięcie boku (%), skala koszulki
  const rows = [
    { y: 13, inset: 18, scale: 0.82 },
    { y: 32, inset: 14, scale: 0.88 },
    { y: 58, inset: 10, scale: 0.95 },
    { y: 80, inset: 6, scale: 1.0 },
  ];

  // Rozmiar koszulki
  const base = Math.min(46, Math.max(30, width * 0.115));
  const jerseyW = base * rows[3].scale; // skala bazowa dla fontu
  const jerseyH = jerseyW * 1.1;

  return (
    <View style={{ width }}>
      {/* Glow */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: H * 0.04,
          width: width * 0.98,
          height: H * 0.78,
          pointerEvents: 'none',
        }}
      >
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={c.courtGlow} />
              <Stop offset="1" stopColor={c.courtGlow} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#glow)" />
        </Svg>
      </View>

      {/* Main Court Area */}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="Otwiera pełną listę zawodników"
        style={{ width, height: H }}
      >
        {/* Court SVG */}
        <Svg width={width} height={H} viewBox="0 0 300 354">
          <Defs>
            <LinearGradient id="cg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={c.courtA} />
              <Stop offset="1" stopColor={c.courtB} />
            </LinearGradient>
          </Defs>
          {/* Court Base */}
          <Path d="M45 10 L255 10 L292 330 L8 330 Z" fill={c.courtTop} />
          <Path d="M8 330 L292 330 L292 342 L8 342 Z" fill={c.courtFront} />
          {/* Court Play Area */}
          <Path d="M62 24 L238 24 L268 316 L32 316 Z" fill="url(#cg)" />
          {/* Court Lines */}
          <Path d="M62 24 L238 24 L268 316 L32 316 Z" fill="none" stroke="#FFFFFF" strokeWidth={1.4} strokeLinejoin="round" />
          {/* 3m Lines */}
          <Path d="M53 112 L247 112" fill="none" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={1} />
          <Path d="M43 214 L257 214" fill="none" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={1} />
        </Svg>

        {/* Net */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width,
            height: H,
            zIndex: 480,
          }}
        >
          <Svg width={width} height={H} viewBox="0 0 300 354">
            {/* Mesh */}
            <Path d="M30 148 L270 148 L270 162 L30 162 Z" fill="#FFFFFF" opacity={0.2} />
            {/* Vertical Mesh Lines */}
            {Array.from({ length: 20 }).map((_, i) => {
              const x = 36 + i * 12;
              return (
                <Path
                  key={`mesh-${i}`}
                  d={`M${x} 148 L${x} 162`}
                  fill="none"
                  stroke={c.netMesh}
                  strokeWidth={1}
                />
              );
            })}
            {/* Top Tape */}
            <Path d="M30 148 L270 148" fill="none" stroke="#FFFFFF" strokeWidth={2} />
            {/* Posts */}
            <Path d="M30 140 L30 176" fill="none" stroke={c.netPost} strokeWidth={2.2} strokeLinecap="round" />
            <Path d="M270 140 L270 176" fill="none" stroke={c.netPost} strokeWidth={2.2} strokeLinecap="round" />
          </Svg>
        </View>

        {/* Jerseys */}
        {seats.map((seat, k) => {
          const rowIdx = Math.floor(k / 3);
          const colIdx = k % 3;
          const row = rows[rowIdx];
          const slotW = (width * (1 - 2 * row.inset / 100)) / 3;
          const centerX = (width * row.inset / 100) + slotW * (colIdx + 0.5);
          const centerY = (row.y / 100) * H;
          const jerseyScale = row.scale;
          const jW = base * jerseyScale;
          const jH = jW * 1.1;
          const z = rowIdx < 2 ? 100 + rowIdx * 100 + colIdx : 600 + rowIdx * 100 + colIdx;

          return (
            <React.Fragment key={k}>
              <CourtJersey
                c={c}
                seat={seat}
                x={(centerX / width) * 100}
                y={row.y}
                z={z}
                courtW={width}
                courtH={H}
                fontPx={Math.max(10, Math.round(jW * 0.34))}
                jerseyW={jW}
                jerseyH={jH}
                fx={fxFor(seat, k)}
              />
              {/* Caption */}
              {seat.kind !== 'free' && seat.caption ? (
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  allowFontScaling={false}
                  style={{
                    position: 'absolute',
                    left: centerX - slotW / 2 + 2,
                    width: slotW - 4,
                    top: centerY + jH * 0.18,
                    textAlign: 'center',
                    fontFamily: fonts.sansMedium,
                    fontSize: Math.max(10, Math.min(12, Math.round(width * 0.032))),
                    color: seat.kind === 'me' ? '#B9F5DA' : '#FFFFFF',
                    textShadowColor: 'rgba(6,12,44,0.6)',
                    textShadowOffset: { width: 0, height: 1 },
                    textShadowRadius: 2,
                    zIndex: z + 1,
                  }}
                  importantForAccessibility="no"
                >
                  {seat.caption}
                </Text>
              ) : seat.kind === 'free' ? (
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  allowFontScaling={false}
                  style={{
                    position: 'absolute',
                    left: centerX - slotW / 2 + 2,
                    width: slotW - 4,
                    top: centerY + jH * 0.18,
                    textAlign: 'center',
                    fontFamily: fonts.sansMedium,
                    fontSize: Math.max(10, Math.min(12, Math.round(width * 0.032))),
                    color: 'rgba(255,255,255,0.75)',
                    zIndex: z + 1,
                  }}
                  importantForAccessibility="no"
                >
                  Wolne
                </Text>
              ) : null}
            </React.Fragment>
          );
        })}
      </Pressable>

      {/* Legend */}
      <View
        style={[
          styles.legend,
          { marginTop: 12 },
        ]}
        accessibilityElementsHidden={true}
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: '#4DB58B' }]} />
          <Text style={[styles.legendText, { color: c.ink3 }]}>Ty</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { borderWidth: 1, borderColor: c.lineStrong, backgroundColor: '#FFFFFF' }]} />
          <Text style={[styles.legendText, { color: c.ink3 }]}>Zajęte miejsce</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.ink3 }]} />
          <Text style={[styles.legendText, { color: c.ink3 }]}>Wolne miejsce</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 16,
    rowGap: 6,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
    marginRight: 7,
  },
  legendText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
});
