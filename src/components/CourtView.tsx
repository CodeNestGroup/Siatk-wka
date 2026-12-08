import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Svg, { Path, Defs, LinearGradient, RadialGradient, Stop, Rect } from 'react-native-svg';
import { fonts } from '@/constants/app-theme';
import type { Palette } from '@/constants/app-theme';
import CourtJersey, { type CourtSeat } from './CourtJersey';

export type { CourtSeat };

const SEATS = [
  [38.9, 21.4], [29.5, 30.1], [20.1, 38.9],
  [48.4, 30.1], [38.9, 38.9], [29.5, 47.6],
  [69.7, 49.9], [60.3, 58.7], [50.9, 67.4],
  [79.2, 58.7], [69.7, 67.4], [60.3, 76.1],
];

const BENCH = [
  [28.9, 79.9], [21.0, 72.6], [13.2, 65.3], [5.3, 58.1],
];

export default function CourtView(props: {
  c: Palette;
  width: number;
  seats: CourtSeat[];
  bench: CourtSeat[];
  onPress: () => void;
  accessibilityLabel: string;
  fx?: { type: 'in' | 'out'; at: number } | null;
}) {
  const { c, width, seats, bench, onPress, accessibilityLabel, fx } = props;
  // Indeks mojego miejsca (0..11 boisko, 12+ ławka); pamiętamy ostatni, żeby po wypisie
  // wiedzieć, które miejsce się zwolniło.
  const meIdx = seats.findIndex((x) => x.me || x.kind === 'me');
  const benchMeIdx = bench.findIndex((x) => x.me);
  const curMe = meIdx >= 0 ? meIdx : benchMeIdx >= 0 ? 12 + benchMeIdx : -1;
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
  const H = width * 232 / 372;
  const fontPx = Math.max(9, Math.round(width * 0.029));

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
        style={{ width, height: H }}
      >
        {/* Court SVG */}
        <Svg width={width} height={H} viewBox="0 0 372 232">
          <Defs>
            <LinearGradient id="cg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={c.courtA} />
              <Stop offset="1" stopColor={c.courtB} />
            </LinearGradient>
          </Defs>
          {/* Court Base */}
          <Path d="M132 8.5L365.8 143.5L237.2 217.8L3.4 82.8Z" fill={c.courtTop} />
          <Path d="M3.4 82.8L237.2 217.8L237.2 225.9L3.4 90.9Z" fill={c.courtFront} />
          <Path d="M365.8 143.5L237.2 217.8L237.2 225.9L365.8 151.6Z" fill={c.courtRight} />
          <Path d="M132 22L342.4 143.5L237.2 204.3L26.8 82.8Z" fill="url(#cg)" />
          {/* Court Lines */}
          <Path d="M202.1 62.5L96.9 123.3M272.3 103L167.1 163.8" fill="none" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={1} />
          <Path d="M132 22L342.4 143.5M342.4 143.5L237.2 204.3M237.2 204.3L26.8 82.8M26.8 82.8L132 22M237.2 82.8L132 143.5" fill="none" stroke="#FFFFFF" strokeWidth={1.4} strokeLinejoin="round" />
          {/* Bench Area */}
          <Path d="M15.1 123.9L127.3 188.7L113.3 196.8L1.1 132Z" fill={c.courtTop} />
          <Path d="M1.1 138.1L113.3 202.9L113.3 196.8L1.1 132Z" fill={c.courtFront} />
          <Path d="M127.3 194.8L113.3 202.9L113.3 196.8L127.3 188.7Z" fill={c.courtRight} />
        </Svg>

        {/* Side A Jerseys */}
        {seats.slice(0, 6).map((seat, k) => (
          <CourtJersey
            key={`${k}-${seat.kind}-${seat.me ? 1 : 0}`}
            fx={fxFor(seat, k)}
            c={c}
            seat={seat}
            x={SEATS[k][0]}
            y={SEATS[k][1]}
            z={Math.round(SEATS[k][1] * 10)}
            courtW={width}
            courtH={H}
            fontPx={fontPx}
          />
        ))}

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
          <Svg width={width} height={H} viewBox="0 0 372 232">
            <Path d="M244.2 59.4L125 128.2L125 114.7L244.2 45.9Z" fill="#FFFFFF" opacity={0.2} />
            <Path d="M237.2 63.4L237.2 49.9M227.9 68.8L227.9 55.3M218.5 74.2L218.5 60.7M209.2 79.6L209.2 66.1M199.8 85L199.8 71.5M190.5 90.4L190.5 76.9M181.1 95.8L181.1 82.3M171.7 101.2L171.7 87.7M162.4 106.6L162.4 93.1M153 112L153 98.5M143.7 117.4L143.7 103.9M134.3 122.8L134.3 109.3M244.2 54.9L125 123.8M244.2 50.4L125 119.2" fill="none" stroke={c.netMesh} strokeWidth={0.6} />
            <Path d="M244.2 78.7L244.2 45.9M125 147.6L125 114.7" fill="none" stroke={c.netPost} strokeWidth={2.2} strokeLinecap="round" />
            <Path d="M244.2 45.9L125 114.7" fill="none" stroke="#FFFFFF" strokeWidth={2} />
          </Svg>
        </View>

        {/* Side B Jerseys */}
        {seats.slice(6, 12).map((seat, k) => (
          <CourtJersey
            key={`${k + 6}-${seat.kind}-${seat.me ? 1 : 0}`}
            fx={fxFor(seat, k + 6)}
            c={c}
            seat={seat}
            x={SEATS[k + 6][0]}
            y={SEATS[k + 6][1]}
            z={Math.round(SEATS[k + 6][1] * 10)}
            courtW={width}
            courtH={H}
            fontPx={fontPx}
          />
        ))}

        {/* Bench Jerseys */}
        {bench.slice(0, 4).map((seat, j) => (
          <CourtJersey
            key={`${j + 12}-${seat.kind}-${seat.me ? 1 : 0}`}
            fx={fxFor(seat, j + 12)}
            c={c}
            seat={seat}
            x={BENCH[j][0]}
            y={BENCH[j][1]}
            z={948 - j}
            courtW={width}
            courtH={H}
            fontPx={fontPx}
          />
        ))}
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
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: c.reserveSolid }]} />
          <Text style={[styles.legendText, { color: c.ink3 }]}>Rezerwa</Text>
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
