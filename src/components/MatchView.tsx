import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Dimensions, ActivityIndicator, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { supabase } from '@/lib/supabase';
import { formatMatchDate, formatTime, isDateInPast } from '@/lib/format';
import { getCurrentPlayer, type Player } from '@/lib/player';
import { afterSignUp, afterCancel } from '@/services/registrationService';
import { isMatchInCalendar, addMatchToCalendar, removeMatchFromCalendar, ensureCalendarPermission } from '@/services/calendarService';
import { useAppTheme } from '@/hooks/use-theme';
import { useItemBadges } from '@/hooks/use-badges';
import { unwrapRelation } from '@/lib/relations';
import { openInGoogleMaps } from '@/lib/maps';
import { showToast } from '@/lib/toast';
import { canCancelMatch } from '@/lib/match-rules';
import { radius, space, touch, fontSize, type Palette, fonts, brand } from '@/constants/app-theme';
import CustomAlert from '@/components/CustomAlert';
import PressableScale from './ui/PressableScale';
import SegmentButtons from './ui/SegmentButtons';
import Pill, { type PillVariant } from './ui/Pill';
import PrimaryButton from './ui/PrimaryButton';
import DangerButton from './ui/DangerButton';
import CourtRoster, { type CourtSeat } from './CourtRoster';

import { courtCaption, courtA11yLabel } from '@/lib/courtCaption';
import MvpVoting from './MvpVoting';
import MatchCountdown from './MatchCountdown';
import ToastHost from './ui/Toast';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Match = {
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
};

type NestedRole = { name: string } | { name: string }[] | null | undefined;
type NestedPlayer =
  | { full_name: string; roles?: NestedRole; is_core_roster?: boolean | null; core_order?: number | null }
  | { full_name: string; roles?: NestedRole; is_core_roster?: boolean | null; core_order?: number | null }[]
  | null
  | undefined;

type Registration = {
  id: string;
  match_id: string;
  player_id: string;
  is_paid: boolean;
  created_at: string;
  players?: NestedPlayer;
};

type Announcement = {
  id: string;
  title: string;
  content: string;
  category_id: number | null;
  is_pinned: boolean;
  author_id: string;
  created_at: string;
  match_id?: string | null;
  players?: NestedPlayer;
};

function getPlayerInfo(playersField: NestedPlayer): { name: string; isAdmin: boolean; isCoreRoster: boolean } {
  const p = unwrapRelation(playersField);
  if (!p) return { name: 'Nieznany gracz', isAdmin: false, isCoreRoster: false };
  const role = unwrapRelation(p.roles);
  return { name: p.full_name || 'Nieznany gracz', isAdmin: role?.name === 'admin', isCoreRoster: !!p.is_core_roster };
}

function getAuthorName(playersField: NestedPlayer): string {
  const p = unwrapRelation(playersField);
  return p?.full_name || 'Administrator';
}

type Props = {
  matchId?: string;
  showBack?: boolean;
  backLabel?: string;
  // Id ogłoszenia, z którego otwarto ten ekran (jeśli dotyczy) — patrz komentarz w renderAnnouncement.
  originAnnouncementId?: string;
};

