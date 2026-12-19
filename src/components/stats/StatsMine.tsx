import React from 'react';
import { View, Text, StyleSheet, type DimensionValue } from 'react-native';
import Card from '@/components/ui/Card';
import { fonts, radius, type Palette } from '@/constants/app-theme';
import type { MyStats, MatchState } from '@/lib/stats';

export default function StatsMine({ c, isDark, my, current }: { c: Palette; isDark: boolean; my: MyStats | null; current: boolean }) {
  // Brak danych zalogowanego gracza
  if (!my) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={[styles.emptyText, { color: c.ink3 }]}>Brak danych zalogowanego gracza.</Text>
      </View>
    );
  }

  // Helper do renderowania kafelka statystyki
  const renderTile = (label: string, value: string | number) => (
    <View style={styles.tile}>
      <Text style={[styles.tileLabel, { color: c.ink3 }]}>{label}</Text>
      <Text style={[styles.tileValue, { color: c.ink }]}>{value}</Text>
    </View>
  );

  // Helper do renderowania sekcji z dwiema kolumnami
  const renderRow = (leftLabel: string, leftVal: string | number, rightLabel: string, rightVal: string | number) => (
    <View style={styles.row}>
      <View style={styles.col}>
        <Text style={[styles.tileLabel, { color: c.ink3 }]}>{leftLabel}</Text>
        <Text style={[styles.tileValue, { color: c.ink }]}>{leftVal}</Text>
      </View>
      <View style={styles.col}>
        <Text style={[styles.tileLabel, { color: c.ink3 }]}>{rightLabel}</Text>
        <Text style={[styles.tileValue, { color: c.ink }]}>{rightVal}</Text>
      </View>
    </View>
  );

  // Renderowanie kafelków 2x2
  const tiles = (
    <View style={styles.grid}>
      {renderTile('Mecze', my.matches)}
      {renderTile('Frekwencja', my.pct == null ? '—' : `${my.pct}%`)}
      {renderTile('MVP', my.mvp)}
      {renderTile('Opłacone', `${my.paid}/${my.matches}`)}
    </View>
  );

  // Renderowanie legendy kalendarza
  const legendItems: { state: MatchState; label: string }[] = [
    { state: 'in', label: 'obecny' },
    { state: 'out', label: 'nieobecny' },
    { state: 'cx', label: 'odwołany' },
    { state: 'fut', label: 'zaplanowany' },
  ];

  const stateStyle = (s: MatchState): { bg: string; fg: string; border: string; strike: boolean } => {
    if (s === 'in') return { bg: c.accent, fg: c.onAccent, border: c.accent, strike: false };
    if (s === 'out') return { bg: c.lineStrong, fg: c.ink, border: c.lineStrong, strike: false };
    if (s === 'cx') return { bg: 'transparent', fg: c.redInk, border: c.redInk, strike: true };
    return { bg: 'transparent', fg: c.ink3, border: c.ink3, strike: false };
  };

  // Renderowanie kalendarza
  const renderCalendar = () => {
    if (my.calendar.length === 0) {
      return <Text style={[styles.emptyText, { color: c.ink3 }]}>Brak meczów w sezonie.</Text>;
    }

    return (
      <View>
        <View style={styles.calendarContainer}>
          {my.calendar.map((x) => {
            const st = stateStyle(x.state);
            return (
              <View
                key={x.matchId}
                style={[styles.circle, { backgroundColor: st.bg, borderWidth: 1.5, borderColor: st.border }]}
                accessible
                accessibilityLabel={`${x.date}: ${legendItems.find(l => l.state === x.state)?.label}`}
              >
                <Text style={[styles.circleText, { color: st.fg, textDecorationLine: st.strike ? 'line-through' : 'none' }]}>{Number(x.date.slice(8, 10))}</Text>
              </View>
            );
          })}
        </View>
        <View style={styles.legend}>
          {legendItems.map((item) => {
            const st = stateStyle(item.state);
            return (
              <View key={item.state} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: st.bg, borderWidth: 1.5, borderColor: st.border }]} />
                <Text style={[styles.legendText, { color: c.ink2 }]}>{item.label}</Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  // Renderowanie słupków miesięcznych
  const renderMonths = () => {
    if (!current || my.months.length === 0) return null;
    const maxTotal = Math.max(1, ...my.months.map(m => m.total));

    return (
      <View style={styles.monthsContainer}>
        {my.months.map((m) => {
          const height = Math.max(4, Math.round((m.total / maxTotal) * 96));
          const fillHeight: DimensionValue = m.total > 0 ? (`${Math.round((m.mine / m.total) * 100)}%` as `${number}%`) : 0;
          return (
            <View
              key={m.key}
              style={[styles.monthCol, { flex: 1 }]}
              accessible
              accessibilityLabel={`${m.label}: obecność ${m.mine} z ${m.total}`}
            >
              <View style={[styles.barBg, { height, backgroundColor: c.line, justifyContent: 'flex-end', overflow: 'hidden' }]}>
                <View style={[styles.barInner, { height: fillHeight, width: '100%', backgroundColor: c.accent }]} />
              </View>
              <Text style={[styles.monthLabel, { color: c.ink3 }]}>{m.label}</Text>
              <Text style={[styles.monthSub, { color: c.ink2 }]}>{`${m.mine}/${m.total}`}</Text>
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <View>
      {/* Kafelki 2x2 */}
      <Card c={c} isDark={isDark}>
        <View style={styles.grid}>
          {renderTile('Mecze', my.matches)}
          {renderTile('Frekwencja', my.pct == null ? '—' : `${my.pct}%`)}
          {renderTile('MVP', my.mvp)}
          {renderTile('Opłacone', `${my.paid}/${my.matches}`)}
        </View>
        {my.place && (
          <Text style={[styles.placeText, { color: c.ink2, marginTop: 8 }]}>
            Miejsce w rankingu: {my.place}
          </Text>
        )}
      </Card>

      {/* Seria */}
      <View style={styles.section}>
        <Card c={c} isDark={isDark}>
          {renderRow('Aktualna seria', my.streak, 'Rekord sezonu', my.record)}
          <Text style={[styles.caption, { color: c.ink3, marginTop: 8 }]}>
            Kolejne mecze z obecnością, odwołane pomijane.
          </Text>
        </Card>
      </View>

      {/* Obecność w miesiącach */}
      {renderMonths()}

      {/* Mecze sezonu */}
      <View style={styles.section}>
        <Card c={c} isDark={isDark}>
          <Text style={[styles.header, { color: c.ink }]}>{'Mecze sezonu'}</Text>
          {renderCalendar()}
        </Card>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyContainer: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 14,
    textAlign: 'center',
  },
  section: {
    marginTop: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  tile: {
    width: '48%',
    marginBottom: 10,
  },
  tileLabel: {
    fontFamily: fonts.sans,
    fontSize: 12,
  },
  tileValue: {
    fontFamily: fonts.sansBold,
    fontSize: 22,
  },
  placeText: {
    fontFamily: fonts.sans,
    fontSize: 13,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  col: {
    flex: 1,
  },
  caption: {
    fontFamily: fonts.sans,
    fontSize: 12,
  },
  header: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    marginBottom: 8,
  },
  monthsContainer: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 130,
    gap: 6,
  },
  monthCol: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  barBg: {
    borderRadius: radius.xs,
    width: '70%',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barInner: {
    width: '100%',
  },
  monthLabel: {
    fontFamily: fonts.sans,
    fontSize: 11,
    marginTop: 4,
  },
  monthSub: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
  },
  calendarContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  circle: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleText: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontFamily: fonts.sans,
    fontSize: 12,
  },
});
