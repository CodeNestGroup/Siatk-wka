// Komponent wyświetlający ranking zawodników z podium i tabelą.
import { View, Text, StyleSheet } from 'react-native';

import Card from '@/components/ui/Card';
import StatsPodium from './StatsPodium';
import { fonts, radius } from '@/constants/app-theme';
import type { Palette } from '@/constants/app-theme';
import type { RankRow } from '@/lib/stats';

// Główny komponent statystyk przyjmujący dane rankingu i motyw.
export default function StatsRanking({ c, isDark, ranking, played, meId }: { c: Palette; isDark: boolean; ranking: RankRow[]; played: number; meId: string | null }) {
  // Wyświetla komunikat braku danych przy pustym rankingu.
  if (ranking.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={[styles.emptyText, { color: c.ink3 }]}>Brak danych w tym sezonie.</Text>
      </View>
    );
  }

  // Generuje listę wierszy tabeli z danymi każdego zawodnika.
  const listItems = ranking.map((r, i) => {
    const isMe = r.id === meId;
    const pct = r.pct ?? 0;
    const isEven = i % 2 === 0;
    
    const rowBg = isMe ? c.tintB : (isEven ? c.card2 : 'transparent');
    const positionColor = r.position != null ? c.priInk : c.ink3;
    const mvpColor = r.mvp > 0 ? c.priInk : c.ink3;
    const mvpText = r.mvp > 0 ? `★${r.mvp}` : '—';
    const positionText = r.position != null ? `#${r.position}` : '—';

    // Tworzy opis tekstowy dla dostępności ekranu czytnika.
    const rowLabel = `${i + 1}. miejsce, ${r.name}${r.position != null ? `, stały skład numer ${r.position}` : ''}, meczów ${r.matches}, udział ${pct} procent, MVP ${r.mvp}`;

    return (
      <View
        key={r.id}
        style={[
          styles.row,
          { borderBottomColor: c.line, backgroundColor: rowBg }
        ]}
        accessibilityLabel={rowLabel}
      >
        <Text style={[styles.cell, styles.numCol, { color: c.ink2 }]}>{i + 1}</Text>

        <Text style={[styles.cell, styles.nameCol, { color: c.ink }]} numberOfLines={1}>
          {r.name}
        </Text>

        <Text style={[styles.cell, styles.statsCol, { color: positionColor }]}>{positionText}</Text>

        <Text style={[styles.cell, styles.statsCol, { color: c.ink }]}>{r.matches}</Text>

        <Text style={[styles.cell, styles.statsCol, { color: c.ink2 }]}>{pct}%</Text>

        <Text style={[styles.cell, styles.statsCol, { color: mvpColor }]}>{mvpText}</Text>
      </View>
    );
  });

  // Renderuje sekcję podium oraz tabelę szczegółowych statystyk.
  return (
    <View>
      <StatsPodium c={c} isDark={isDark} top={ranking} played={played} meId={meId} />
      <Text style={[styles.headerText, { color: c.ink3 }]}>
        Rozegrane mecze w sezonie: {played}
      </Text>
      <Card c={c} isDark={isDark} style={styles.tableCard}>
        <View style={[styles.headerRow, { backgroundColor: c.card2 }]}>
          <Text style={[styles.headerCell, styles.numCol]}>#</Text>
          <Text style={[styles.headerCell, styles.nameCol]}>Zawodnik</Text>
          <Text style={[styles.headerCell, styles.statsCol]}>Stały</Text>
          <Text style={[styles.headerCell, styles.statsCol]}>Mecze</Text>
          <Text style={[styles.headerCell, styles.statsCol]}>%</Text>
          <Text style={[styles.headerCell, styles.statsCol]}>MVP</Text>
        </View>
        {listItems}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  podiumContainer: {
    marginTop: 20,
  },
  podiumCard: {
    paddingTop: 28,
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  podiumCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  trophyIcon: {
    marginBottom: 4,
  },
  medal: {
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: '#fff',
  },
  medalText: {
    fontFamily: fonts.sansBold,
    fontSize: 16,
  },
  podiumName: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    marginTop: 6,
    maxWidth: '95%',
    textAlign: 'center',
  },
  podiumStats: {
    fontFamily: fonts.sans,
    fontSize: 11,
    marginBottom: 8,
  },
  podiumBar: {
    width: '88%',
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    borderTopWidth: 4,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  podiumPlace: {
    fontFamily: fonts.display,
    fontSize: 30,
  },
  podiumFloor: {
    height: 1,
    marginTop: 4,
  },
  headerText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    marginTop: 16,
    marginBottom: 8,
  },
  tableCard: {
    padding: 0,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    minHeight: 36,
    alignItems: 'center',
  },
  headerCell: {
    fontFamily: fonts.sansBold,
    fontSize: 11,
    color: '#666',
    textTransform: 'uppercase',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  cell: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
  },
  numCol: {
    width: 30,
    textAlign: 'center',
    fontFamily: fonts.sansBold,
    fontSize: 14,
  },
  nameCol: {
    flex: 1,
    textAlign: 'left',
  },
  statsCol: {
    width: 46,
    textAlign: 'center',
  },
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
});