export default function MatchView({
  matchId,
  showBack = false,
  backLabel = 'TERMINARZ',
  originAnnouncementId,
}: Props) {
  const router = useRouter();
  const { isDark, c } = useAppTheme();
  const styles = useMemo(() => getStyles(c, isDark), [c, isDark]);

  const [match, setMatch] = useState<Match | null>(null);
  // Czy to konkretnie NAJBLIŻSZY nadchodzący mecz (a nie dowolny inny) — od tego zależy, czy
  // bilet dostaje złote akcenty (jak widget "Najbliższe spotkanie" na stronie WWW) czy granatowe.
  const [isNearestMatch, setIsNearestMatch] = useState(false);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [signUpOk, setSignUpOk] = useState<null | 'main' | 'reserve'>(null);
  const signUpOkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (signUpOkTimer.current) clearTimeout(signUpOkTimer.current); }, []);

  const [page, setPage] = useState(0); // start: Boisko (z listą rezerwy pod spodem)
  const [pageH, setPageH] = useState<number[]>([0, 0, 0]);
  const [courtFx, setCourtFx] = useState<{ type: 'in' | 'out'; at: number } | null>(null);
  const fxTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerCourtFx = (type: 'in' | 'out') => {
    if (fxTimer.current) clearTimeout(fxTimer.current);
    setCourtFx({ type, at: Date.now() });
    fxTimer.current = setTimeout(() => setCourtFx(null), 2500);
  };
  useEffect(() => () => { if (fxTimer.current) clearTimeout(fxTimer.current); }, []);
  const horizontalScrollRef = useRef<ScrollView>(null);
  const pagerPositioned = useRef(false);
  const cancelledMatch = match?.status_id === 2;
  useEffect(() => {
    if (!loading && cancelledMatch) {
      setPage((p) => Math.max(1, p));
      requestAnimationFrame(() => horizontalScrollRef.current?.scrollTo({ x: SCREEN_WIDTH, animated: false }));
    }
  }, [loading, cancelledMatch]);
  const [footerHeight, setFooterHeight] = useState(0);

  const matchBadges = useItemBadges('matches');
  useEffect(() => {
    // Wejście w konkretny mecz (z dowolnego miejsca) gasi jego kropkę nowości w Terminarzu.
    if (matchId) matchBadges.markOpened(matchId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertCallback, setAlertCallback] = useState<(() => void) | null>(null);

  // stan wydarzenia w kalendarzu telefonu dla tego meczu
  const [inCalendar, setInCalendar] = useState(false);
  const [calendarBusy, setCalendarBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (!match?.id) return;
    isMatchInCalendar(match.id).then((v) => { if (!cancelled) setInCalendar(v); });
    return () => { cancelled = true; };
  }, [match?.id]);

  // Dialog usuwania meczu z kalendarza lub prośba o uprawnienia
  const [calendarDialog, setCalendarDialog] = useState<null | 'remove' | 'permission'>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const handleCalendarPress = async () => {
    if (!match || calendarBusy || match.status_id === 2) return;
    if (inCalendar) {
      setCalendarDialog('remove');
      return;
    }
    setCalendarBusy(true);
    try {
      const granted = await ensureCalendarPermission();
      if (!granted) {
        setCalendarDialog('permission');
        return;
      }
      const ok = await addMatchToCalendar({
        id: match.id,
        title: match.title,
        date: match.date,
        time_start: match.time_start,
        time_end: match.time_end,
        location: match.location,
        price_per_player: match.price_per_player,
      });
      if (ok) {
        setInCalendar(true);
        showToast('Dodano mecz do kalendarza');
      } else {
        showToast('Nie udało się dodać do kalendarza', 'alert-circle');
      }
    } catch {
      showToast('Nie udało się dodać do kalendarza', 'alert-circle');
    } finally {
      setCalendarBusy(false);
    }
  };

  const confirmRemoveFromCalendar = async () => {
    setCalendarDialog(null);
    if (!match) return;
    setCalendarBusy(true);
    try {
      await removeMatchFromCalendar(match.id);
      setInCalendar(false);
      showToast('Usunięto mecz z kalendarza');
    } catch {
      showToast('Nie udało się usunąć z kalendarza', 'alert-circle');
    } finally {
      setCalendarBusy(false);
    }
  };

  const showAlert = (title: string, message: string, onCloseCallback?: () => void) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertCallback(() => onCloseCallback || null);
    setAlertVisible(true);
  };

  const handleAlertClose = () => {
    setAlertVisible(false);
    if (alertCallback) {
      alertCallback();
      setAlertCallback(null);
    }
  };

  const loadedOnceRef = useRef(false);
  const loadData = useCallback(async (silent?: boolean) => {
    // Odświeżenie po zapisie/wypisie (silent=true) nie pokazuje pełnoekranowego spinnera —
    // inaczej podmieniało całe drzewo na <ActivityIndicator>, odmontowując ToastHost i ucinając
    // dopiero co pokazany toast z podsumowaniem akcji, zanim zdążył się pokazać na 5 sekund.
    if (!silent) setLoading(true);
    const player = await getCurrentPlayer();
    setCurrentPlayer(player);

    const matchQuery = matchId
      ? supabase.from('matches').select('*').eq('id', matchId).single()
      : supabase
          .from('matches')
          .select('*')
          .gte('date', new Date().toISOString().split('T')[0])
          .order('date', { ascending: true })
          .order('time_start', { ascending: true })
          .limit(1)
          .maybeSingle();

    const { data: matchData, error: matchError } = await matchQuery;

    if (matchError || !matchData) {
      setMatch(null);
      setLoading(false);
      if (matchId) {
        showAlert('Błąd', 'Nie udało się pobrać szczegółów meczu.', () => router.back());
      }
      return;
    }

    setMatch(matchData);

    // Ekran Start pyta od razu o najbliższy mecz, więc to co się wczyta zawsze nim jest. Ekran
    // szczegółów (z Terminarza/Moich zapisów) dostaje konkretne matchId, więc trzeba osobno
    // sprawdzić, czy akurat TEN mecz jest tym samym, co pokazałby ekran Start.
    if (!matchId) {
      setIsNearestMatch(true);
    } else {
      const { data: nearestData } = await supabase
        .from('matches')
        .select('id')
        .gte('date', new Date().toISOString().split('T')[0])
        .order('date', { ascending: true })
        .order('time_start', { ascending: true })
        .limit(1)
        .maybeSingle();
      setIsNearestMatch(nearestData?.id === matchData.id);
    }

    const { data: regsData, error: regsError } = await supabase
      .from('match_registrations')
      .select(
        'id, match_id, player_id, is_paid, created_at, players:player_id ( full_name, is_core_roster, core_order, roles:role_id ( name ) )'
      )
      .eq('match_id', matchData.id)
      .order('created_at', { ascending: true });

    if (!regsError) {
      setRegistrations(regsData ?? []);
    }

    const { data: annData, error: annError } = await supabase
      .from('announcements')
      .select(
        `
        id, title, content, category_id, is_pinned, author_id, created_at, match_id,
        players:author_id ( full_name )
      `
      )
      .eq('match_id', matchData.id);

    if (!annError && annData) {
      const sorted = [...annData].sort((a, b) => {
        if (a.is_pinned && !b.is_pinned) return -1;
        if (!a.is_pinned && b.is_pinned) return 1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
      setAnnouncements(sorted);
    }

    setLoading(false);
    loadedOnceRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  useFocusEffect(
    useCallback(() => {
      loadData(loadedOnceRef.current);
    }, [loadData])
  );

  const PAGE_LABELS = ['Boisko', 'Tabela', 'Ogłoszenia'];
  // Tabela połączona z boiskiem: boisko jest zawsze, także dla meczu odwołanego.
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
          <CustomAlert visible={alertVisible} title={alertTitle} message={alertMessage} onClose={handleAlertClose} />
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'left', 'right']}>
        <Text style={styles.emptyMainText}>Brak nadchodzących meczów w kalendarzu.</Text>
      </SafeAreaView>
    );
  }

  const isCancelled = match.status_id === 2;
  const isFinished = isDateInPast(match.date) || isCancelled;
  // Od 17.12.2026: max_players = ilu gra na boisku (skład), capacity = limit całego meczu (skład + rezerwa).
  const squadSize = match.max_players ?? match.capacity ?? 12;
  const totalLimit = match.capacity != null ? Math.max(match.capacity, squadSize) : null;
  const capacity = squadSize;
  const mainList = registrations.slice(0, squadSize);
  const waitlist = registrations.slice(squadSize);
  const isFull = registrations.length >= squadSize;
  const noSlots = totalLimit != null && registrations.length >= totalLimit;
  // Głosowanie MVP liczy skład jak WWW (capacity).
  const mvpSquad = registrations.slice(0, match.capacity ?? match.max_players ?? 12);
  const myRegistration = registrations.find((r) => String(r.player_id) === String(currentPlayer?.id));
  const isUserInMain = mainList.some((r) => String(r.player_id) === String(currentPlayer?.id));
  const isCancellable = canCancelMatch(match.date, match.time_start);
  const cancelDeadline = new Date(new Date(`${match.date}T${match.time_start}`).getTime() - 2 * 3600 * 1000);
  const cancelDeadlineText = Number.isNaN(cancelDeadline.getTime())
    ? ''
    : `${String(cancelDeadline.getDate()).padStart(2, '0')}.${String(cancelDeadline.getMonth() + 1).padStart(2, '0')}, godz. ${String(
        cancelDeadline.getHours()
      ).padStart(2, '0')}:${String(cancelDeadline.getMinutes()).padStart(2, '0')}`;
  const title = match.title?.trim() || (matchId ? 'Szczegóły Meczu' : 'Najbliższy Trening');
  const { weekday } = formatMatchDate(match.date);
  const pct = capacity > 0 ? Math.min(1, registrations.length / capacity) : 0;
  // Ikony godziny/lokalizacji złote tylko na bilecie najbliższego meczu — reszta zostaje przy
  // istniejącym jasnoniebieskim akcencie biletu (brand.ticketLabel), tak jak zwykłe wiersze
  // terminarza na stronie WWW klubu.
  const statusColor = isCancelled ? c.redInk : isFinished ? c.ink3 : c.accent;
  const { day: matchDay, month: matchMonth } = formatMatchDate(match.date);
  const hasCoreRosterMembers = registrations.some((r) => getPlayerInfo(r.players).isCoreRoster);

  const isMeReg = (r: Registration) => String(r.player_id) === String(currentPlayer?.id);
  const courtSeats: CourtSeat[] = Array.from({ length: Math.min(squadSize, 12) }, (_, k) => {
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
  const courtSummary = `Skład ${mainList.length}/${squadSize} · Rezerwa ${waitlist.length}` + (totalLimit != null ? `/${totalLimit - squadSize}` : '');
  const myMainIdx = mainList.findIndex(isMeReg);
  const myReserveIdx = waitlist.findIndex(isMeReg);
  const courtLabel =
    `Boisko: zajęte ${mainList.length} z ${Math.min(squadSize, 12)} miejsc` +
    (myMainIdx >= 0 ? `, Twoje miejsce: ${myMainIdx + 1}` : '') +
    `. Rezerwa: ${waitlist.length > 0 ? waitlist.length : 'brak'}` +
    (myReserveIdx >= 0 ? `, Twoja pozycja: R${myReserveIdx + 1}` : '') +
    '.';

  const getStatusInfo = (fullLabel: boolean): { label: string; variant: PillVariant } => {
    if (isCancelled) return { label: 'ODWOŁANY', variant: 'red' };
    if (isFinished) return { label: 'ZAKOŃCZONY', variant: 'neutral' };
    // Złoty tylko dla NAJBLIŻSZEGO meczu (tak jak widget "Najbliższe spotkanie" na stronie WWW
    // klubu) — każdy kolejny nadchodzący mecz zostaje przy granatowo-niebieskiej plakietce.
    return {
      label: fullLabel ? (isNearestMatch ? 'NAJBLIŻSZY MECZ' : 'NADCHODZĄCY MECZ') : 'NADCHODZĄCY',
      variant: isNearestMatch ? 'solidGold' : 'blue',
    };
  };

  const getUserStatusInfo = (): { label: string; variant: PillVariant } => {
    if (isCancelled) return { label: 'Mecz odwołany', variant: 'red' };
    if (!myRegistration) return { label: 'Nie jesteś zapisany', variant: 'neutral' };
    return isUserInMain
      ? { label: 'Jesteś w składzie głównym', variant: 'green' }
      : { label: 'Jesteś na liście rezerwowej', variant: 'amber' };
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
    if (noSlots) {
      showAlert('Brak miejsc', 'Wszystkie miejsca na ten mecz (skład i rezerwa) są zajęte.');
      return;
    }

    setActionLoading(true);
    const { error } = await supabase.from('match_registrations').insert({
      match_id: match.id,
      player_id: currentPlayer.id,
    });
    setActionLoading(false);

    if (error) {
      console.warn('Zapis na mecz: błąd bazy', error.message);
      showAlert('Błąd', 'Nie udało się zapisać na mecz. Spróbuj ponownie.');
      return;
    }

    setSignUpOk(isFull ? 'reserve' : 'main');
    if (signUpOkTimer.current) clearTimeout(signUpOkTimer.current);
    signUpOkTimer.current = setTimeout(() => setSignUpOk(null), 3000);

    await afterSignUp(match, currentPlayer, { isFull });
    triggerCourtFx('in');
    loadData(true);
  };

  const handleCancel = async () => {
    if (!currentPlayer || !match) return;
    if (isCancelled) {
      showAlert('Błąd', 'Nie można wypisać się z odwołanego meczu.');
      return;
    }
    if (!isCancellable) {
      showAlert('Błąd', 'Nie można wypisać się na mniej niż 2 godziny przed meczem.');
      return;
    }

    const willPromote = isUserInMain && waitlist.length > 0;

    setActionLoading(true);
    const { error } = await supabase
      .from('match_registrations')
      .delete()
      .eq('match_id', match.id)
      .eq('player_id', currentPlayer.id);
    setActionLoading(false);

    if (error) {
      console.warn('Wypis z meczu: błąd bazy', error.message);
      showAlert('Błąd', 'Nie udało się wypisać z meczu. Spróbuj ponownie.');
      return;
    }

    await afterCancel(match, currentPlayer, { willPromote });
    triggerCourtFx('out');
    loadData(true);
  };

  const renderParticipant = (item: Registration, index: number) => {
    const isMe = String(item.player_id) === String(currentPlayer?.id);
    const info = getPlayerInfo(item.players);
    // "Własny" wygrywa z "admin", jeśli to samo (spójne z regułą kart komentarzy).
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
          {/* Kropka stałego składu — to samo co żółta kropka i legenda "= stały skład" przy
              liście zawodników na stronie WWW klubu (players.is_core_roster). */}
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
        {/* Widoczne dla każdego, tak jak na stronie WWW klubu — status opłat nie jest ukrywany przed zwykłymi graczami. */}
        {item.is_paid ? (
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
            // Jeśli to ogłoszenie, z którego właśnie przyszliśmy na ten mecz, wracamy zamiast
            // pchać nowy ekran na stos — inaczej odbijanie się mecz↔ogłoszenie tworzy nieskończenie
            // rosnący stos i wyjście wymaga wielokrotnego cofania.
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
                {new Date(item.created_at).toLocaleDateString('pl-PL', {
                  day: 'numeric',
                  month: 'short',
                })}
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
      <CustomAlert visible={alertVisible} title={alertTitle} message={alertMessage} onClose={handleAlertClose} />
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
              <MatchCountdown c={c} target={new Date(`${match.date}T${match.time_start}`)} />
              <View style={styles.lockRow}>
                <Ionicons name="lock-closed-outline" size={16} color={c.ink3} style={styles.lockIcon} />
                <Text style={styles.lockInfo}>
                  {isCancellable
                    ? `Wypisanie możliwe do ${cancelDeadlineText}.`
                    : 'Wypis zablokowany: do meczu zostały mniej niż 2 godziny.'}
                </Text>
              </View>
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
            // Tylko pierwszy layout: Android potrafi zignorować contentOffset.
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
                timeEnd={match.time_end ?? null}
                cancelled={isCancelled}
                squad={mvpSquad.map((r) => ({ id: String(r.player_id), name: getPlayerInfo(r.players).name }))}
                meId={currentPlayer?.id != null ? String(currentPlayer.id) : null}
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
    closeBtn: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: c.sunken, alignItems: 'center', justifyContent: 'center' },
    topBarTitle: { flex: 1, fontSize: 18, lineHeight: 23, fontFamily: fonts.sansMedium, color: c.ink },

    hero: { paddingHorizontal: space.screen + 4, paddingTop: 8 },
    heroLabel: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.small, letterSpacing: 1.04, textTransform: 'uppercase' },
    heroTitle: { fontFamily: fonts.display, fontSize: fontSize.title, lineHeight: 32, letterSpacing: -0.58, color: c.ink, marginTop: 10 },
    textCancelled: { textDecorationLine: 'line-through', color: c.ink3 },
    lockRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 8 },
    lockIcon: { marginTop: 2 },
    lockInfo: { flex: 1, fontSize: fontSize.caption, lineHeight: 19, fontFamily: fonts.sans, color: c.ink3 },
    heroDateRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10, marginTop: 8 },
    heroDate: { fontFamily: fonts.displayMedium, fontSize: fontSize.lead, color: c.ink },
    heroTime: { fontFamily: fonts.sans, fontSize: fontSize.button, color: c.ink2 },
    userStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
    userStatusText: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.body },

    // Zastępuje status zapisu, gdy mecz jest odwołany.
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

    segmentWrap: { paddingHorizontal: space.screen, marginTop: 14, marginBottom: 12 },
    segmentRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    segmentFlex: { flex: 1 },
    expandBtn: { width: touch.min, height: touch.min, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },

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
    navSide: { width: touch.min, height: touch.min },
    navSideEnd: { alignItems: 'flex-end' },
    navBtn: {
      width: touch.min,
      height: touch.min,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.lineStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dotsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.ink3 },
    dotOn: { width: 26, backgroundColor: c.accent },
    pagerScroll: { flexGrow: 0 },
    pagerContent: { alignItems: 'flex-start' },
    page: { width: SCREEN_WIDTH },
    courtPage: { paddingHorizontal: space.screen + 4, paddingTop: 18, paddingBottom: 16 },
    pageCancelled: { opacity: 0.45 },
    tableHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: touch.min, marginBottom: 6 },
    tableHeaderText: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 },
    tableTitle: { fontSize: 17, lineHeight: 22, fontFamily: fonts.sansMedium, color: c.ink },
    tableCount: { fontSize: 20, lineHeight: 24, fontFamily: fonts.display, color: c.ink },
    tableCountMuted: { color: c.ink3 },
    tableReserve: { fontSize: fontSize.caption, fontFamily: fonts.sans, color: c.ink3 },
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

    rosterModalSafeArea: { flex: 1, backgroundColor: c.bg },
    rosterModalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingLeft: 20,
      paddingRight: 12,
      paddingTop: 14,
      paddingBottom: 8,
    },
    rosterModalTitle: { fontSize: 28, lineHeight: 31, fontFamily: fonts.display, color: c.ink },
    rosterModalContent: { paddingHorizontal: space.screen, paddingBottom: 24 },
  });
