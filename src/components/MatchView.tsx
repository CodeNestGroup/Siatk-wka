import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Dimensions, ActivityIndicator, Linking, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useRefreshWhenStale } from '@/hooks/use-refresh-when-stale';
import { LIST_TTL_MS, markFresh } from '@/lib/freshness';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import { cancelRegistrations, fetchMatchView, signUpForMatch, takeNearestMatchView, type Match, type MatchAnnouncement, type MatchParticipant } from '@/api/api';

import { FALLBACK_AUTHOR, FALLBACK_PLAYER, formatMatchDate, formatTime, formatRelativeDate } from '@/lib/format';
import { getCurrentPlayer, type Player } from '@/lib/player';
import { afterSignUp, afterCancel } from '@/services/registrationService';
import { isMatchInCalendar, addMatchToCalendar, removeMatchFromCalendar, ensureCalendarPermission } from '@/services/calendarService';
import { useAppTheme } from '@/hooks/use-theme';
import { useAlert } from '@/hooks/use-alert';
import { useItemBadges } from '@/hooks/use-badges';
import { openInGoogleMaps } from '@/lib/maps';
import { showToast } from '@/lib/toast';
import { createPendingChanges, createResponseOrder } from '@/lib/response-order';
import { type PillVariant } from './ui/Pill';
import { canCancelMatch, cancelDeadline as getCancelDeadline, hasMatchStarted, isCancelledStatus, isMatchFinished, squadByOrder, squadSize, totalLimit, squadStatus, cancelPromotesReserve, matchStatusLabel, matchTitle } from '@/lib/match-rules';
import { formatWarsawDayTime, matchInstant } from '@/lib/matchTime';
import { radius, space, touch, fontSize, type Palette, fonts, brand } from '@/constants/app-theme';
import CustomAlert from '@/components/CustomAlert';
import PressableScale from './ui/PressableScale';
import SegmentButtons from './ui/SegmentButtons';

import PrimaryButton from './ui/PrimaryButton';
import DangerButton from './ui/DangerButton';
import CourtRoster, { type CourtSeat } from './CourtRoster';

import { courtCaption, courtA11yLabel } from '@/lib/courtCaption';
import MvpVoting from './MvpVoting';
import MatchCountdown from './MatchCountdown';
import ToastHost from './ui/Toast';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type NestedRole = { name: string } | null | undefined;
type NestedPlayer =
  | { full_name: string; roles?: NestedRole; is_core_roster?: boolean | null; core_order?: number | null }
  | null
  | undefined;

// Zapis i ogłoszenie w kształcie z API (src/api/types.ts).
type Registration = MatchParticipant;
type Announcement = MatchAnnouncement;

// Pomocnicza funkcja parsująca dane o graczach.
function getPlayerInfo(playersField: NestedPlayer): { name: string; isAdmin: boolean; isCoreRoster: boolean } {
  const p = playersField;
  if (!p) return { name: FALLBACK_PLAYER, isAdmin: false, isCoreRoster: false };
  const role = p.roles;
  return { name: p.full_name || FALLBACK_PLAYER, isAdmin: role?.name === 'admin', isCoreRoster: !!p.is_core_roster };
}

function getAuthorName(playersField: NestedPlayer): string {
  return playersField?.full_name || FALLBACK_AUTHOR;
}

type Props = {
  matchId?: string;
  showBack?: boolean;
  backLabel?: string;
  originAnnouncementId?: string;
};

