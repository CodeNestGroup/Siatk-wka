import { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';

import { fetchSchedule, type Match, type ScheduleData } from '@/api/api';

import { formatMatchDate, formatTime } from '@/lib/format';
import { groupByMatch, isCancelledStatus, isMatchFinished, matchSquad, matchStatusLabel, matchTitle, squadSize } from '@/lib/match-rules';
import { getCurrentPlayer, type Player } from '@/lib/player';
import { matchInstant, warsawToday } from '@/lib/matchTime';
import { startReminderSnapshot, syncMatchNotifications } from '@/services/notificationService';
import { createResponseOrder } from '@/lib/response-order';
import { useAppTheme } from '@/hooks/use-theme';
import { useAlert } from '@/hooks/use-alert';
import { useRefreshWhenStale } from '@/hooks/use-refresh-when-stale';
import { LIST_TTL_MS, markFresh } from '@/lib/freshness';
import { useItemBadges } from '@/hooks/use-badges';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, fontSize, space, type Palette } from '@/constants/app-theme';
import CustomAlert from '@/components/CustomAlert';
import PressableScale from '@/components/ui/PressableScale';

import EmptyBox from '@/components/EmptyBox';
import DateChip from '@/components/ui/DateChip';
import SegmentButtons from '@/components/ui/SegmentButtons';
import { logWarn } from '@/lib/log';

type MatchItem = Match & {
  mainCount?: number;
  reserveCount?: number;
  isRegistered?: boolean;
  registrationStatus?: 'main' | 'reserve';
};

type TabType = 'upcoming' | 'past';

// Mecze z liczbą osób w składzie i rezerwie oraz miejscem gracza (skład albo rezerwa).
function toMatchItems({ matches, registrations }: ScheduleData, player: Player | null): MatchItem[] {
  const regsByMatch = groupByMatch(registrations);
  return matches.map((match) => {
    const squad = matchSquad(regsByMatch.get(match.id) ?? [], match.max_players, player?.id ?? null);

    return {
      ...match,
      mainCount: squad.main.length,
      reserveCount: squad.reserve.length,
      isRegistered: squad.status !== null,
      registrationStatus: squad.status ?? undefined,
    };
  });
}

