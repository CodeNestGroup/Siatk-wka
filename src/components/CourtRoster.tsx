import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Svg, { Path, Defs, LinearGradient, RadialGradient, Stop, Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { fonts } from '@/constants/app-theme';
import type { Palette } from '@/constants/app-theme';
import CourtJersey, { type CourtSeat } from './CourtJersey';
import CourtBench from './CourtBench';

export type { CourtSeat };

export default function CourtRoster(props: {
  c: Palette;
  width: number;
  seats: CourtSeat[];
  bench: CourtSeat[];
  summary: string;
  showCoreLegend: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  fx?: { type: 'in' | 'out'; at: number } | null;
}) {
  const { c, width, seats, bench, summary, showCoreLegend, onPress, accessibilityLabel, fx } = props;
  const H = Math.round(width * 1.18);
  const fontPx = Math.max(10, Math.round(width * 0.032));

  // Indeks mojego miejsca (0..11); pamiętamy ostatni, żeby po wypisie
  // wiedzieć, które miejsce się zwolniło.
  const meIdx = seats.findIndex((x) => x.me || x.kind === 'me');
  const curMe = meIdx >= 0 ? meIdx : -1;
  const lastMe = React.useRef(-1);
  React.useEffect(() => {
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

  // Obliczanie pozycji dla N miejsc
  const N = seats.length;
  const farCount = Math.ceil(N / 2);
  const nearCount = N - farCount;

  // Definicje rzędów dla każdej połowy
  const getRowsForCount = (count: number) => {
    if (count <= 3) return [{ y: count === 1 ? 22 : 13, inset: count === 1 ? 16 : 18, scale: count === 1 ? 0.85 : 0.82 }];
    // Dwa rzędy
    const topY = count === 4 ? 13 : 32;
    const topInset = count === 4 ? 18 : 14;
    const topScale = count === 4 ? 0.82 : 0.88;
    const bottomY = count === 4 ? 32 : 13; // W spec: górna połowa dwa rzędy [13, 32]
    const bottomInset = count === 4 ? 14 : 18;
    const bottomScale = count === 4 ? 0.88 : 0.82;
    
    // Poprawka zgodnie ze spec:
    // górna połowa dwa rzędy [13, 32] -> y=13 (inset 18, scale 0.82), y=32 (inset 14, scale 0.88)
    // dolna połowa dwa rzędy [58, 80] -> y=58 (inset 10, scale 0.95), y=80 (inset 6, scale 1.0)
    
    if (count === 4) {
      return [
        { y: 13, inset: 18, scale: 0.82 },
        { y: 32, inset: 14, scale: 0.88 },
      ];
    }
    if (count === 5) {
      return [
        { y: 13, inset: 18, scale: 0.82 },
        { y: 32, inset: 14, scale: 0.88 },
      ];
    }
    // Dla 6 miejsc: 3 i 3
    return [
      { y: 13, inset: 18, scale: 0.82 },
      { y: 32, inset: 14, scale: 0.88 },
    ];
  };

  // Dla dolnej połowy musimy przesunąć Y o 45% (siatka jest na 50%, ale rzędy są przesunięte)
  // Spec: dolna połowa dwa rzędy [58, 80], jeden rząd [69]
  const getNearRows = (count: number) => {
    if (count <= 3) return [{ y: count === 1 ? 69 : 58, inset: count === 1 ? 8 : 10, scale: count === 1 ? 0.97 : 0.95 }];
    if (count === 4) {
      return [
        { y: 58, inset: 10, scale: 0.95 },
        { y: 80, inset: 6, scale: 1.0 },
      ];
    }
    if (count === 5) {
      return [
        { y: 58, inset: 10, scale: 0.95 },
        { y: 80, inset: 6, scale: 1.0 },
      ];
    }
    return [
      { y: 58, inset: 10, scale: 0.95 },
      { y: 80, inset: 6, scale: 1.0 },
    ];
  };

  const farRows = getRowsForCount(farCount);
  const nearRows = getNearRows(nearCount);

  // Renderowanie etykiety pod koszulką
  const renderLabel = (seat: CourtSeat, slotW: number, centerX: number, centerY: number, jH: number, z: number) => {
    const isFree = seat.kind === 'free';
    const isMe = seat.kind === 'me';
    
    return (
      <View
        style={{
          position: 'absolute',
          left: centerX - slotW / 2 + 2,
          width: slotW - 4,
          top: centerY + jH * 0.18,
          alignItems: 'center',
          zIndex: z + 1,
        }}
        importantForAccessibility="no"
      >
        {isFree ? (
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            allowFontScaling={false}
            style={{
              fontFamily: fonts.sansMedium,
              fontSize: Math.max(10, Math.min(12, Math.round(width * 0.032))),
              color: 'rgba(255,255,255,0.85)',
            }}
          >
            Wolne
          </Text>
        ) : (
          <View
            style={{
              backgroundColor: 'rgba(10,15,36,0.78)',
              borderRadius: 6,
              paddingHorizontal: 5,
              paddingVertical: 1,
              maxWidth: '100%',
            }}
          >
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              allowFontScaling={false}
              style={{
                fontFamily: fonts.sansMedium,
                fontSize: Math.max(10, Math.min(12, Math.round(width * 0.032))),
                color: isMe ? '#B9F5DA' : '#FFFFFF',
              }}
            >
              {seat.caption}
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={{ width }}>
      {/* Podsumowanie nad boiskiem */}
      <Text
        style={{
          fontFamily: fonts.sansMedium,
          fontSize: 14,
          color: c.ink,
          textAlign: 'center',
          marginBottom: 8,
        }}
      >
        {summary}
      </Text>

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
        accessibilityHint="Otwiera tabelę zawodników"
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

        {/* Jerseys - Far Side (Upper Half) */}
        {farRows.map((row, rIdx) => {
          const countInRow = rIdx === 0 ? Math.min(farCount, 3) : farCount - 3;
          // Jeśli tylko jeden rząd, to countInRow = farCount
          const actualCount = farCount <= 3 ? farCount : (rIdx === 0 ? 3 : farCount - 3);
          const slotW = (width * (1 - 2 * row.inset / 100)) / actualCount;
          
          return Array.from({ length: actualCount }).map((_, k) => {
            const seatIdx = rIdx === 0 ? k : k + 3;
            if (seatIdx >= farCount) return null;
            const seat = seats[seatIdx];
            const centerX = (width * row.inset / 100) + slotW * (k + 0.5);
            const centerY = (row.y / 100) * H;
            const jerseyScale = row.scale;
            const jW = base * jerseyScale;
            const jH = jW * 1.1;
            const z = 100 + rIdx * 100 + k;

            return (
              <React.Fragment key={`far-${seatIdx}`}>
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
                  fx={fxFor(seat, seatIdx)}
                />
                {renderLabel(seat, slotW, centerX, centerY, jH, z)}
              </React.Fragment>
            );
          });
        })}

        {/* Jerseys - Near Side (Lower Half) */}
        {nearRows.map((row, rIdx) => {
          const countInRow = rIdx === 0 ? Math.min(nearCount, 3) : nearCount - 3;
          const actualCount = nearCount <= 3 ? nearCount : (rIdx === 0 ? 3 : nearCount - 3);
          const slotW = (width * (1 - 2 * row.inset / 100)) / actualCount;
          
          return Array.from({ length: actualCount }).map((_, k) => {
            const seatIdx = farCount + (rIdx === 0 ? k : k + 3);
            if (seatIdx >= N) return null;
            const seat = seats[seatIdx];
            const centerX = (width * row.inset / 100) + slotW * (k + 0.5);
            const centerY = (row.y / 100) * H;
            const jerseyScale = row.scale;
            const jW = base * jerseyScale;
            const jH = jW * 1.1;
            const z = 600 + rIdx * 100 + k;

            return (
              <React.Fragment key={`near-${seatIdx}`}>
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
                  fx={fxFor(seat, seatIdx)}
                />
                {renderLabel(seat, slotW, centerX, centerY, jH, z)}
              </React.Fragment>
            );
          });
        })}
      </Pressable>

      {/* ŁAWKA */}
      <CourtBench c={c} width={width} bench={bench} />

      {/* LEGENDA */}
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
        {showCoreLegend && (
          <View style={styles.legendItem}>
            <View style={[styles.swatch, { width: 8, height: 8, borderRadius: 4, backgroundColor: c.priInk }]} />
            <Text style={[styles.legendText, { color: c.ink3 }]}>Stały skład</Text>
          </View>
        )}
        <View style={styles.legendItem}>
          <Ionicons name="checkmark-circle-outline" size={14} color={c.greenInk} />
          <Text style={[styles.legendText, { color: c.ink3 }]}>Opłacone</Text>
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