// Komponent prezentujący szczegóły meczu.
export default function MatchView({
  matchId,
  showBack = false,
  backLabel = 'TERMINARZ',
  originAnnouncementId,
}: Props) {
  const router = useRouter();
  const { isDark, c } = useAppTheme();
  // Style zależne od motywu.
  const styles = useMemo(() => getStyles(c, isDark), [c, isDark]);

  const [match, setMatch] = useState<Match | null>(null);
  const [isNearestMatch, setIsNearestMatch] = useState(false);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [signUpOk, setSignUpOk] = useState<null | 'main' | 'reserve'>(null);
  const signUpOkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actionBusy = useRef(false);
  useEffect(() => () => { if (signUpOkTimer.current) clearTimeout(signUpOkTimer.current); }, []);

  const [page, setPage] = useState(0);
  const [pageH, setPageH] = useState<number[]>([0, 0, 0]);
  const [courtFx, setCourtFx] = useState<{ type: 'in' | 'out'; at: number } | null>(null);
  const fxTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerCourtFx = (type: 'in' | 'out') => {
    if (fxTimer.current) clearTimeout(fxTimer.current);
    setCourtFx({ type, at: Date.now() });
    fxTimer.current = setTimeout(() => setCourtFx(null), 2500);
  };
  useEffect(() => () => { if (fxTimer.current) clearTimeout(fxTimer.current); }, []);
  const horizontalScrollRef = useRef<ScrollViewInstance>(null);
  const pagerPositioned = useRef(false);
  const isCancelled = isCancelledStatus(match?.status_id);
  useEffect(() => {
    if (!loading && isCancelled) {
      setPage((p) => Math.max(1, p));
      requestAnimationFrame(() => horizontalScrollRef.current?.scrollTo({ x: SCREEN_WIDTH, animated: false }));
    }
  }, [loading, isCancelled]);
  const [footerHeight, setFooterHeight] = useState(0);

  const { markOpened: markMatchOpened } = useItemBadges('matches');
  useEffect(() => {
    if (matchId) markMatchOpened(matchId);
  }, [matchId, markMatchOpened]);

  const { showAlert, alertProps } = useAlert();

  const [inCalendar, setInCalendar] = useState(false);
  const [calendarBusy, setCalendarBusy] = useState(false);
  // Id meczu na ekranie: spóźniony wynik sprawdzenia kalendarza dla innego meczu jest pomijany.
  const shownMatchIdRef = useRef<string | null>(null);
  const refreshInCalendar = useCallback((id: string) => {
    if (shownMatchIdRef.current !== id) setInCalendar(false);
    shownMatchIdRef.current = id;
    isMatchInCalendar(id)
      .then((v) => {
        if (shownMatchIdRef.current === id) setInCalendar(v);
      })
      .catch(() => undefined);
  }, []);

  const [calendarDialog, setCalendarDialog] = useState<null | 'remove' | 'permission'>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const handleCalendarPress = async () => {
    if (!match || calendarBusy || isCancelled) return;
    if (inCalendar) {
      setCalendarDialog('remove');
      return;
    }
    setCalendarBusy(true);
    try {
      const granted = await ensureCalendarPermission();
      if (!granted) {
        setCalendarDialog('permission');
        setCalendarBusy(false);
        return;
      }
      const result = await addMatchToCalendar({
        id: match.id,
        title: match.title,
        date: match.date,
        time_start: match.time_start,
        time_end: match.time_end,
        location: match.location,
        price_per_player: match.price_per_player,
      });
      if (result.ok) {
        setInCalendar(true);
        showToast('Dodano mecz do kalendarza');
      } else if (result.code === 'E_PERMISSION') {
        setCalendarDialog('permission');
      } else {
        // Kod błędu pozwala ustalić przyczynę na telefonie bez podłączania debuggera.
        showToast(`Nie udało się dodać do kalendarza (${result.code})`, 'alert-circle');
      }
    } catch {
      showToast('Nie udało się dodać do kalendarza', 'alert-circle');
    }
    setCalendarBusy(false);
  };

  const confirmRemoveFromCalendar = async () => {
    setCalendarDialog(null);
    if (!match) return;
    setCalendarBusy(true);
    try {
      const granted = await ensureCalendarPermission();
      if (!granted) {
        setCalendarDialog('permission');
        setCalendarBusy(false);
        return;
      }

      const result = await removeMatchFromCalendar(match.id);
      if (result.ok) {
        setInCalendar(false);
        showToast('Usunięto mecz z kalendarza');
      } else if (result.code === 'E_PERMISSION') {
        setCalendarDialog('permission');
      } else {
        showToast(`Nie udało się usunąć z kalendarza (${result.code})`, 'alert-circle');
      }
    } catch {
      showToast('Nie udało się usunąć z kalendarza', 'alert-circle');
    }
    setCalendarBusy(false);
  };

  const loadedOnceRef = useRef(false);
  // Klucz świeżości danych: Start albo szczegóły konkretnego meczu.
  const freshKey = matchId ? `match:${matchId}` : 'start';
  const [loadFailed, setLoadFailed] = useState(false);
  // Odświeżenie po wejściu na ekran i po zapisie/wypisie mogą się nałożyć: spóźniona starsza odpowiedź
  // (np. sprzed zapisu, bez gracza w składzie i z przyciskiem „Zapisz się”) nie nadpisuje nowszej.
  const [order] = useState(createResponseOrder);
  // Zapis albo wypis, którego nie potwierdziło jeszcze udane odświeżenie: gdy odświeżenie po nim się nie uda,
  // skład pokazuje jego wynik (po zapisie wracało „Zapisz się” i drugie stuknięcie zapisywało gracza drugi raz).
  const [pending] = useState(() => createPendingChanges<Registration[]>());
  const loadData = useCallback(async (silent?: boolean) => {
    const seq = order.start();
    const mark = pending.mark();
    const startedAt = performance.now();
    if (!silent) setLoading(true);
    // Pierwsze wczytanie Startu bierze dane pobrane już przy starcie aplikacji.
    const viewPromise = matchId
      ? fetchMatchView(matchId)
      : loadedOnceRef.current
        ? fetchMatchView(null)
        : takeNearestMatchView();
    const [player, result] = await Promise.all([
      getCurrentPlayer(),
      viewPromise.then(
        (view) => ({ ok: true as const, view }),
        () => ({ ok: false as const })
      ),
    ]);
    if (!order.accept(seq)) return;
    // Ciche odświeżenie bez sieci nie „wypisuje” gracza na ekranie.
    if (player || !loadedOnceRef.current) setCurrentPlayer(player);

    if (!result.ok) {
      setLoading(false);
      if (loadedOnceRef.current) {
        // Ciche odświeżenie bez sieci: zostaje to, co już widać, z wynikiem ostatniego zapisu albo wypisu.
        setRegistrations(pending.apply);
        showToast('Nie udało się odświeżyć meczu. Sprawdź połączenie.', 'alert-circle');
      } else if (matchId) {
        showAlert('Błąd', 'Nie udało się pobrać szczegółów meczu.', () => router.back());
      } else {
        setLoadFailed(true);
      }
      return;
    }
    setLoadFailed(false);

    const view = result.view;
    if (!view) {
      pending.clear();
      setMatch(null);
      setLoading(false);
      loadedOnceRef.current = true;
      markFresh(freshKey, startedAt);
      return;
    }

    if (view.match.id === shownMatchIdRef.current) pending.confirm(mark);
    else pending.clear();
    setMatch(view.match);
    setIsNearestMatch(view.isNearest);
    setRegistrations(view.participants);
    setAnnouncements(view.announcements);
    refreshInCalendar(view.match.id);

    setLoading(false);
    loadedOnceRef.current = true;
    markFresh(freshKey, startedAt);
  }, [matchId, order, pending, refreshInCalendar, router, showAlert, freshKey]);

  // Dane pobierają się przy wejściu, gdy są starsze niż minuta (także po powrocie z tła); kolejne pobrania są ciche.
  const refreshView = useCallback(() => loadData(loadedOnceRef.current), [loadData]);
  useRefreshWhenStale(freshKey, LIST_TTL_MS, refreshView);

  const PAGE_LABELS = ['Boisko', 'Tabela', 'Ogłoszenia'];
  const minPage = 0;

  const goPage = (next: number) => {
    const target = Math.max(minPage, Math.min(PAGE_LABELS.length - 1, next));
    setPage(target);
    horizontalScrollRef.current?.scrollTo({ x: target * SCREEN_WIDTH, animated: true });
  };

  const handleScrollEnd = (e: any) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setPage(Math.max(minPage, Math.min(PAGE_LABELS.length - 1, idx)));
  };

  const onPageLayout = (k: number) => (e: any) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    setPageH((prev) => (prev[k] === h ? prev : prev.map((v, i) => (i === k ? h : v))));
  };

  if (loading) {
    return (
      <SafeAreaView
        style={styles.loadingContainer}
        edges={showBack ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}
      >
        <ActivityIndicator size="large" color={c.accent} />
      </SafeAreaView>
    );
  }

  if (!match) {
    if (matchId) {
      return (
        <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom', 'left', 'right']}>
          <CustomAlert {...alertProps} />
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'left', 'right']}>
        <Text style={styles.emptyMainText}>
          {loadFailed ? 'Nie udało się wczytać meczu. Sprawdź połączenie.' : 'Brak nadchodzących meczów w kalendarzu.'}
        </Text>
        {loadFailed && (
          <PrimaryButton c={c} label="Spróbuj ponownie" onPress={() => loadData()} style={styles.retryButton} />
        )}
      </SafeAreaView>
    );
  }

  const isFinished = isCancelled || isMatchFinished(match.date, match.time_end, match.time_start);
  const hasStarted = hasMatchStarted(match.date, match.time_start);
  const capacity = squadSize(match.max_players);
  const limitAll = totalLimit(match.max_players, match.capacity);
  const { main: mainList, reserve: waitlist } = squadByOrder(
    registrations,
    match.max_players,
    (r) => ({ createdAt: r.created_at, id: String(r.id) }),
    (r) => String(r.player_id)
  );
  const isFull = mainList.length >= capacity;
  const noSlots = limitAll != null && registrations.length >= limitAll;
  const mvpSquad = mainList;
  const myId = currentPlayer ? String(currentPlayer.id) : null;
  const isViewerAdmin = currentPlayer?.roles?.name === 'admin';
  const isMeReg = (r: Registration) => String(r.player_id) === myId;
  const myRegistration = registrations.find(isMeReg);
  const myStatus = squadStatus({ main: mainList, reserve: waitlist }, isMeReg);
  const isCancellable = canCancelMatch(match.date, match.time_start);
  const cancelDeadline = getCancelDeadline(match.date, match.time_start);
  const cancelDeadlineText = formatWarsawDayTime(cancelDeadline);
  const title = matchTitle(match);
  const { weekday, day: matchDay, month: matchMonth } = formatMatchDate(match.date);

  const statusColor = matchStatusLabel(isCancelled, isFinished, c).color;
  const hasCoreRosterMembers = registrations.some((r) => getPlayerInfo(r.players).isCoreRoster);
  const courtSeats: CourtSeat[] = Array.from({ length: Math.min(capacity, 12) }, (_, k) => {
    const reg = mainList[k];
    const n = String(k + 1);
    if (!reg) return { n, kind: 'free', label: courtA11yLabel(null, n) };
    const me = isMeReg(reg);
    const name = getPlayerInfo(reg.players).name;
    return { n, kind: me ? 'me' : 'pl', me, caption: courtCaption(name) || name, label: (me ? 'Ty. ' : '') + courtA11yLabel(name, n) };
  });

  const benchSeats: CourtSeat[] = waitlist.map((reg, j) => {
    const name = getPlayerInfo(reg.players).name;
    const me = isMeReg(reg);
    return { n: `R${j + 1}`, kind: 'res', me, caption: courtCaption(name) || name, label: `Rezerwa ${j + 1}: ${me ? 'Ty, ' : ''}${name}` };
  });
  const courtSummary = `Skład ${mainList.length}/${capacity} · Rezerwa ${waitlist.length}` + (limitAll != null ? `/${limitAll - capacity}` : '');
  const myMainIdx = mainList.findIndex(isMeReg);
  const myReserveIdx = waitlist.findIndex(isMeReg);
  const courtLabel =
    `Boisko: zajęte ${mainList.length} z ${Math.min(capacity, 12)} miejsc` +
    (myMainIdx >= 0 ? `, Twoje miejsce: ${myMainIdx + 1}` : '') +
    `. Rezerwa: ${waitlist.length > 0 ? waitlist.length : 'brak'}` +
    (myReserveIdx >= 0 ? `, Twoja pozycja: R${myReserveIdx + 1}` : '') +
    '.';

  const getStatusInfo = (fullLabel: boolean): { label: string; variant: PillVariant } => {
    if (isCancelled) return { label: 'ODWOŁANY', variant: 'red' };
    if (isFinished) return { label: 'ZAKOŃCZONY', variant: 'neutral' };
    return {
      label: fullLabel ? (isNearestMatch ? 'NAJBLIŻSZY MECZ' : 'NADCHODZĄCY MECZ') : 'NADCHODZĄCY',
      variant: isNearestMatch ? 'solidGold' : 'blue',
    };
  };

  const handleSignUp = async () => {
    if (!currentPlayer) {
      showAlert('Błąd', 'Nie zidentyfikowano zalogowanego gracza.');
      return;
    }
    if (isCancelled) {
      showAlert('Błąd', 'Nie można zapisać się na odwołany mecz.');
      return;
    }
    if (hasMatchStarted(match.date, match.time_start)) {
      showAlert('Zapisy zamknięte', 'Mecz już się rozpoczął — nie można się na niego zapisać.');
      return;
    }
    if (noSlots) {
      showAlert('Brak miejsc', 'Wszystkie miejsca na ten mecz (skład i rezerwa) są zajęte.');
      return;
    }
    if (myRegistration || actionBusy.current) return;

    actionBusy.current = true;
    setActionLoading(true);
    let failed = false;
    let created: Awaited<ReturnType<typeof signUpForMatch>> = null;
    try {
      // Rejestracja gracza na mecz.
      created = await signUpForMatch(match.id, currentPlayer.id);
    } catch {
      failed = true;
    }
    actionBusy.current = false;
    setActionLoading(false);

    if (failed) {
      showAlert('Błąd', 'Nie udało się zapisać na mecz. Spróbuj ponownie.');
      return;
    }
    if (created) {
      const mine: Registration = {
        id: created.id,
        match_id: match.id,
        player_id: currentPlayer.id,
        is_paid: false,
        created_at: created.created_at,
        players: { full_name: currentPlayer.full_name, roles: currentPlayer.roles ?? null, is_core_roster: null, core_order: null },
      };
      pending.add((regs) => (regs.some((r) => String(r.id) === String(mine.id)) ? regs : [...regs, mine]));
    }

    setSignUpOk(isFull ? 'reserve' : 'main');
    if (signUpOkTimer.current) clearTimeout(signUpOkTimer.current);
    signUpOkTimer.current = setTimeout(() => setSignUpOk(null), 3000);

    triggerCourtFx('in');
    loadData(true);
    // Kalendarz działa równolegle z odświeżeniem; ikona pokazuje jego wynik.
    await afterSignUp(match, currentPlayer, { isFull });
    refreshInCalendar(match.id);
  };

  const handleCancel = async () => {
    if (!currentPlayer || !match || !myRegistration) return;
    if (isCancelled) {
      showAlert('Błąd', 'Nie można wypisać się z odwołanego meczu.');
      return;
    }
    if (!canCancelMatch(match.date, match.time_start)) {
      showAlert('Błąd', 'Nie można wypisać się na mniej niż 2 godziny przed meczem.');
      return;
    }

    const willPromote = cancelPromotesReserve(myStatus, waitlist.length);
    if (actionBusy.current) return;

    actionBusy.current = true;
    setActionLoading(true);
    let failed = false;
    try {
      // Anulowanie zapisów gracza na mecz.
      await cancelRegistrations([String(myRegistration.id)], currentPlayer.id);
    } catch {
      failed = true;
    }
    actionBusy.current = false;
    setActionLoading(false);

    if (failed) {
      showAlert('Błąd', 'Nie udało się wypisać z meczu. Spróbuj ponownie.');
      return;
    }
    const cancelledId = String(myRegistration.id);
    pending.add((regs) =>
      regs.some((r) => String(r.id) === cancelledId) ? regs.filter((r) => String(r.id) !== cancelledId) : regs
    );

    triggerCourtFx('out');
    loadData(true);
    // Kalendarz działa równolegle z odświeżeniem; ikona pokazuje jego wynik.
    await afterCancel(match, currentPlayer, { willPromote });
    refreshInCalendar(match.id);
  };

  const renderParticipant = (item: Registration, index: number) => {
    const isMe = isMeReg(item);
    const info = getPlayerInfo(item.players);
    const rowKind: 'own' | 'admin' | 'other' = isMe ? 'own' : info.isAdmin ? 'admin' : 'other';

    return (
      <Animated.View
        key={item.id}
        entering={FadeInDown.delay(Math.min(index, 10) * 60).duration(450)}
        layout={LinearTransition.springify()}
        style={[styles.participantRow, rowKind === 'own' && styles.participantRowOwn]}
      >
        <View style={styles.participantNumberWrap}>
          <Text style={styles.participantNumber}>{index + 1}</Text>
          {info.isCoreRoster && <View style={styles.coreRosterDot} />}
        </View>
        <View style={styles.participantAvatar}>
          <Text style={styles.participantAvatarText}>{(info.name || '?').trim().charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.participantInfo}>
          <Text style={styles.participantName} numberOfLines={1}>
            {info.name}
          </Text>
        </View>
        {rowKind === 'own' && <Text style={styles.participantTag}>Ty</Text>}
        {rowKind === 'admin' && <Text style={styles.participantTag}>Admin</Text>}
        {item.is_paid && (isMe || isViewerAdmin) ? (
          <Ionicons name="checkmark-circle-outline" size={18} color={c.greenInk} accessibilityLabel={`Opłacone ${Number(match.price_per_player)} PLN`} />
        ) : null}
      </Animated.View>
    );
  };

  const renderAnnouncement = (item: Announcement, index: number) => {
    const authorName = getAuthorName(item.players);
    return (
      <Animated.View
        key={item.id}
        entering={FadeInDown.delay(Math.min(index, 10) * 60).duration(450)}
        layout={LinearTransition.springify()}
        style={styles.notifCardWrap}
      >
        <PressableScale
          onPress={() => {
            if (originAnnouncementId && item.id === originAnnouncementId) {
              router.back();
            } else {
              router.push(`/(announcement)/${item.id}?fromMatch=${matchId ?? match.id}`);
            }
          }}
        >
          <View style={styles.notifCard}>
            <View style={styles.notifBody}>
              {item.is_pinned && <Text style={styles.notifPinned}>Przypięte</Text>}
              <Text style={styles.notifTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.notifContent} numberOfLines={2}>
                {item.content}
              </Text>
              <Text style={styles.notifFooterText} numberOfLines={1}>
                {authorName} ·{' '}
                {formatRelativeDate(item.created_at)}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.ink3} />
          </View>
        </PressableScale>
      </Animated.View>
    );
  };

  return (
    <>
    <SafeAreaView
      style={styles.safeArea}
      edges={showBack ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}
    >
      <CustomAlert {...alertProps} />
      <CustomAlert
        visible={calendarDialog === 'remove'}
        type="info"
        title="Usunąć mecz z kalendarza?"
        message="Wydarzenie zniknie z kalendarza w telefonie."
        confirmText="Usuń"
        cancelText="Anuluj"
        onClose={confirmRemoveFromCalendar}
        onCancel={() => setCalendarDialog(null)}
      />
      <CustomAlert
        visible={calendarDialog === 'permission'}
        title="Brak dostępu do kalendarza"
        message="Aby dodać mecz do kalendarza, zezwól aplikacji na dostęp do kalendarza w ustawieniach telefonu."
        confirmText="Otwórz ustawienia"
        cancelText="Anuluj"
        onClose={() => { setCalendarDialog(null); Linking.openSettings(); }}
        onCancel={() => setCalendarDialog(null)}
      />
      <CustomAlert
        visible={confirmLeave}
        title="Wypisać się z meczu?"
        message="Twoje miejsce zwolni się dla innych graczy."
        confirmText="Tak, wypisz"
        cancelText="Nie"
        onClose={() => { setConfirmLeave(false); handleCancel(); }}
        onCancel={() => setConfirmLeave(false)}
      />

      <Animated.View style={styles.flexOne} entering={!showBack ? FadeInDown.duration(340) : undefined}>
        {showBack && (
          <View style={styles.topBar}>
            <PressableScale
              onPress={() => router.back()}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel={`Wróć do: ${backLabel}`}
            >
              <Ionicons name="chevron-back" size={22} color={c.ink} />
            </PressableScale>
            <Text style={styles.topBarTitle} numberOfLines={1} accessibilityRole="header">
              Szczegóły meczu
            </Text>
          </View>
        )}

        <ScrollView style={styles.flexOne} contentContainerStyle={styles.screenScroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text style={[styles.heroLabel, { color: statusColor }]}>{getStatusInfo(true).label}</Text>
          <Text style={[styles.heroTitle, isCancelled && styles.textCancelled]} numberOfLines={2}>
            {title}
          </Text>
          <View style={styles.heroDateRow}>
            <Text style={[styles.heroDate, isCancelled && styles.textCancelled]}>
              {weekday}, {matchDay} {matchMonth}
            </Text>
            <Text style={[styles.heroTime, isCancelled && styles.textCancelled]}>
              {formatTime(match.time_start)}–{formatTime(match.time_end)}
            </Text>
          </View>

          {!isFinished && (
            <>
              <MatchCountdown c={c} target={matchInstant(match.date, match.time_start)} />
              <View style={styles.lockRow}>
                <Ionicons name="lock-closed-outline" size={16} color={c.ink3} style={styles.lockIcon} />
                <Text style={styles.lockInfo}>
                  {isCancellable
                    ? `Wypisanie możliwe do ${cancelDeadlineText}.`
                    : 'Wypis zablokowany: do meczu zostały mniej niż 2 godziny.'}
                </Text>
              </View>
              {myStatus === 'main' && !isCancelled && (
                <Text style={styles.lockHint}>
                  Możesz się wypisać najpóźniej 2 godziny przed meczem. Potem płacisz, nawet jeśli nie przyjdziesz.
                </Text>
              )}
            </>
          )}

          {isCancelled ? (
            <View style={styles.cancelledBanner}>
              <Ionicons name="alert-circle-outline" size={20} color={c.redInk} />
              <Text style={styles.cancelledBannerText}>Mecz odwołany — zapisy i płatności są zablokowane</Text>
            </View>
          ) : null}

          <View style={styles.infoGrid}>
            <View style={styles.infoFull}>
              <View style={styles.infoLabelRow}>
                <Ionicons name="location-outline" size={14} color={c.ink3} />
                <Text style={styles.infoLabel}>Miejsce</Text>
              </View>
              <Text style={[styles.infoValue, isCancelled && styles.textCancelled]} numberOfLines={2}>
                {match.location}
              </Text>
              {match.location?.trim() ? (
                <PressableScale
                  onPress={async () => { const ok = await openInGoogleMaps(match.location); if (!ok) showToast('Nie udało się otworzyć map', 'alert-circle'); }}
                  style={styles.mapsLink}
                  accessibilityRole="link"
                  accessibilityLabel={`${match.location}. Otwórz w Mapach Google`}
                >
                  <Text style={styles.mapsLinkText}>Otwórz w Mapach Google</Text>
                  <Ionicons name="arrow-up-outline" size={14} color={c.accent} style={styles.mapsLinkIcon} />
                </PressableScale>
              ) : null}
            </View>
            <View style={styles.infoRow}>
              <View style={styles.infoCell}>
                <Text style={styles.infoLabel}>Składka</Text>
                <Text style={[styles.infoNumber, isCancelled && styles.textCancelled]}>
                  {Number(match.price_per_player)}
                  <Text style={styles.infoUnit}> zł</Text>
                </Text>
                <Text style={styles.infoSub}>za mecz</Text>
              </View>
              <View style={[styles.infoCell, styles.infoCellDivider]}>
                <Text style={styles.infoLabel}>Ilość miejsc</Text>
                <Text style={styles.infoNumber}>
                  {Math.min(registrations.length, capacity)}
                  <Text style={styles.infoUnit}>/{capacity}</Text>
                </Text>
                <Text style={styles.infoSub}>
                  {waitlist.length > 0 ? `+${waitlist.length} rezerwa` : 'brak rezerwy'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.navRow}>
          <View style={styles.segmentFlex}>
            <SegmentButtons
              c={c}
              role="tab"
              options={PAGE_LABELS.map((label, k) => ({ key: String(k), label }))}
              activeKey={String(page)}
              onChange={(key) => goPage(Number(key))}
            />
          </View>
        </View>

        <ScrollView
          ref={horizontalScrollRef}
          horizontal
          pagingEnabled
          scrollEnabled={false}
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleScrollEnd}
          contentOffset={{ x: page * SCREEN_WIDTH, y: 0 }}
          onLayout={() => {
            if (pagerPositioned.current) return;
            pagerPositioned.current = true;
            horizontalScrollRef.current?.scrollTo({ x: page * SCREEN_WIDTH, animated: false });
          }}
          style={[styles.pagerScroll, pageH[page] > 0 ? { height: pageH[page] } : null]}
          contentContainerStyle={styles.pagerContent}
        >
          <View style={styles.page}>
            <View onLayout={onPageLayout(0)} style={[styles.courtPage, isCancelled && styles.pageCancelled]}>
              <CourtRoster
                c={c}
                width={SCREEN_WIDTH - space.screen * 2 - 8}
                seats={courtSeats}
                bench={benchSeats}
                summary={courtSummary}
                showCoreLegend={hasCoreRosterMembers}
                onPress={() => goPage(1)}
                accessibilityLabel={courtLabel}
                fx={courtFx}
              />
              <MvpVoting
                c={c}
                isDark={isDark}
                matchId={String(match.id)}
                date={match.date}
                timeStart={match.time_start}
                timeEnd={match.time_end ?? null}
                cancelled={isCancelled}
                squad={mvpSquad.map((r) => ({ id: String(r.player_id), name: getPlayerInfo(r.players).name }))}
                meId={myId}
              />
            </View>
          </View>

          <View style={styles.page}>
            <View onLayout={onPageLayout(1)} style={styles.pageContent}>
              <Text style={styles.sectionHeading}>
                Skład główny ({mainList.length}/{capacity})
              </Text>
              {hasCoreRosterMembers && (
                <View style={styles.legendRow}>
                  <View style={styles.coreRosterDotLegend} />
                  <Text style={styles.legendText}>stały skład</Text>
                </View>
              )}
              {mainList.length === 0 ? (
                <Text style={styles.emptySubText}>Brak zapisanych graczy.</Text>
              ) : (
                mainList.map((item, index) => renderParticipant(item, index))
              )}
              <Text style={[styles.sectionHeading, styles.sectionHeadingSpaced]}>
                Rezerwa ({waitlist.length})
              </Text>
              {myStatus === 'reserve' && !isFinished && !isCancelled && (
                <Text style={styles.reserveHint}>
                  Jesteś w kolejce. Zagrasz i zapłacisz tylko, jeśli ktoś ze składu się wypisze.
                </Text>
              )}
              {waitlist.length === 0 ? (
                <Text style={styles.emptySubText}>Brak osób na rezerwie.</Text>
              ) : (
                waitlist.map((item, index) => renderParticipant(item, index))
              )}
            </View>
          </View>

          <View style={styles.page}>
            <View onLayout={onPageLayout(2)} style={styles.pageContent}>
              <Text style={styles.sectionHeading}>Ogłoszenia o meczu</Text>
              {announcements.length === 0 ? (
                <Text style={styles.emptySubText}>Brak ogłoszeń powiązanych z tym meczem.</Text>
              ) : (
                announcements.map((item, index) => renderAnnouncement(item, index))
              )}
            </View>
          </View>
        </ScrollView>
        </ScrollView>

        {!isFinished && currentPlayer && (
          <View style={styles.footerBar} onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}>
            <View style={styles.footerRow}>
              <PressableScale
                onPress={handleCalendarPress}
                style={[styles.calendarBtn, (isCancelled || calendarBusy) && { opacity: 0.5 }]}
                accessibilityRole="button"
                accessibilityLabel={inCalendar ? 'W kalendarzu' : 'Dodaj do kalendarza'}
                disabled={isCancelled || calendarBusy}
              >
                <Ionicons name={inCalendar ? 'calendar' : 'calendar-outline'} size={20} color={inCalendar ? c.accent : c.ink2} />
              </PressableScale>
              <View style={styles.footerMain}>
                {signUpOk ? (
                  <View style={styles.signUpOkBtn} accessible accessibilityRole="text" accessibilityLiveRegion="polite" accessibilityLabel={signUpOk === 'reserve' ? 'Zapisano na listę rezerwową' : 'Zapisano na mecz'}>
                    <Ionicons name="checkmark-circle" size={20} color="#0E1433" />
                    <Text style={styles.signUpOkText}>{signUpOk === 'reserve' ? 'Zapisano na rezerwę!' : 'Zapisano na mecz!'}</Text>
                  </View>
                ) : myRegistration ? (
                  isCancellable ? (
                    <DangerButton
                      label="Wypisz się z meczu"
                      onPress={() => setConfirmLeave(true)}
                      loading={actionLoading}
                      c={c}
                      icon="exit-outline"
                    />
                  ) : (
                    <Text style={styles.lockedText}>Wypis zablokowany (&lt; 2h przed meczem)</Text>
                  )
                ) : hasStarted ? (
                  <Text style={styles.lockedText}>Zapisy zamknięte — mecz już się rozpoczął</Text>
                ) : (
                  <PrimaryButton
                    c={c}
                    label={noSlots ? 'Brak wolnych miejsc' : isFull ? 'Zapisz się na listę rezerwową' : 'Zapisz się na mecz'}
                    onPress={handleSignUp}
                    loading={actionLoading}
                    disabled={noSlots}
                  />
                )}
              </View>
            </View>
          </View>
        )}

        <ToastHost c={c} isDark={isDark} bottom={(footerHeight || 0) + 10} />
      </Animated.View>
    </SafeAreaView>
    </>
  );
}

