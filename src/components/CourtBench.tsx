import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Ellipse } from 'react-native-svg';
import { fonts, type Palette } from '@/constants/app-theme';
import CourtJersey, { type CourtSeat } from './CourtJersey';

export default function CourtBench({ c, width, bench }: { c: Palette; width: number; bench: CourtSeat[] }) {
  // Podział ławki na rzędy po 6 osób
  const rows: CourtSeat[][] = bench.length ? [] : [[]];
  if (bench.length) {
    for (let i = 0; i < bench.length; i += 6) rows.push(bench.slice(i, i + 6));
  }

  const benchH = Math.round(width * 0.2);
  const rowH = benchH + 32;

  return (
    <View accessible accessibilityLabel="Ławka rezerwowych">
      <Text
        style={{
          fontFamily: fonts.sansMedium,
          fontSize: 12,
          color: c.ink2,
          textAlign: 'center',
          marginTop: 14,
          marginBottom: 2,
        }}
      >
        Ławka rezerwowych
      </Text>

      {rows.map((row, index) => {
        const m = row.length;
        const slotW = (width * 0.84) / Math.max(m, 4);
        const startX = (width - slotW * m) / 2;

        return (
          <View
            key={index}
            style={{ width, height: rowH, marginTop: 4 }}
            accessible
            accessibilityLabel={
              row.length ? `Ławka rezerwowych: ${row.map(s => s.label).join(', ')}` : 'Ławka rezerwowych: pusta'
            }
          >
            {/* Rysunek ławki */}
            <Svg
              width={width}
              height={benchH}
              viewBox="0 0 300 60"
              preserveAspectRatio="none"
              style={{ position: 'absolute', left: 0, top: 8 }}
            >
              <Defs>
                <LinearGradient id={`bg${index}`} x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor={c.courtA} />
                  <Stop offset="1" stopColor={c.courtB} />
                </LinearGradient>
              </Defs>
              {/* Cień pod ławką */}
              <Ellipse cx="150" cy="57" rx="140" ry="3" fill="rgba(6,12,44,0.14)" />
              {/* Nogi */}
              <Path d="M30 46H40V58H30Z" fill={c.courtFront} />
              <Path d="M260 46H270V58H260Z" fill={c.courtFront} />
              {/* Góra ławki */}
              <Path d="M24 12L276 12L292 36L8 36Z" fill={c.courtTop} />
              {/* Siedzisko z gradientem */}
              <Path d="M34 16L266 16L279 32L21 32Z" fill={`url(#bg${index})`} />
              {/* Obrys siedziska */}
              <Path d="M34 16L266 16L279 32L21 32Z" fill="none" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={1} />
              {/* Przednia ścianka */}
              <Path d="M8 36L292 36L292 46L8 46Z" fill={c.courtFront} />
            </Svg>

            {/* Koszulki i podpisy */}
            <View style={{ position: 'absolute', left: 0, top: 8, width, height: benchH }} pointerEvents="none">
              {row.map((seat, k) => {
                const centerX = startX + slotW * (k + 0.5);
                return (
                  <React.Fragment key={k}>
                    <CourtJersey
                      c={c}
                      seat={seat}
                      x={(centerX / width) * 100}
                      y={50}
                      z={10 + k}
                      courtW={width}
                      courtH={benchH}
                      fontPx={12}
                      jerseyW={38}
                      jerseyH={42}
                    />
                    <View
                      style={{
                        position: 'absolute',
                        left: centerX - slotW / 2 + 2,
                        width: slotW - 4,
                        top: benchH + 10,
                        alignItems: 'center',
                      }}
                    importantForAccessibility="no"
                  >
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
                          fontSize: 11,
                          color: seat.me ? '#B9F5DA' : '#FFFFFF',
                        }}
                      >
                        {seat.caption ?? seat.n}
                      </Text>
                    </View>
                  </View>
                </React.Fragment>
              );
            })}
            </View>
          </View>
        );
      })}
    </View>
  );
}
