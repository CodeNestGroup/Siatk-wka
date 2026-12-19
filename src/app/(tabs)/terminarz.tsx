import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { formatMatchDate, formatTime } from '@/lib/format';
import { isMatchFinished } from '@/lib/match-rules';
import { getCurrentPlayer, type Player } from '@/lib/player';
import { syncMatchNotifications } from '@/services/notificationService';
import { useAppTheme } from '@/hooks/use-theme';
import { useItemBadges } from '@/hooks/use-badges';
import { Ionicons } from '@expo/vector-icons';
import { fonts, fontSize, radius, space, type Palette } from '@/constants/app-theme';
import CustomAlert from '@/components/CustomAlert';
import PressableScale from '@/components/ui/PressableScale';

import EmptyBox from '@/components/EmptyBox';
import DateChip from '@/components/ui/DateChip';
import SegmentButtons from '@/components/ui/SegmentButtons';

type MatchItem = {
  id: string;
  title: string | null;
  date: string;
  time_start: string;
  time_end: string;
  location: string;
  max_players: number;
  capacity: number | null;
  price_per_player: number;
  status_id: number;
  created_at: string;
  mainCount?: number;
  totalRegistrationsCount?: number;
  capacityLimit?: number;
  isRegistered?: boolean;
  registrationStatus?: 'main' | 'waitlist';
};

type TabType = 'upcoming' | 'past';

// jawna lista kolumn zamiast select('*')
const MATCH_COLUMNS = 'id, title, date, time_start, time_end, location, max_players, capacity, price_per_player, status_id, created_at';

