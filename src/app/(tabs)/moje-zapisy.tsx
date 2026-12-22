import { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import {
  cancelRegistrations,
  fetchMyRegistrationsWithOrder,
  type MyRegistrationRow,
} from '@/api/api';

import { formatDateDots, formatMatchDate, formatTime } from '@/lib/format';
import { cancelPromotesReserve, canCancelMatch, groupByMatch, isCancelledStatus, isMatchFinished, squadByOrder, squadStatus } from '@/lib/match-rules';
import { matchInstant } from '@/lib/matchTime';
import { logWarn } from '@/lib/log';
import { getCurrentPlayer, getSessionPlayerId, type Player } from '@/lib/player';
import { afterBulkCancel, afterCancel } from '@/services/registrationService';
import { showToast } from '@/lib/toast';
import { createPendingChanges, createResponseOrder } from '@/lib/response-order';
import { useAppTheme } from '@/hooks/use-theme';
import { useAlert } from '@/hooks/use-alert';
import { space, radius, fontSize, type Palette, fonts, touch } from '@/constants/app-theme';
import CustomAlert from '@/components/CustomAlert';
import PressableScale from '@/components/ui/PressableScale';
import EmptyBox from '@/components/EmptyBox';
import DateChip from '@/components/ui/DateChip';
import SegmentButtons from '@/components/ui/SegmentButtons';
import Chip from '@/components/ui/Chip';
import DangerButton from '@/components/ui/DangerButton';
import ToastHost from '@/components/ui/Toast';

type MyRegistration = MyRegistrationRow & {
  registrationStatus?: 'main' | 'reserve';
  reserveCount?: number;
};

type TabType = 'active' | 'past';
type RangeKey = 'week' | 'month' | 'year' | 'all';
type PaymentFilter = 'all' | 'paid' | 'unpaid';

const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: 'week', label: 'Ten tydzień' },
  { key: 'month', label: 'Ten miesiąc' },
  { key: 'year', label: 'Ten rok' },
  { key: 'all', label: 'Wszystkie' },
];

const PAYMENT_FILTER_OPTIONS: { key: PaymentFilter; label: string }[] = [
  { key: 'all', label: 'Wszystkie' },
  { key: 'paid', label: 'Opłacone' },
  { key: 'unpaid', label: 'Nieopłacone' },
];

function RegistrationCard({
  reg,
  onCancel,
  onPress,
  onLongPress,
  cancelling,
  activeTab,
  isSelectionMode,
  isSelected,
  c,
}: {
  reg: MyRegistration;
  onCancel: (reg: MyRegistration) => void;
  onPress: () => void;
  onLongPress: () => void;
  cancelling: boolean;
  activeTab: TabType;
  isSelectionMode: boolean;
  isSelected: boolean;
  c: Palette;
}) {
  if (!reg.matches) return null;
  const styles = getCardStyles(c);

  const match = reg.matches;
  const title = match.title?.trim() || 'Trening Siatkówki';
  const isWaitlist = reg.registrationStatus === 'reserve';
  const isCancelled = isCancelledStatus(match.status_id);
  const finished = isMatchFinished(match.date, match.time_end, match.time_start);
  const { weekday } = formatMatchDate(match.date);

  let statusLabel = 'Nadchodzący';
  let statusColor = c.accent;
  if (isCancelled) {
    statusLabel = 'Odwołany';
    statusColor = c.redInk;
  } else if (finished) {
    statusLabel = 'Zakończony';
    statusColor = c.ink3;
  }
  const mainColor = isWaitlist ? c.reserveInk : c.greenInk;
  const paidColor = reg.is_paid ? c.greenInk : c.redInk;

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={420}
      style={[styles.wrap, isCancelled && styles.cardCancelled, isSelectionMode && isSelected && styles.cardSelected]}
      accessibilityRole="button"
      accessibilityState={isSelectionMode ? { selected: isSelected } : undefined}
    >
      <View style={styles.mainRow}>
        {isSelectionMode && (
          <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
            {isSelected && <Ionicons name="checkmark" size={16} color={c.onAccent} />}
          </View>
        )}
        <DateChip date={match.date} c={c} />
        <View style={styles.infoCol}>
          <Text style={[styles.status, { color: statusColor }]}>{statusLabel}</Text>
          <Text style={[styles.title, isCancelled && styles.titleCancelled]} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {weekday} · {formatTime(match.time_start)}–{formatTime(match.time_end)}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {match.location}
          </Text>
          <View style={styles.pillsRow}>
            {!isCancelled && (
              <View style={styles.badge}>
                <Ionicons name={isWaitlist ? 'time-outline' : 'checkmark-circle-outline'} size={16} color={mainColor} />
                <Text style={[styles.badgeText, { color: mainColor }]}>{isWaitlist ? 'Rezerwa' : 'Skład główny'}</Text>
              </View>
            )}
            <View style={styles.badge}>
              <Ionicons name={reg.is_paid ? 'card-outline' : 'alert-circle-outline'} size={16} color={paidColor} />
              <Text style={[styles.badgeText, { color: paidColor }]}>{reg.is_paid ? 'Opłacone' : 'Nieopłacone'}</Text>
            </View>
          </View>
        </View>
      </View>

      {!isSelectionMode && activeTab === 'active' && !isCancelled && (
        <View style={styles.footerWrap}>
          <DangerButton
            label="Wypisz się z meczu"
            onPress={() => onCancel(reg)}
            loading={cancelling}
            c={c}
            icon="exit-outline"
          />
        </View>
      )}
    </PressableScale>
  );
}

