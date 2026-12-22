// Komponent wyświetlający listę sezonów oraz podsumowanie wybranego.
import { View, Text, StyleSheet } from 'react-native';
import Card from '@/components/ui/Card';
import PressableScale from '@/components/ui/PressableScale';
import { fonts, radius, touch, type Palette } from '@/constants/app-theme';
import type { RankRow } from '@/lib/stats';
import type { StatSeason } from '@/services/statsService';
import { formatDateDots } from '@/lib/format';
import { formatPln } from '@/lib/finance';

// Formatuje datę z formatu ISO na DD.MM.RRRR (wspólny formatDateDots) lub zwraca znak zapytania.
const fmt = (d: string | null): string => (d ? formatDateDots(d.slice(0, 10)) : '?');

// Główny komponent widoku statystyk sezonów.
export default function StatsSeasons({ c, isDark, seasons, selectedId, onSelect, summary }: { c: Palette; isDark: boolean; seasons: StatSeason[]; selectedId: string | null; onSelect: (id: string) => void; summary: { played: number; fees: number; leader: RankRow | null; mvpOfSeason: RankRow | null } | null }) {
  // Renderuje kartę z podsumowaniem wybranego sezonu.
  const renderSummary = () => {
    if (!summary || !selectedId) return null;
    const season = seasons.find(s => s.id === selectedId);
    return (
      <Card c={c} isDark={isDark} accent="blue">
        <Text style={[styles.summaryTitle, { color: c.ink }]}>Podsumowanie sezonu {season?.name}</Text>
        <View style={styles.summaryRow}>
          <Text style={[styles.label, { color: c.ink3 }]}>Rozegrane mecze</Text>
          <Text style={[styles.value, { color: c.ink }]} numberOfLines={1}>{summary.played}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={[styles.label, { color: c.ink3 }]}>Lider frekwencji</Text>
          <Text style={[styles.value, { color: c.ink }]} numberOfLines={1}>{summary.leader ? `${summary.leader.name} (${summary.leader.matches})` : '—'}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={[styles.label, { color: c.ink3 }]}>MVP sezonu</Text>
          <Text style={[styles.value, { color: c.ink }]} numberOfLines={1}>{summary.mvpOfSeason ? `${summary.mvpOfSeason.name} (${summary.mvpOfSeason.mvp})` : 'Brak głosów'}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={[styles.label, { color: c.ink3 }]}>Suma składek</Text>
          <Text style={[styles.value, { color: c.ink }]} numberOfLines={1}>{formatPln(summary.fees)}</Text>
        </View>
      </Card>
    );
  };

  // Generuje listę interaktywnych elementów dla każdego sezonu.
  const renderList = () => {
    if (seasons.length === 0) {
      return <Text style={[styles.emptyText, { color: c.ink3 }]}>Brak sezonów.</Text>;
    }
    return (
      <View style={styles.listContainer}>
        {seasons.map(s => {
          const isSelected = selectedId === s.id;
          return (
            // Tworzy przycisk wyboru sezonu z odpowiednim stanem wizualnym.
            <PressableScale
              key={s.id}
              style={[
                styles.seasonItem,
                { borderColor: isSelected ? c.accent : c.line, backgroundColor: isSelected ? c.tintB : 'transparent' },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Sezon ${s.name}${s.current ? ', bieżący' : ''}`}
              onPress={() => onSelect(s.id)}
            >
              <View style={styles.seasonInfo}>
                <Text style={[styles.seasonName, { color: c.ink }]} numberOfLines={1}>{s.name}</Text>
                <Text style={[styles.seasonDate, { color: c.ink3 }]} numberOfLines={1}>{fmt(s.startedAt)} – {s.closedAt ? fmt(s.closedAt) : 'trwa'}</Text>
              </View>
              {s.current && (
                <View style={[styles.badge, { backgroundColor: c.accent }]}>
                  <Text style={[styles.badgeText, { color: c.onAccent }]}>BIEŻĄCY</Text>
                </View>
              )}
            </PressableScale>
          );
        })}
      </View>
    );
  };

  return (
    <View>
      {renderSummary()}
      {renderList()}
    </View>
  );
}

const styles = StyleSheet.create({
  summaryTitle: {
    fontFamily: fonts.sansMedium,
    fontSize: 15,
    marginBottom: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 36,
    alignItems: 'center',
  },
  label: {
    fontFamily: fonts.sans,
    fontSize: 13,
  },
  value: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: 12,
  },
  listContainer: {
    marginTop: 12,
  },
  seasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touch.min,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 8,
  },
  seasonInfo: {
    flex: 1,
  },
  seasonName: {
    fontFamily: fonts.sansMedium,
    fontSize: 15,
  },
  seasonDate: {
    fontFamily: fonts.sans,
    fontSize: 12,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  badgeText: {
    fontFamily: fonts.sansBold,
    fontSize: 11,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
});
