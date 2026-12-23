import { useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRefreshWhenStale } from '@/hooks/use-refresh-when-stale';
import { invalidate, markFresh, SLOW_TTL_MS } from '@/lib/freshness';
import { useAppTheme } from '@/hooks/use-theme';
import { getCurrentPlayer } from '@/lib/player';
import { fetchSeasons, fetchSeasonStats, type StatSeason } from '@/services/statsService';
import type { SeasonStats } from '@/lib/stats';
import SegmentButtons from '@/components/ui/SegmentButtons';
import Chip from '@/components/ui/Chip';
import StatsRanking from '@/components/stats/StatsRanking';
import StatsMine from '@/components/stats/StatsMine';
import StatsSeasons from '@/components/stats/StatsSeasons';
import { fonts, radius, space } from '@/constants/app-theme';

// Ekran statystyk z podglądem rankingu, moich wyników i historii sezonów.
export default function StatystykiScreen() {
  const { c, isDark } = useAppTheme();
  const [seasons, setSeasons] = useState<StatSeason[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stats, setStats] = useState<SeasonStats | null>(null);
  const [meId, setMeId] = useState<string | null>(null);
  const [view, setView] = useState<'ranking' | 'moje' | 'sezony'>('ranking');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cache = useRef(new Map<string, SeasonStats>());
  const selectedIdRef = useRef(selectedId);
  const meIdRef = useRef(meId);

  // Wczytuje dane statystyczne dla wybranego sezonu z użyciem cache'a.
  const loadSeason = useCallback(async (season: StatSeason, force = false) => {
    if (!force && cache.current.has(season.id)) {
      setStats(cache.current.get(season.id)!);
      setErrorMsg(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const data = await fetchSeasonStats(season, meIdRef.current).catch(() => null);
    if (!data) {
      // Po błędzie (np. bez sieci) następne wejście na kartę wczytuje dane od nowa.
      invalidate('stats');
      if (selectedIdRef.current !== season.id) return;
      setErrorMsg('Nie udało się wczytać statystyk.');
      setLoading(false);
      return;
    }
    cache.current.set(season.id, data);
    // Wynik dla sezonu, który w międzyczasie przestał być wybrany, trafia tylko do pamięci.
    if (selectedIdRef.current !== season.id) return;
    setStats(data);
    setErrorMsg(null);
    setLoading(false);
  }, []);

  // Inicjalizuje dane gracza i listę sezonów przy pierwszym uruchomieniu lub odświeżeniu.
  const init = useCallback(async (force: boolean) => {
    const startedAt = performance.now();
    const wynik = await Promise.all([getCurrentPlayer(), fetchSeasons(force)]).catch(() => null);
    if (!wynik) {
      setErrorMsg('Nie udało się wczytać statystyk.');
      setLoading(false);
      return;
    }
    const [gracz, lista] = wynik;
    markFresh('stats', startedAt);
    const id = gracz?.id ? String(gracz.id) : null;
    setMeId(id);
    meIdRef.current = id;
    setSeasons(lista);

    const prevId = selectedIdRef.current;
    const wybór = lista.find(s => s.id === prevId) ?? lista.find(s => s.current) ?? lista[0];

    if (!wybór) {
      setLoading(false);
      setStats(null);
      setErrorMsg(null);
      return;
    }

    setSelectedId(wybór.id);
    selectedIdRef.current = wybór.id;
    await loadSeason(wybór, force);
  }, [loadSeason]);

  // Odświeżenie bez pamięci sezonów i statystyk (pociągnięcie w dół albo dane starsze niż 5 minut).
  const refreshStats = useCallback(async () => {
    cache.current.clear();
    await init(true);
  }, [init]);

  // Dane pobierają się przy wejściu, gdy są starsze niż 5 minut (także po powrocie z tła).
  useRefreshWhenStale('stats', SLOW_TTL_MS, refreshStats);

  // Obsługuje ręczne odświeżanie danych.
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshStats();
    setRefreshing(false);
  }, [refreshStats]);

  // Przełącza aktywny sezon i wczytuje dla niego odpowiednie statystyki.
  const onSelectSeason = useCallback((id: string) => {
    setSelectedId(id);
    selectedIdRef.current = id;
    const season = seasons.find(s => s.id === id);
    if (season) loadSeason(season);
  }, [seasons, loadSeason]);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: c.bg }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl tintColor={c.accent} refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={[styles.header, { color: c.ink }]}>Statystyki</Text>

        {seasons.length > 1 && view !== 'sezony' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {seasons.map(s => (
              <Chip
                key={s.id}
                label={s.current ? `${s.name} · bieżący` : s.name}
                active={s.id === selectedId}
                onPress={() => onSelectSeason(s.id)}
                c={c}
              />
            ))}
          </ScrollView>
        )}

        <View style={styles.segmentWrapper}>
          <SegmentButtons
            c={c}
            role="tab"
            options={[
              { key: 'ranking', label: 'Ranking' },
              { key: 'moje', label: 'Moje' },
              { key: 'sezony', label: 'Sezony' },
            ]}
            activeKey={view}
            onChange={(k) => setView(k as 'ranking' | 'moje' | 'sezony')}
          />
        </View>

        {errorMsg && (
          <View style={[styles.errorBox, { backgroundColor: c.tintR || c.card2 }]}>
            <Text style={[styles.errorText, { color: c.redInk }]}>{errorMsg}</Text>
          </View>
        )}

        {loading && !stats && <ActivityIndicator size="large" color={c.accent} style={styles.loader} />}

        {stats && (
          <>
            {loading && <ActivityIndicator size="small" color={c.accent} style={styles.inlineLoader} />}
            {view === 'ranking' && (
              <StatsRanking c={c} isDark={isDark} ranking={stats.ranking} played={stats.played} meId={meId} />
            )}
            {view === 'moje' && (
              <StatsMine c={c} isDark={isDark} my={stats.my} current={!!seasons.find(s => s.id === selectedId)?.current} />
            )}
            {view === 'sezony' && (
              <StatsSeasons
                c={c}
                isDark={isDark}
                seasons={seasons}
                selectedId={selectedId}
                onSelect={onSelectSeason}
                summary={{ played: stats.played, fees: stats.fees, leader: stats.leader, mvpOfSeason: stats.mvpOfSeason }}
              />
            )}
          </>
        )}

        {!loading && !errorMsg && seasons.length === 0 && (
          <Text style={[styles.emptyText, { color: c.ink3 }]}>Brak sezonów w bazie.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: space.screen, paddingTop: 8, paddingBottom: 32 },
  header: { fontFamily: fonts.display, fontSize: 32, lineHeight: 35, letterSpacing: -0.64, paddingHorizontal: 4, paddingBottom: 16 },
  chipRow: { gap: 8, marginBottom: 12 },
  segmentWrapper: { marginBottom: 12 },
  errorBox: { borderRadius: radius.md, padding: 12, marginBottom: 16 },
  errorText: { fontSize: 14 },
  loader: { marginTop: 32 },
  inlineLoader: { marginTop: 8, marginBottom: 8 },
  emptyText: { fontSize: 14, textAlign: 'center' },
});