const getStyles = (c: Palette, _isDark: boolean) =>
  StyleSheet.create({
    flexOne: { flex: 1 },
    safeArea: { flex: 1, backgroundColor: c.bg },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: c.bg,
      paddingHorizontal: 16,
    },
    emptyMainText: { fontSize: fontSize.bodyLg, color: c.ink2, textAlign: 'center', fontFamily: fonts.sans },
    retryButton: { marginTop: space.lg, minWidth: 220 },

    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 56,
      paddingLeft: 6,
      paddingRight: space.screen,
      paddingVertical: 4,
    },
    backBtn: { width: touch.min, height: touch.min, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
    topBarTitle: { flex: 1, fontSize: 18, lineHeight: 23, fontFamily: fonts.sansMedium, color: c.ink },

    hero: { paddingHorizontal: space.screen + 4, paddingTop: 8 },
    heroLabel: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.small, letterSpacing: 1.04, textTransform: 'uppercase' },
    heroTitle: { fontFamily: fonts.display, fontSize: fontSize.title, lineHeight: 32, letterSpacing: -0.58, color: c.ink, marginTop: 10 },
    textCancelled: { textDecorationLine: 'line-through', color: c.ink3 },
    lockRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 8 },
    lockIcon: { marginTop: 2 },
    lockInfo: { flex: 1, fontSize: fontSize.caption, lineHeight: 19, fontFamily: fonts.sans, color: c.ink3 },
    lockHint: { fontSize: fontSize.caption, lineHeight: 19, fontFamily: fonts.sans, color: c.ink3, marginTop: 4, marginLeft: 24 },
    reserveHint: { fontSize: fontSize.small, lineHeight: 18, fontFamily: fonts.sans, color: c.ink3, marginBottom: 8 },
    heroDateRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10, marginTop: 8 },
    heroDate: { fontFamily: fonts.displayMedium, fontSize: fontSize.lead, color: c.ink },
    heroTime: { fontFamily: fonts.sans, fontSize: fontSize.button, color: c.ink2 },

    cancelledBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginTop: 12,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: radius.sm,
      borderWidth: 1.5,
      borderColor: c.redInk,
      backgroundColor: c.tintR,
    },
    cancelledBannerText: { flex: 1, fontSize: fontSize.button, lineHeight: 20, fontFamily: fonts.sansMedium, color: c.ink },

    infoGrid: { marginTop: 14, borderTopWidth: 1, borderTopColor: c.line },
    infoFull: { paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: c.line },
    infoRow: { flexDirection: 'row' },
    infoCell: { flex: 1, paddingVertical: 7, paddingRight: 16 },
    infoCellDivider: { paddingRight: 0, paddingLeft: 16, borderLeftWidth: 1, borderLeftColor: c.line },
    infoLabel: { fontFamily: fonts.sans, fontSize: fontSize.small, lineHeight: 18, color: c.ink3 },
    infoLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    infoValue: { fontFamily: fonts.displayMedium, fontSize: fontSize.lead, lineHeight: 22, color: c.ink, marginTop: 2 },
    infoNumber: { fontFamily: fonts.display, fontSize: fontSize.number, lineHeight: 21, color: c.ink, marginTop: 1 },
    infoUnit: { fontFamily: fonts.sans, fontSize: fontSize.button, color: c.ink3 },
    infoSub: { fontFamily: fonts.sans, fontSize: fontSize.small, color: c.ink3, marginTop: 3 },
    segmentFlex: { flex: 1 },

    screenScroll: { paddingBottom: 24 },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: space.screen,
      marginTop: 14,
      borderTopWidth: 1,
      borderTopColor: c.line,
      paddingTop: 12,
      paddingBottom: 10,
    },
    pagerScroll: { flexGrow: 0 },
    pagerContent: { alignItems: 'flex-start' },
    page: { width: SCREEN_WIDTH },
    courtPage: { paddingHorizontal: space.screen + 4, paddingTop: 18, paddingBottom: 16 },
    pageCancelled: { opacity: 0.45 },
    pageContent: { paddingHorizontal: space.screen, paddingBottom: 24 },

    sectionHeading: {
      fontSize: fontSize.caption,
      fontFamily: fonts.sansMedium,
      letterSpacing: 0.96,
      textTransform: 'uppercase',
      color: c.ink3,
      marginBottom: 10,
    },
    sectionHeadingSpaced: { marginTop: 18 },
    legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4, marginBottom: 10 },
    coreRosterDotLegend: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: c.accent },
    legendText: { fontSize: fontSize.caption, fontFamily: fonts.sans, color: c.ink3 },
    emptySubText: { fontSize: fontSize.button, lineHeight: 22, color: c.ink3, fontFamily: fonts.sans, marginBottom: 10 },

    participantRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 44,
      paddingVertical: 8,
      paddingHorizontal: 6,
      borderBottomWidth: 1,
      borderBottomColor: c.line,
    },
    participantRowOwn: { backgroundColor: c.selected, borderRadius: radius.sm },
    participantNumberWrap: { width: 22 },
    participantNumber: { fontSize: fontSize.small, fontFamily: fonts.display, color: c.ink3 },
    coreRosterDot: {
      position: 'absolute',
      top: -2,
      left: 12,
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: c.accent,
    },
    participantAvatar: { width: 26, height: 26, borderRadius: radius.xs, backgroundColor: c.sunken, alignItems: 'center', justifyContent: 'center' },
    participantAvatarText: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.micro, color: c.ink },
    participantInfo: { flex: 1 },
    participantName: { fontSize: fontSize.body, fontFamily: fonts.sansMedium, color: c.ink },
    participantTag: {
      fontFamily: fonts.sansMedium,
      fontSize: fontSize.caption,
      color: c.ink2,
      borderWidth: 1,
      borderColor: c.lineStrong,
      borderRadius: radius.tag,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },

    notifCardWrap: { marginBottom: 8 },
    notifCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 14,
      paddingLeft: 16,
      paddingRight: 10,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: radius.lg,
      backgroundColor: c.card,
    },
    notifBody: { flex: 1, gap: 4 },
    notifPinned: { fontFamily: fonts.sansMedium, fontSize: fontSize.caption, letterSpacing: 0.96, textTransform: 'uppercase', color: c.ink3 },
    notifTitle: { fontSize: fontSize.bodyLg, lineHeight: 22, fontFamily: fonts.sansMedium, color: c.ink },
    notifContent: { fontSize: fontSize.body, fontFamily: fonts.sans, color: c.ink2, lineHeight: 20 },
    notifFooterText: { fontSize: fontSize.small, fontFamily: fonts.sans, color: c.ink3 },

    footerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    footerMain: { flex: 4 },
    signUpOkBtn: { minHeight: 46, borderRadius: radius.pill, backgroundColor: brand.you, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: space.xl - 2 },
    signUpOkText: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.button, color: '#0E1433' },
    calendarBtn: {
      flex: 1,
      minWidth: 48,
      height: 48,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.lineStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mapsLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3, alignSelf: 'flex-start' },
    mapsLinkText: { fontFamily: fonts.sansMedium, fontSize: fontSize.small, lineHeight: 18, color: c.accent },
    mapsLinkIcon: { transform: [{ rotate: '45deg' }] },
    footerBar: {
      paddingHorizontal: space.screen,
      paddingTop: 12,
      paddingBottom: 12,
      backgroundColor: c.card,
      borderTopWidth: 1,
      borderTopColor: c.line,
    },
    lockedText: { fontSize: fontSize.button, color: c.ink2, textAlign: 'center', fontFamily: fonts.sansMedium },
  });
