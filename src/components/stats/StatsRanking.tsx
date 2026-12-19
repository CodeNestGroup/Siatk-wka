import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Card from '@/components/ui/Card';
import StatsPodium from './StatsPodium';
import { fonts, radius } from '@/constants/app-theme';
import type { Palette } from '@/constants/app-theme';
import type { RankRow } from '@/lib/stats';
import { courtCaption } from '@/lib/courtCaption';

export default function StatsRanking({ c, isDark, ranking, played, meId }: { c: Palette; isDark: boolean; ranking: RankRow[]; played: number; meId: string | null }) {
  // Pusty ranking
  if (ranking.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={[styles.emptyText, { color: c.ink3 }]}>Brak danych w tym sezonie.</Text>
      </View>
    );
  }

  // Renderowanie tabeli
  const listItems = ranking.map((r, i) => {
    const isMe = r.id === meId;
    const pct = r.pct ?? 0;
    const isEven = i % 2 === 0;
    
    // Tło wiersza
    const rowBg = isMe ? c.tintB : (isEven ? c.card2 : 'transparent');
    // Kolor "Stały"
    const positionColor = r.position != null ? c.priInk : c.ink3;
    // Kolor MVP
    const mvpColor = r.mvp > 0 ? c.priInk : c.ink3;
    // Tekst MVP
    const mvpText = r.mvp > 0 ? `★${r.mvp}` : '—';
    // Tekst Stały
    const positionText = r.position != null ? `#${r.position}` : '—';

    // Etykieta accessibility dla wiersza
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
        {/* Miejsce */}
        <Text style={[styles.cell, styles.numCol, { color: c.ink2 }]}>{i + 1}</Text>

        {/* Zawodnik */}
        <Text style={[styles.cell, styles.nameCol, { color: c.ink }]} numberOfLines={1}>
          {r.name}
        </Text>

        {/* Stały */}
        <Text style={[styles.cell, styles.statsCol, { color: positionColor }]}>{positionText}</Text>

        {/* Mecze */}
        <Text style={[styles.cell, styles.statsCol, { color: c.ink }]}>{r.matches}</Text>

        {/* % */}
        <Text style={[styles.cell, styles.statsCol, { color: c.ink2 }]}>{pct}%</Text>

        {/* MVP */}
        <Text style={[styles.cell, styles.statsCol, { color: mvpColor }]}>{mvpText}</Text>
      </View>
    );
  });

  return (
    <View>
      <StatsPodium c={c} isDark={isDark} top={ranking} played={played} meId={meId} />
      <Text style={[styles.headerText, { color: c.ink3 }]}>
        Rozegrane mecze w sezonie: {played}
      </Text>
      <Card c={c} isDark={isDark} style={styles.tableCard}>
        {/* Nagłówek tabeli */}
        <View style={[styles.headerRow, { backgroundColor: c.card2 }]}>
          <Text style={[styles.headerCell, styles.numCol]}>#</Text>
          <Text style={[styles.headerCell, styles.nameCol]}>Zawodnik</Text>
          <Text style={[styles.headerCell, styles.statsCol]}>Stały</Text>
          <Text style={[styles.headerCell, styles.statsCol]}>Mecze</Text>
          <Text style={[styles.headerCell, styles.statsCol]}>%</Text>
          <Text style={[styles.headerCell, styles.statsCol]}>MVP</Text>
        </View>
        {/* Wiersze danych */}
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
    borderColor: '#fff', // c.card w light mode, ale specyfikacja mówi c.card. W RN StyleSheet nie mamy dostępu do c bez inline style.
    // Poprawka: specyfikacja mówi "borderColor c.card". Ponieważ Card wymaga c, a my jesteśmy wewnątrz Card, 
    // ale styles są statyczne. Musimy użyć inline style dla koloru ramki medalu, jeśli zależy nam na adaptacji motywu.
    // Jednak specyfikacja mówi "borderColor c.card". W statycznym StyleSheet nie możemy tego zrobić.
    // Zgodnie z konwencją "nie zmieniaj wyglądu poza zleceniem", ale tutaj mamy nowy element.
    // Użyję inline style w komponencie dla koloru ramki, aby zachować spójność motywu.
    // Tutaj w StyleSheet tylko rozmiar.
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
    backgroundColor: '#fff', // c.card2 - zakładam light mode dla tła stopnia, lub inline style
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
    color: '#666', // c.ink3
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