// Zmiana listy po udanym wypisie: bez wypisanych zapisów (ta sama lista, gdy już ich nie ma).
function withoutRegs(ids: string[]): (regs: MyRegistration[]) => MyRegistration[] {
  const gone = new Set(ids);
  return (regs) => (regs.some((r) => gone.has(r.id)) ? regs.filter((r) => !gone.has(r.id)) : regs);
}

// Komponent wyświetlający listę zapisów gracza na mecze.
export default function MojeZapisyScreen() {
  const router = useRouter();
  const { isDark, c } = useAppTheme();
  const styles = useMemo(() => getStyles(c), [c]);

  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [registrations, setRegistrations] = useState<MyRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabType>('active');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');

  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedRegIds, setSelectedRegIds] = useState<string[]>([]);
  const [selectedRange, setSelectedRange] = useState<RangeKey | null>(null);
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [footerHeight, setFooterHeight] = useState(0);

  const { showAlert, alertProps } = useAlert();
  const [confirm, setConfirm] = useState<null | { title: string; message: string; action: () => void }>(null);
  // Wejście na kartę, odświeżanie i wypis mogą się nałożyć: spóźniona starsza lista
  // (np. sprzed wypisu, z meczem i przyciskiem „Wypisz się”) nie nadpisuje nowszej.
  const [order] = useState(createResponseOrder);
  // Wypis, którego nie potwierdziło jeszcze udane odświeżenie: gdy odświeżenie po nim się nie uda,
  // mecz znika z listy (zostawał z przyciskiem „Wypisz się”, choć zapisu już nie ma).
  const [pending] = useState(() => createPendingChanges<MyRegistration[]>());

  // Funkcja pobierająca dane zapisów i przetwarzająca je dla bieżącego użytkownika.
  const loadData = async () => {
    const seq = order.start();
    const mark = pending.mark();
    try {
      // Gracz i zapisy pobierają się równolegle; bez potwierdzonego gracza dane są odrzucane.
      const sessionId = getSessionPlayerId();
      const [player, result] = await Promise.all([
        getCurrentPlayer(),
        sessionId
          ? fetchMyRegistrationsWithOrder(sessionId).then(
              (data) => ({ ok: true as const, data }),
              () => ({ ok: false as const })
            )
          : Promise.resolve(null),
      ]);
      if (!order.accept(seq)) return;
      // Bez sieci gracz też jest null: najpierw błąd pobrania, a lista i gracz zostają jak były
      // (zamiast pustej listy i „Nie znaleziono Twojego profilu gracza”).
      if (result && !result.ok) {
        setRegistrations(pending.apply);
        setErrorMsg('Nie udało się pobrać zapisów. Spróbuj ponownie później.');
        setLoading(false);
        return;
      }

      setCurrentPlayer(player);

      if (!player || !result || player.id !== sessionId) {
        setRegistrations([]);
        setLoading(false);
        return;
      }
      const { registrations: userRegs, order: allRegs } = result.data;
      pending.confirm(mark);

      if (userRegs.length === 0) {
        setRegistrations([]);
        setErrorMsg(null);
        setLoading(false);
        return;
      }

      const regsByMatch = groupByMatch(allRegs);
      const processed: MyRegistration[] = userRegs.map((reg) => {
        const match = reg.matches;
        if (!match) return reg;

        const matchAllRegs = regsByMatch.get(match.id) ?? [];
        const squad = squadByOrder(
          matchAllRegs,
          match.max_players,
          (r) => ({ createdAt: r.created_at, id: String(r.id) }),
          (r) => r.player_id
        );

        return {
          ...reg,
          registrationStatus: squadStatus(squad, (r) => r.player_id === player.id) ?? 'reserve',
          reserveCount: squad.reserve.length,
        };
      });

      setErrorMsg(null);
      setRegistrations(processed);
    } catch (e: any) {
      logWarn('Moje zapisy: nieoczekiwany błąd', e?.message);
      setErrorMsg('Wystąpił nieznany błąd');
    } finally {
      setLoading(false);
    }
  };

  // Hook wywoływany po wejściu do ekranu do odświeżania danych.
  useFocusEffect(
    useCallback(() => {
      loadData();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // Obsługa przycisku odświeżenia listy zapisów przy pociąganiu.
  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Funkcja realizująca anulowanie zapisu na pojedynczy mecz.
  const executeCancellation = async (reg: MyRegistration) => {
    if (!currentPlayer) return;
    setCancellingId(reg.id);

    let failed = false;
    try {
      await cancelRegistrations([reg.id], currentPlayer.id);
    } catch {
      failed = true;
    }

    setCancellingId(null);

    if (failed) {
      showAlert('Błąd', 'Nie udało się wypisać z meczu. Spróbuj ponownie.');
      return;
    }
    pending.add(withoutRegs([reg.id]));

    // Lista odświeża się od razu, równolegle z kalendarzem.
    const refresh = loadData();
    if (reg.matches) {
      const willPromote = cancelPromotesReserve(reg.registrationStatus ?? null, reg.reserveCount ?? 0);
      await afterCancel(reg.matches, currentPlayer, { willPromote });
    }
    await refresh;
  };

  // Funkcja wyświetlająca potwierdzenie przed anulowaniem zapisu.
  const handleCancel = (reg: MyRegistration) => {
    if (reg.matches) {
      if (isCancelledStatus(reg.matches.status_id)) {
        showAlert('Błąd', 'Nie można wypisać się z odwołanego meczu.');
        return;
      }
      if (!canCancelMatch(reg.matches.date, reg.matches.time_start)) {
        showAlert('Błąd', 'Nie można wypisać się na mniej niż 2 godziny przed meczem.');
        return;
      }
    }
    setConfirm({
      title: 'Wypisać się z meczu?',
      message: `${reg.matches?.title?.trim() || 'Mecz'}${reg.matches?.date ? ` (${formatDateDots(reg.matches.date)})` : ''}. Twoje miejsce zwolni się dla innych.`,
      action: () => executeCancellation(reg),
    });
  };

  // Przekierowywanie użytkownika do szczegółów wybranego meczu.
  const handlePressMatch = (matchId: string) => {
    router.push(`/(match)/${matchId}?from=moje-zapisy`);
  };

  // Filtracja i sortowanie listy zapisów według aktywności i płatności.
  const filteredRegistrations = registrations
    .filter((reg) => {
      if (!reg.matches) return false;
      const finished = isMatchFinished(reg.matches.date, reg.matches.time_end, reg.matches.time_start);
      if (activeTab === 'active' ? finished : !finished) return false;
      if (paymentFilter === 'paid' && !reg.is_paid) return false;
      if (paymentFilter === 'unpaid' && reg.is_paid) return false;
      return true;
    })
    .map((reg) => ({ reg, at: matchInstant(reg.matches!.date, reg.matches!.time_start).getTime() }))
    .sort((a, b) => (activeTab === 'active' ? a.at - b.at : b.at - a.at))
    .map(({ reg }) => reg);

  // Sprawdzenie czy dany zapis można anulować w zależności od czasu do meczu.
  const isCancellableReg = (reg: MyRegistration | undefined): boolean =>
    !!reg?.matches && !isCancelledStatus(reg.matches.status_id) && canCancelMatch(reg.matches.date, reg.matches.time_start);

  // Przełączanie stanu zaznaczenia pojedynczego zapisu na listę.
  const toggleSelectReg = (regId: string) => {
    if (!selectedRegIds.includes(regId) && !isCancellableReg(registrations.find((r) => r.id === regId))) {
      showToast('Z tego meczu nie można się już wypisać (mniej niż 2 h do startu).', 'lock-closed-outline');
      return;
    }
    setSelectedRegIds((prev) => (prev.includes(regId) ? prev.filter((id) => id !== regId) : [...prev, regId]));
  };

  // Obsługa długiego nacisku karty dla włączenia trybu wyboru wielu.
  const handleLongPressCard = (regId: string) => {
    if (activeTab !== 'active') return;
    if (!isSelectionMode) {
      if (!isCancellableReg(registrations.find((r) => r.id === regId))) {
        showToast('Z tego meczu nie można się już wypisać (mniej niż 2 h do startu).', 'lock-closed-outline');
        return;
      }
      setIsSelectionMode(true);
      setSelectedRegIds([regId]);
    } else {
      toggleSelectReg(regId);
    }
  };

  // Rozróżnianie akcji kliknięcia między wyborem a przejściem do meczu.
  const handleCardPress = (reg: MyRegistration) => {
    if (isSelectionMode) {
      toggleSelectReg(reg.id);
    } else if (reg.matches) {
      handlePressMatch(reg.matches.id);
    }
  };

  // Funkcja wybierająca wszystkie dostępne zapisy w wybranym przedziale czasowym.
  const handleRangeSelect = (range: RangeKey) => {
    setSelectedRange(range);
    const now = new Date();
    const idsToSelect: string[] = [];

    filteredRegistrations.forEach((reg) => {
      if (!isCancellableReg(reg)) return;

      const matchDate = matchInstant(reg.matches!.date, reg.matches!.time_start);
      const diffDays = (matchDate.getTime() - now.getTime()) / (1000 * 3600 * 24);

      let matchesCriteria = false;
      if (range === 'week' && diffDays >= 0 && diffDays <= 7) matchesCriteria = true;
      else if (range === 'month' && diffDays >= 0 && diffDays <= 30) matchesCriteria = true;
      else if (range === 'year' && diffDays >= 0 && diffDays <= 365) matchesCriteria = true;
      else if (range === 'all' && diffDays >= 0) matchesCriteria = true;

      if (matchesCriteria) idsToSelect.push(reg.id);
    });

    setSelectedRegIds(idsToSelect);
  };

  // Resetowanie stanu zaznaczonych rekordów i zakresu po anulowaniu wyboru.
  const handleDeselectAll = () => {
    setSelectedRange(null);
    setSelectedRegIds([]);
  };

  // Funkcja realizująca masowe anulowanie zapisów dla wybranych meczów.
  const handleBulkCancel = async () => {
    if (selectedRegIds.length === 0 || !currentPlayer || bulkActionLoading) return;
    const allowedIds = selectedRegIds.filter((id) => isCancellableReg(registrations.find((r) => r.id === id)));
    const skipped = selectedRegIds.length - allowedIds.length;
    if (allowedIds.length === 0) {
      showAlert('Błąd', 'Z zaznaczonych meczów nie można się już wypisać (mniej niż 2 godziny do startu).');
      return;
    }
    setBulkActionLoading(true);

    let failed = false;
    try {
      await cancelRegistrations(allowedIds, currentPlayer.id);
    } catch {
      failed = true;
    }

    setBulkActionLoading(false);

    if (failed) {
      showAlert('Błąd', 'Nie udało się wypisać z wybranych meczów. Spróbuj ponownie.');
      return;
    }

    pending.add(withoutRegs(allowedIds));
    const matches = registrations.filter((r) => allowedIds.includes(r.id) && r.matches).map((r) => r.matches!);
    setIsSelectionMode(false);
    setSelectedRegIds([]);
    setSelectedRange(null);

    // Lista odświeża się od razu, równolegle z kalendarzem.
    const refresh = loadData();
    await afterBulkCancel(matches, currentPlayer, skipped);
    await refresh;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={c.accent} />
      </SafeAreaView>
    );
  }

  const showBulkFooter = isSelectionMode && activeTab === 'active';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <CustomAlert {...alertProps} />
      <CustomAlert
        visible={confirm !== null}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        confirmText="Tak, wypisz"
        cancelText="Nie"
        onClose={() => { const a = confirm?.action; setConfirm(null); a?.(); }}
        onCancel={() => setConfirm(null)}
      />

      <FlatList
        data={filteredRegistrations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accent} />}
        ListHeaderComponent={
          <View>
            <Text style={styles.headerTitle} accessibilityRole="header">Moje zapisy</Text>

            {errorMsg && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>Błąd wczytywania: {errorMsg}</Text>
              </View>
            )}

            {!currentPlayer && !loading && !errorMsg && (
              <View style={styles.warnBox}>
                <Text style={styles.warnText}>Nie znaleziono Twojego profilu gracza.</Text>
              </View>
            )}

            {isSelectionMode && activeTab === 'active' && (
              <View style={styles.selectionToolbar}>
                <View style={styles.selectionTopRow}>
                  <Text style={styles.selectionCount}>
                    Zaznaczono {selectedRegIds.length} z {filteredRegistrations.length}
                  </Text>
                  <PressableScale
                    onPress={() => {
                      setIsSelectionMode(false);
                      setSelectedRegIds([]);
                      setSelectedRange(null);
                    }}
                    style={styles.cancelSelectionBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Anuluj zaznaczanie"
                  >
                    <Text style={styles.cancelSelectionText}>Anuluj</Text>
                  </PressableScale>
                </View>

                <FlatList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  data={[...RANGE_OPTIONS, { key: 'deselect' as const, label: 'Odznacz' }]}
                  keyExtractor={(item) => item.key}
                  contentContainerStyle={styles.rangeRow}
                  renderItem={({ item }) => (
                    <Chip
                      label={item.label}
                      active={item.key !== 'deselect' && selectedRange === item.key}
                      onPress={() =>
                        item.key === 'deselect' ? handleDeselectAll() : handleRangeSelect(item.key as RangeKey)
                      }
                      c={c}
                    />
                  )}
                />
              </View>
            )}

            <View style={styles.segmentWrap}>
              <SegmentButtons
                c={c}
                activeKey={activeTab}
                onChange={(key) => {
                  setActiveTab(key as TabType);
                  setIsSelectionMode(false);
                  setSelectedRegIds([]);
                  setSelectedRange(null);
                }}
                options={[
                  { key: 'active', label: 'Nadchodzące' },
                  { key: 'past', label: 'Zakończone' },
                ]}
              />
            </View>

            <View style={styles.paymentFilterRow}>
              {PAYMENT_FILTER_OPTIONS.map((opt) => (
                <Chip
                  key={opt.key}
                  label={opt.label}
                  active={paymentFilter === opt.key}
                  onPress={() => {
                    setPaymentFilter(opt.key);
                    setIsSelectionMode(false);
                    setSelectedRegIds([]);
                    setSelectedRange(null);
                  }}
                  c={c}
                />
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <EmptyBox c={c} />
            <Text style={styles.emptyText}>
              {paymentFilter !== 'all'
                ? 'Brak zapisów spełniających wybrany filtr płatności.'
                : activeTab === 'active'
                  ? 'Brak nadchodzących zapisów.'
                  : 'Brak zakończonych zapisów.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <RegistrationCard
            reg={item}
            onCancel={handleCancel}
            onPress={() => handleCardPress(item)}
            onLongPress={() => handleLongPressCard(item.id)}
            cancelling={cancellingId === item.id}
            activeTab={activeTab}
            isSelectionMode={isSelectionMode && activeTab === 'active'}
            isSelected={selectedRegIds.includes(item.id)}
            c={c}
          />
        )}
      />

      {showBulkFooter && (
        <View style={styles.bulkFooter} onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}>
          <DangerButton
            label={`Wypisz się z zaznaczonych (${selectedRegIds.length})`}
            onPress={() => setConfirm({ title: 'Wypisać się z zaznaczonych meczów?', message: `Zaznaczone mecze: ${selectedRegIds.length}. Tej operacji nie można cofnąć.`, action: handleBulkCancel })}
            disabled={selectedRegIds.length === 0}
            loading={bulkActionLoading}
            c={c}
            icon="exit-outline"
          />
        </View>
      )}

      <ToastHost c={c} isDark={isDark} bottom={(showBulkFooter ? footerHeight : 0) + 10} />
    </SafeAreaView>
  );
}

const getStyles = (c: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: c.bg },
    loadingContainer: { flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' },
    listContent: { paddingHorizontal: space.screen, paddingTop: 12, paddingBottom: 32 },

    headerTitle: { fontFamily: fonts.display, fontSize: 32, lineHeight: 35, letterSpacing: -0.64, color: c.ink, paddingHorizontal: 4 },
    segmentWrap: { marginTop: 12, marginBottom: 6 },
    paymentFilterRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },

    errorBox: { backgroundColor: c.tintR, borderRadius: 16, padding: 14, marginTop: 14, borderWidth: 1, borderColor: c.redInk },
    errorText: { color: c.ink, fontSize: fontSize.body, fontFamily: fonts.sans },
    warnBox: { backgroundColor: c.tintA, borderRadius: 16, padding: 14, marginTop: 14, borderWidth: 1, borderColor: c.amberInk },
    warnText: { color: c.ink, fontSize: fontSize.body, fontFamily: fonts.sans },

    selectionToolbar: {
      backgroundColor: c.selected,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: c.line,
      padding: 14,
      marginTop: 14,
    },
    selectionTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    selectionCount: { fontSize: fontSize.body, fontFamily: fonts.sansSemiBold, color: c.ink },
    cancelSelectionText: { fontSize: fontSize.button, fontFamily: fonts.sansSemiBold, color: c.accent },
    cancelSelectionBtn: { minHeight: touch.min, paddingHorizontal: 18, borderRadius: radius.pill, borderWidth: 1.5, borderColor: c.accent, alignItems: 'center', justifyContent: 'center' },
    rangeRow: { gap: 8 },

    emptyState: { alignItems: 'center', gap: 14, paddingVertical: 32, paddingHorizontal: 12 },
    emptyText: { fontFamily: fonts.sans, fontSize: fontSize.bodyLg, lineHeight: 24, color: c.ink2, textAlign: 'center' },

    bulkFooter: {
      padding: space.screen,
      paddingTop: 14,
      backgroundColor: c.card,
      borderTopWidth: 1,
      borderTopColor: c.line,
    },
  });

const getCardStyles = (c: Palette) =>
  StyleSheet.create({
    wrap: { paddingVertical: space.lg, borderBottomWidth: 1, borderBottomColor: c.line },
    cardSelected: { backgroundColor: c.selected },
    cardCancelled: { opacity: 0.5 },
    mainRow: { flexDirection: 'row', alignItems: 'flex-start' },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: radius.tag,
      borderWidth: 2,
      borderColor: c.field,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      marginTop: 1,
      backgroundColor: c.card,
    },
    checkboxChecked: { backgroundColor: c.accent, borderColor: c.accent },
    infoCol: { flex: 1, marginLeft: 12 },
    status: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.caption, letterSpacing: 0.96, textTransform: 'uppercase', marginBottom: 2 },
    title: { fontFamily: fonts.sansMedium, fontSize: fontSize.bodyLg, lineHeight: 22, color: c.ink, marginBottom: 2 },
    titleCancelled: { textDecorationLine: 'line-through', color: c.ink3 },
    meta: { fontFamily: fonts.sans, fontSize: fontSize.small, lineHeight: 19, color: c.ink3 },
    pillsRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 8 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    badgeText: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.body },
    footerWrap: { marginTop: 12 },
  });
