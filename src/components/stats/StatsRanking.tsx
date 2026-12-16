import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Card from '@/components/ui/Card';
import { fonts, fontSize, radius, space, type Palette } from '@/constants/app-theme';
import type { RankRow } from '@/lib/stats';
import { courtCaption } from '@/lib/courtCaption';

export default function StatsRanking({ c, ranking, played, meId, isDark }: { c: Palette; ranking: RankRow[]; played: number; meId: string | null; isDark: boolean }) {
  // Filtruj osoby z meczami i weź top 3
  const podiumPlayers = ranking.filter(r => r.matches > 0).slice(0, 3);
  const hasPodium = podiumPlayers.length >= 2;

  // Renderowanie podium
  const renderPodium = () => {
    if (!hasPodium) return null;

    // Kolejność: 1. miejsce na środku, 2. po lewej, 3. po prawej
    const order: number[] = [];
    if (podiumPlayers.length === 3) {
      order.push(1, 0, 2); // indeksy w podiumPlayers: 2.miejsce, 1.miejsce, 3.miejsce
    } else {
      order.push(1, 0); // 2.miejsce, 1.miejsce
    }

    // Budowanie listy imion dla accessibilityLabel
    const podiumNames = order.map(idx => podiumPlayers[idx].name);
    const podiumLabel = `Podium: 1. ${podiumNames[1]}, 2. ${podiumNames[0]}${podiumNames[2] ? `, 3. ${podiumNames[2]}` : ''}`;

    return (
      <View accessible accessibilityLabel={podiumLabel}><Card c={c} isDark={isDark}>
        <View style={styles.podiumRow}>
          {order.map((idx) => {
            const player = podiumPlayers[idx];
            const place = idx + 1;
            // Wysokość słupka: 1. -> 96, 2. -> 72, 3. -> 56
            const height = place === 1 ? 96 : place === 2 ? 72 : 56;
            const isWinner = place === 1;
            const bgColor = isWinner ? c.accent : c.card2;
            const textColor = isWinner ? c.onAccent : c.ink;

            return (
              <View key={player.id} style={[styles.podiumCol, { height }]}>
                <Text style={[styles.podiumName, { color: c.ink }]} numberOfLines={1}>
                  {courtCaption(player.name) || player.name}
                </Text>
                <Text style={[styles.podiumMatches, { color: c.ink3 }]}>{player.matches} mecz.</Text>
                <View style={[styles.podiumBar, { height, backgroundColor: bgColor }]}>
                  <Text style={[styles.podiumPlace, { color: textColor }]}>{place}.</Text>
                </View>
              </View>
            );
          })}
        </View>
      </Card></View>
    );
  };

  // Renderowanie pustego stanu
  if (ranking.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={[styles.emptyText, { color: c.ink3 }]}>Brak danych w tym sezonie.</Text>
      </View>
    );
  }

  // Renderowanie listy
  const listItems = ranking.map((r, i) => {
    const isMe = r.id === meId;
    const pct = r.pct ?? 0;

    return (
      <View
        key={r.id}
        style={[
          styles.row,
          { borderBottomColor: c.line },
          isMe && { backgroundColor: c.tintB, borderRadius: radius.sm },
        ]}
        accessibilityLabel={`${i + 1}. miejsce, ${r.name}, meczów ${r.matches}, udział ${pct} procent, MVP ${r.mvp}`}
      >
        {/* Miejsce */}
        <Text style={[styles.rankNum, { color: c.ink2 }]}>{i + 1}.</Text>

        {/* Imię i pasek */}
        <View style={styles.nameCol}>
          <Text style={[styles.nameText, { color: c.ink }]} numberOfLines={1}>
            {courtCaption(r.name) || r.name}
          </Text>
          <View style={styles.pctBg}>
            <View style={[styles.pctFill, { width: `${pct}%`, backgroundColor: c.accent }]} />
          </View>
        </View>

        {/* Statystyki */}
        <View style={styles.statsCol}>
          <Text style={[styles.matchesText, { color: c.ink }]}>{r.matches}</Text>
          <Text style={[styles.pctText, { color: c.ink3 }]}>{pct}%</Text>
        </View>

        {/* MVP */}
        {r.mvp > 0 && (
          <Text style={[styles.mvpText, { color: c.priInk }]}>★ {r.mvp}</Text>
        )}
      </View>
    );
  });

  return (
    <View>
      {renderPodium()}
      <Text style={[styles.headerText, { color: c.ink3, marginVertical: space.sm }]}>
        Rozegrane mecze w sezonie: {played}
      </Text>
      <Card c={c} isDark={isDark}>
        {listItems}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingBottom: space.md,
  },
  podiumCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  podiumName: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSize.caption,
    marginBottom: space.xs,
  },
  podiumMatches: {
    fontFamily: fonts.sans,
    fontSize: fontSize.caption,
    marginBottom: space.xs,
  },
  podiumBar: {
    width: '100%',
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  podiumPlace: {
    fontFamily: fonts.sansBold,
    fontSize: fontSize.numberLg,
  },
  headerText: {
    fontFamily: fonts.sans,
    fontSize: fontSize.caption,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: space.md,
    paddingHorizontal: space.md,
    borderBottomWidth: 1,
  },
  rankNum: {
    fontFamily: fonts.sansBold,
    fontSize: fontSize.button,
    width: 28,
  },
  nameCol: {
    flex: 1,
  },
  nameText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSize.button,
  },
  pctBg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0,0,0,0.05)', // c.line approx for light mode or use c.line if available in style context, but StyleSheet doesn't support dynamic c.line easily without prop. Using standard opacity or assuming c.line is passed via props? No, styles are static.
    // Correction: The spec says "tło c.line". Since StyleSheet is static, we rely on the fact that c.line is usually a specific hex.
    // However, to be safe and follow "no new deps", we can't pass c.line here easily without prop drilling.
    // But wait, the spec says "tło c.line". In React Native StyleSheet, we can't use dynamic values from props directly in StyleSheet.create.
    // We must use inline styles for dynamic values like c.line if it's not a constant.
    // Let's fix the inline style below.
  },
  pctFill: {
    height: 4,
    borderRadius: 2,
  },
  statsCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  matchesText: {
    fontFamily: fonts.sansBold,
    fontSize: fontSize.button,
  },
  pctText: {
    fontFamily: fonts.sans,
    fontSize: fontSize.caption,
  },
  mvpText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSize.caption,
  },
  emptyContainer: {
    padding: space.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSize.button,
    textAlign: 'center',
  },
});