// Pełna lista meczów (nadchodzące/zakończone), tylko do przeglądania — zapis/wypis dzieje się
// dopiero po wejściu w szczegóły (MatchView), stąd ten ekran tylko liczy skład/rezerwę do
// wyświetlenia i nie ma tu żadnych mutacji match_registrations.
export default function ScheduleScreen() {
  const router = useRouter();
  const { isDark, c } = useAppTheme();
  const styles = useMemo(() => getStyles(c), [c]);
  const badges = useItemBadges('matches');

  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('upcoming');

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');

  const showAlert = (title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };

  const loadSchedule = useCallback(async () => {
    const player = await getCurrentPlayer();
    setCurrentPlayer(player);

    // mecze od wczoraj wzwyż — wczoraj z powodu meczów przez północ — oraz 50 starszych do zakładki Zakończone
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const fromDate = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    const [recentRes, olderRes] = await Promise.all([
      supabase.from('matches').select(MATCH_COLUMNS).gte('date', fromDate),
      supabase.from('matches').select(MATCH_COLUMNS).lt('date', fromDate).order('date', { ascending: false }).limit(50),
    ]);
    const matchesError = recentRes.error ?? olderRes.error;
    const matchesData = matchesError ? null : [...(recentRes.data ?? []), ...(olderRes.data ?? [])];

    if (matchesError || !matchesData) {
      if (matchesError) console.warn('Terminarz: błąd pobierania meczów', matchesError.message);
      showAlert('Błąd', 'Nie udało się pobrać listy meczów. Spróbuj ponownie później.');
      setLoading(false);
      return;
    }

    const { data: regsData, error: regsError } = await supabase
      .from('match_registrations')
      .select('match_id, player_id, is_paid, created_at')
      .order('created_at', { ascending: true });

    if (regsError) {
      console.error('Błąd pobierania rejestracji:', regsError);
    }

    const registrations = regsData ?? [];

    const processedMatches: MatchItem[] = matchesData.map((match) => {
      const matchRegs = registrations.filter((r) => r.match_id === match.id);
      const capacityLimit = match.capacity ?? match.max_players ?? 10;

      // Jak wszędzie indziej: brak osobnej flagi rezerwy w bazie — pierwsze `capacityLimit`
      // zapisów (posortowanych po created_at) to skład główny, reszta to lista rezerwowa.
      const mainList = matchRegs.slice(0, capacityLimit);
      const userReg = player ? matchRegs.find((r) => r.player_id === player.id) : null;

      let regStatus: 'main' | 'waitlist' | undefined = undefined;
      if (userReg) {
        const isInMain = mainList.some((r) => r.player_id === player?.id);
        regStatus = isInMain ? 'main' : 'waitlist';
      }

      return {
        ...match,
        mainCount: mainList.length,
        totalRegistrationsCount: matchRegs.length,
        capacityLimit,
        isRegistered: !!userReg,
        registrationStatus: regStatus,
      };
    });

    setMatches(processedMatches);
    setLoading(false);

    // Terminarz widzi wszystkie mecze na raz, więc to najwygodniejsze miejsce, żeby po każdym
    // odświeżeniu przeplanować lokalne przypomnienia (24h przed startem) dla zapisanych meczów.
    try {
      await syncMatchNotifications(processedMatches);
    } catch (e) {
      console.warn('Terminarz: błąd synchronizacji powiadomień', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      badges.enter();
      loadSchedule();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loadSchedule])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSchedule();
    setRefreshing(false);
  };

  const handlePress = (item: MatchItem) => {
    badges.markOpened(item.id);
    router.push(`/(match)/${item.id}?from=terminarz`);
  };

  const filteredMatches = matches
    .filter((match) => {
      const finished = isMatchFinished(match.date, match.time_end, match.time_start);
      return activeTab === 'upcoming' ? !finished : finished;
    })
    .sort((a, b) => {
      const timeA = new Date(`${a.date}T${a.time_start}`).getTime();
      const timeB = new Date(`${b.date}T${b.time_start}`).getTime();
      return activeTab === 'upcoming' ? timeA - timeB : timeB - timeA;
    });

  if (loading && matches.length === 0) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={c.accent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <CustomAlert visible={alertVisible} title={alertTitle} message={alertMessage} onClose={() => setAlertVisible(false)} />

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
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <EmptyBox c={c} />
            <Text style={styles.emptyText}>
              {activeTab === 'upcoming' ? 'Brak nadchodzących meczów.' : 'Brak zakończonych meczów.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isCancelled = item.status_id === 2;
          const finished = isMatchFinished(item.date, item.time_end, item.time_start);
          const title = item.title?.trim() || 'Trening Siatkówki';
          const capacityLimit = item.capacityLimit ?? 10;
          const currentSigned = item.totalRegistrationsCount ?? 0;
          const { weekday } = formatMatchDate(item.date);

          let statusLabel = 'Nadchodzący';
          let statusColor = c.accent;
          if (isCancelled) {
            statusLabel = 'Odwołany';
            statusColor = c.redInk;
          } else if (finished) {
            statusLabel = 'Zakończony';
            statusColor = c.ink3;
          }

          const isNew = badges.isNew(item.id, item.created_at);
          const fill = Math.max(0, Math.min(1, capacityLimit > 0 ? currentSigned / capacityLimit : 0));

          return (
            <PressableScale
              onPress={() => handlePress(item)}
              style={[styles.rowWrap, isCancelled && styles.rowCancelled]}
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${statusLabel}, ${currentSigned} z ${capacityLimit} w składzie`}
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
                          <Ionicons name="checkmark-circle-outline" size={16} color={c.greenInk} />
                          <Text style={[styles.badgeText, { color: c.greenInk }]}>Jesteś w składzie</Text>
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
                </View>
                <View style={styles.countCol}>
                  <Text style={styles.countValue}>
                    {currentSigned}/{capacityLimit}
                  </Text>
                  <Text style={styles.countLabel}>skład</Text>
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
    countCol: { alignItems: 'flex-end' },
    countValue: { fontFamily: fonts.display, fontSize: 22, color: c.ink },
    countLabel: { fontFamily: fonts.sans, fontSize: fontSize.caption, color: c.ink3, marginTop: 2 },
    bar: { width: 48, height: 4, borderRadius: 2, backgroundColor: c.sunken, marginTop: 6, overflow: 'hidden' },
    barFill: { height: 4, borderRadius: 2, backgroundColor: c.accent },

    emptyState: { alignItems: 'center', gap: 14, paddingVertical: 32, paddingHorizontal: 12 },
    emptyText: { fontFamily: fonts.sans, fontSize: fontSize.bodyLg, lineHeight: 24, color: c.ink2, textAlign: 'center' },
  });