// Główny ekran terminarza meczów.
export default function ScheduleScreen() {
  const router = useRouter();
  const { c } = useAppTheme();
  const styles = useMemo(() => getStyles(c), [c]);
  const badges = useItemBadges('matches');

  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('upcoming');

  const { showAlert, alertProps } = useAlert();
  // Wejście na kartę i odświeżanie mogą się nałożyć: spóźniona starsza lista nie nadpisuje nowszej.
  const [order] = useState(createResponseOrder);

  // Ładuje nadchodzące mecze (od wczoraj) i dane rejestracji z API.
  const loadSchedule = useCallback(async () => {
    const seq = order.start();
    const startedAt = performance.now();
    const snapshot = startReminderSnapshot();
    const playerPromise = getCurrentPlayer();

    const fromDate = warsawToday(new Date(Date.now() - 24 * 60 * 60 * 1000));
    let schedule: ScheduleData;
    try {
      schedule = await fetchSchedule(fromDate, 'recent');
    } catch {
      const player = await playerPromise;
      if (!order.accept(seq)) return;
      setCurrentPlayer(player);
      showAlert('Błąd', 'Nie udało się pobrać listy meczów. Spróbuj ponownie później.');
      setLoading(false);
      return;
    }

    const player = await playerPromise;
    if (!order.accept(seq)) return;
    setCurrentPlayer(player);

    const processedMatches = toMatchItems(schedule, player);

    setMatches(processedMatches);
    setLoading(false);
    markFresh('schedule', startedAt);

    // Bez gracza (np. chwilowy błąd sieci) nie synchronizujemy: każdy mecz wyglądałby na niezapisany.
    if (player) {
      try {
        await syncMatchNotifications(processedMatches, player, snapshot);
      } catch (e) {
        logWarn('Terminarz: błąd synchronizacji powiadomień', e);
      }
    }
  }, [showAlert, order]);

  // Zakończone mecze sprzed wczoraj; null, dopóki nie pobrano ich po wybraniu zakładki „Zakończone”.
  const [olderMatches, setOlderMatches] = useState<MatchItem[] | null>(null);
  const [pastOrder] = useState(createResponseOrder);
  const loadPast = useCallback(async () => {
    const seq = pastOrder.start();
    const startedAt = performance.now();
    const playerPromise = getCurrentPlayer();
    const fromDate = warsawToday(new Date(Date.now() - 24 * 60 * 60 * 1000));
    let schedule: ScheduleData;
    try {
      schedule = await fetchSchedule(fromDate, 'older');
    } catch {
      if (!pastOrder.accept(seq)) return;
      setOlderMatches((prev) => prev ?? []);
      showAlert('Błąd', 'Nie udało się pobrać zakończonych meczów. Spróbuj ponownie później.');
      return;
    }
    const player = await playerPromise;
    if (!pastOrder.accept(seq)) return;
    setOlderMatches(toMatchItems(schedule, player));
    markFresh('past-schedule', startedAt);
  }, [showAlert, pastOrder]);

  // Wejście na kartę zeruje jej odznakę. Listy pobierają się, gdy są starsze niż minuta (także po powrocie z tła),
  // zakończone dopiero po wybraniu zakładki „Zakończone”.
  const enterBadges = badges.enter;
  useFocusEffect(
    useCallback(() => {
      enterBadges();
    }, [enterBadges])
  );
  useRefreshWhenStale('schedule', LIST_TTL_MS, loadSchedule);
  useRefreshWhenStale(activeTab === 'past' ? 'past-schedule' : null, LIST_TTL_MS, loadPast);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadSchedule(), activeTab === 'past' ? loadPast() : undefined]);
    setRefreshing(false);
  };

  const handlePress = (item: MatchItem) => {
    badges.markOpened(item.id);
    router.push(`/(match)/${item.id}?from=terminarz`);
  };

  const source = activeTab === 'past' && olderMatches ? [...matches, ...olderMatches] : matches;
  const filteredMatches = source
    .filter((match) => {
      const finished = isMatchFinished(match.date, match.time_end, match.time_start);
      return activeTab === 'upcoming' ? !finished : finished;
    })
    .map((match) => ({ match, at: matchInstant(match.date, match.time_start).getTime() }))
    .sort((a, b) => (activeTab === 'upcoming' ? a.at - b.at : b.at - a.at))
    .map(({ match }) => match);

  // Wyświetla spinner podczas ładowania.
  if (loading && matches.length === 0) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={c.accent} />
      </SafeAreaView>
    );
  }

  // Renderuje listę meczów z nagłówkiem i pustym stanem.
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <CustomAlert {...alertProps} />

      <FlatList
        data={filteredMatches}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accent} />}
        ListHeaderComponent={
          <View>
            <Text style={styles.headerTitle} accessibilityRole="header">Terminarz</Text>

            <View style={styles.segmentWrap}>
              <SegmentButtons
                c={c}
                activeKey={activeTab}
                onChange={(key) => setActiveTab(key as TabType)}
                options={[
                  { key: 'upcoming', label: 'Nadchodzące' },
                  { key: 'past', label: 'Zakończone' },
                ]}
              />
            </View>
          </View>
        }
        ListEmptyComponent={activeTab === 'past' && olderMatches === null ? undefined : (
          <View style={styles.emptyState}>
            <EmptyBox c={c} />
            <Text style={styles.emptyText}>
              {activeTab === 'upcoming' ? 'Brak nadchodzących meczów.' : 'Brak zakończonych meczów.'}
            </Text>
          </View>
        )}
        ListFooterComponent={activeTab === 'past' && olderMatches === null ? <ActivityIndicator color={c.accent} style={styles.pastLoader} /> : undefined}
        // Generuje widok pojedynczego elementu listy meczu.
        renderItem={({ item }) => {
          const isCancelled = isCancelledStatus(item.status_id);
          const finished = isMatchFinished(item.date, item.time_end, item.time_start);
          const title = matchTitle(item);
          const capacity = squadSize(item.max_players);
          const mainCount = item.mainCount ?? 0;
          const reserveCount = item.reserveCount ?? 0;
          const { weekday } = formatMatchDate(item.date);

          const { label: statusLabel, color: statusColor } = matchStatusLabel(isCancelled, finished, c);

          const isNew = badges.isNew(item.id, item.created_at);
          const onReserve = item.registrationStatus === 'reserve';
          const fill = Math.max(0, Math.min(1, capacity > 0 ? mainCount / capacity : 0));

          return (
            <PressableScale
              onPress={() => handlePress(item)}
              style={[styles.rowWrap, isCancelled && styles.rowCancelled]}
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${statusLabel}, skład ${mainCount} z ${capacity}${reserveCount > 0 ? `, rezerwa ${reserveCount}` : ''}`}
            >
              <View style={styles.rowMain}>
                <DateChip date={item.date} dot={isNew} c={c} />
                <View style={styles.rowInfo}>
                  <Text style={[styles.status, { color: statusColor }]}>{statusLabel}</Text>
                  <Text style={[styles.title, isCancelled && styles.titleCancelled]} numberOfLines={2}>
                    {title}
                  </Text>
                  <Text style={[styles.meta, isCancelled && styles.metaCancelled]} numberOfLines={1}>
                    {weekday} · {formatTime(item.time_start)}–{formatTime(item.time_end)}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {item.location}
                  </Text>
                  {((!isCancelled && currentPlayer && item.isRegistered) || isNew) && (
                    <View style={styles.badgesRow}>
                      {!isCancelled && currentPlayer && item.isRegistered && (
                        <View style={styles.badge}>
                          <Ionicons
                            name={onReserve ? 'time-outline' : 'checkmark-circle-outline'}
                            size={16}
                            color={onReserve ? c.reserveInk : c.greenInk}
                          />
                          <Text style={[styles.badgeText, { color: onReserve ? c.reserveInk : c.greenInk }]}>
                            {onReserve ? 'Jesteś na rezerwie' : 'Jesteś w składzie'}
                          </Text>
                        </View>
                      )}
                      {isNew && (
                        <View style={styles.badge}>
                          <Ionicons name="sparkles-outline" size={16} color={c.accent} />
                          <Text style={[styles.badgeText, { color: c.accent }]}>Nowy</Text>
                        </View>
                      )}
                    </View>
                  )}
                  {!isCancelled && !finished && onReserve && (
                    <Text style={styles.hint}>Jesteś w kolejce. Zagrasz i zapłacisz tylko, jeśli ktoś ze składu się wypisze.</Text>
                  )}
                </View>
                <View style={styles.countCol}>
                  <Text style={styles.countValue}>
                    {mainCount}/{capacity}
                  </Text>
                  <Text style={styles.countLabel}>{reserveCount > 0 ? `skład · rez. ${reserveCount}` : 'skład'}</Text>
                  <View style={styles.bar}>
                    <View style={[styles.barFill, { width: `${Math.round(fill * 100)}%` }]} />
                  </View>
                </View>
              </View>
            </PressableScale>
          );
        }}
      />
    </SafeAreaView>
  );
}

const getStyles = (c: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: c.bg },
    loadingContainer: { flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' },
    listContent: { paddingHorizontal: space.screen, paddingTop: 12, paddingBottom: 32 },

    headerTitle: { fontFamily: fonts.display, fontSize: 32, lineHeight: 35, letterSpacing: -0.64, color: c.ink, paddingHorizontal: 4 },
    segmentWrap: { marginTop: 16, marginBottom: 6 },

    rowWrap: { paddingVertical: space.lg, borderBottomWidth: 1, borderBottomColor: c.line },
    rowMain: { flexDirection: 'row', alignItems: 'flex-start' },
    rowInfo: { flex: 1, marginLeft: 12, marginRight: 10 },
    status: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.caption, letterSpacing: 0.96, textTransform: 'uppercase', marginBottom: 2 },
    title: { fontFamily: fonts.sansMedium, fontSize: fontSize.bodyLg, lineHeight: 22, color: c.ink, marginBottom: 2 },
    titleCancelled: { textDecorationLine: 'line-through', color: c.ink3 },
    rowCancelled: { opacity: 0.5 },
    metaCancelled: { textDecorationLine: 'line-through' },
    meta: { fontFamily: fonts.sans, fontSize: fontSize.small, lineHeight: 19, color: c.ink3 },
    badgesRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 8 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    badgeText: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.body },
    hint: { fontFamily: fonts.sans, fontSize: fontSize.small, lineHeight: 18, color: c.ink3, marginTop: 4 },
    countCol: { alignItems: 'flex-end' },
    countValue: { fontFamily: fonts.display, fontSize: 22, color: c.ink },
    countLabel: { fontFamily: fonts.sans, fontSize: fontSize.caption, color: c.ink3, marginTop: 2 },
    bar: { width: 48, height: 4, borderRadius: 2, backgroundColor: c.sunken, marginTop: 6, overflow: 'hidden' },
    barFill: { height: 4, borderRadius: 2, backgroundColor: c.accent },

    emptyState: { alignItems: 'center', gap: 14, paddingVertical: 32, paddingHorizontal: 12 },
    pastLoader: { paddingVertical: 24 },
    emptyText: { fontFamily: fonts.sans, fontSize: fontSize.bodyLg, lineHeight: 24, color: c.ink2, textAlign: 'center' },
  });
