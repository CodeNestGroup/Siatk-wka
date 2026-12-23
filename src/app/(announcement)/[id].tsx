// Ekran ogłoszenia z komentarzami.
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRefreshWhenStale } from '@/hooks/use-refresh-when-stale';
import { LIST_TTL_MS, markFresh } from '@/lib/freshness';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { FadeInDown, LinearTransition, ZoomIn, FadeOut } from 'react-native-reanimated';

import { FALLBACK_AUTHOR, FALLBACK_PLAYER, formatMatchDate, formatTime } from '@/lib/format';
import { getCategoryMeta } from '@/lib/announcement-category';
import { isCancelledStatus, matchTitle } from '@/lib/match-rules';
import { getCurrentPlayer, type Player } from '@/lib/player';
import {
  fetchComments,
  addComment,
  deleteComment,
  fetchAnnouncementById,
  ApiError,
  type Comment,
  type AnnouncementDetail,
} from '@/api/api';
import { logWarn } from '@/lib/log';
import { showToast } from '@/lib/toast';
import { sendCommentReport, type ReportReason } from '@/lib/report';
import { createResponseOrder } from '@/lib/response-order';
import { useAppTheme } from '@/hooks/use-theme';
import { radius, space, touch, fontSize, type Palette, fonts } from '@/constants/app-theme';
import CustomAlert from '@/components/CustomAlert';
import CommentComposer from '@/components/CommentComposer';
import ReportCommentModal from '@/components/ReportCommentModal';
import { useAlert } from '@/hooks/use-alert';
import PressableScale from '@/components/ui/PressableScale';
// Komponent wyświetla szczegóły ogłoszenia z komentarzami.
import DateChip from '@/components/ui/DateChip';
import Pill from '@/components/ui/Pill';
import ToastHost from '@/components/ui/Toast';

// Jeden formater na moduł: tworzenie go przy każdym komentarzu jest kosztowne.
const dateTimeFormat = new Intl.DateTimeFormat('pl-PL', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}

function Avatar({ name, size, c }: { name: string; size: number; c: Palette }) {
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size > 40 ? 16 : 10,
        backgroundColor: c.accent,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: c.onAccent, fontFamily: fonts.sansSemiBold, fontSize: 14 }}>{initial}</Text>
    </View>
  );
}

const COMMENT_PREVIEW_LINES = 6;

// Długi komentarz (ponad 6 linii) pokazuje początek i przycisk „Pokaż więcej”.
function CommentText({ content, styles }: { content: string; styles: ReturnType<typeof getStyles> }) {
  const [lineCount, setLineCount] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const collapsible = lineCount > COMMENT_PREVIEW_LINES;

  return (
    <>
      <Text
        style={styles.commentContent}
        numberOfLines={collapsible && !expanded ? COMMENT_PREVIEW_LINES : undefined}
        onTextLayout={lineCount === 0 ? (e) => setLineCount(e.nativeEvent.lines.length) : undefined}
      >
        {content}
      </Text>

      {collapsible && (
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          style={styles.showMoreBtn}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text style={styles.showMoreText}>
            {expanded ? 'Pokaż mniej' : 'Pokaż więcej'}
          </Text>
        </Pressable>
      )}
    </>
  );
}

export default function AnnouncementDetailScreen() {
  const { id, fromMatch } = useLocalSearchParams<{ id: string; fromMatch?: string }>();
  const router = useRouter();
  const { isDark, c } = useAppTheme();
  const styles = useMemo(() => getStyles(c), [c]);

  const [announcement, setAnnouncement] = useState<AnnouncementDetail | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);

  // Komentarz, który użytkownik zgłasza (otwarte okno zgłoszenia).
  const [reportTarget, setReportTarget] = useState<Comment | null>(null);
  const [composerHeight, setComposerHeight] = useState(0);

  const { showAlert, showConfirm, alertProps } = useAlert();

  const loadedOnceRef = useRef(false);
  // Ciche odświeżenie po powrocie na ekran pobrane przed dodaniem albo usunięciem komentarza
  // nie przywraca usuniętego ani nie chowa dodanego (dodanie i usunięcie liczą się jak nowsze wczytanie).
  const [order] = useState(createResponseOrder);
  // Ładuje dane użytkownika, ogłoszenie oraz listę komentarzy.
  const loadAll = useCallback(async () => {
    if (!id) return;
    const seq = order.start();
    const startedAt = performance.now();
    // Pierwsze wczytanie ze spinnerem, każde kolejne po cichu.
    const silent = loadedOnceRef.current;
    if (!silent) setLoading(true);

    const [player, annRes, commentsRes] = await Promise.allSettled([
      getCurrentPlayer(),
      fetchAnnouncementById(id),
      fetchComments(id),
    ]);
    if (!order.accept(seq)) return;

    if (player.status === 'fulfilled' && player.value) setCurrentPlayer(player.value);

    if (annRes.status === 'rejected') {
      setLoading(false);
      if (silent) {
        // Ciche odświeżenie bez sieci: ogłoszenie zostaje na ekranie.
        showToast('Nie udało się odświeżyć ogłoszenia. Sprawdź połączenie.', 'alert-circle');
      } else {
        showAlert('Błąd', 'Nie udało się pobrać ogłoszenia.', () => router.back());
      }
      return;
    }

    setAnnouncement(annRes.value);

    if (commentsRes.status === 'fulfilled') {
      setComments(commentsRes.value);
    } else {
      logWarn('Komentarze: pobieranie', commentsRes.reason);
    }

    setLoading(false);
    loadedOnceRef.current = true;
    markFresh(`announcement:${id}`, startedAt);
  }, [id, order, router, showAlert]);

  // Dane pobierają się przy wejściu, gdy są starsze niż minuta (także po powrocie z tła).
  useRefreshWhenStale(id ? `announcement:${id}` : null, LIST_TTL_MS, loadAll);

  if (loading || !announcement) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={c.accent} />
        <CustomAlert {...alertProps} />
      </SafeAreaView>
    );
  }

  const category = announcement.announcements_category;
  const meta = getCategoryMeta(category?.name);
  const author = announcement.players;
  const authorName = author?.full_name || FALLBACK_AUTHOR;
  const linkedMatch = announcement.matches;

  const matchIsCancelled = isCancelledStatus(linkedMatch?.status_id);
  const matchWeekday = linkedMatch ? formatMatchDate(linkedMatch.date).weekday : '';

  const myComment = comments.find((cm) => cm.author_id === currentPlayer?.id);

  // Dodaje komentarz; true, gdy się udało (pole pisania wtedy się czyści).
  const handleSend = async (text: string): Promise<boolean> => {
    if (!currentPlayer) return false;
    const created = await addComment(id, currentPlayer.id, text).catch((e: any) => {
      logWarn('Komentarz: błąd dodawania', e?.message);
      showAlert('Błąd', e instanceof ApiError && e.code === 'duplicate' ? e.message : 'Nie udało się dodać komentarza.');
      return null;
    });
    if (!created) return false;
    order.accept(order.start());
    setComments((prev) => [...prev, created]);
    showToast('Dodano komentarz.', 'chatbubble-ellipses');
    return true;
  };

  // Otwiera gotowy e-mail ze zgłoszeniem komentarza do administratora.
  const handleReport = async (reason: ReportReason, note: string) => {
    const cm = reportTarget;
    setReportTarget(null);
    if (!cm) return;
    const opened = await sendCommentReport({
      announcementTitle: announcement.title,
      author: cm.players?.full_name || FALLBACK_PLAYER,
      date: formatDateTime(cm.created_at),
      content: cm.content,
      reason,
      note,
    });
    if (opened) {
      showToast('Dziękujemy. Administrator sprawdzi komentarz.', 'flag-outline');
    } else {
      showAlert('Zgłoś komentarz', 'Nie udało się otworzyć poczty. Przekaż osobie, która prowadzi Twoją drużynę, który komentarz zgłaszasz i dlaczego.');
    }
  };

  // Usuwa komentarz z widocznej listy po jego usunięciu w bazie.
  const executeDeleteComment = async (commentId: string) => {
    if (!currentPlayer) return;
    try {
      await deleteComment(commentId, currentPlayer.id);
      order.accept(order.start());
      setComments((prev) => prev.filter((cm) => cm.id !== commentId));
      showToast('Usunięto komentarz.', 'trash-outline');
    } catch (e: any) {
      logWarn('Komentarz: błąd usuwania', e?.message);
      showAlert('Błąd', 'Nie udało się usunąć komentarza.');
    }
  };

  // Pyta użytkownika o potwierdzenie przed usuwaniem komentarza.
  const confirmDeleteComment = (cm: Comment) => {
    showConfirm('Usuń komentarz', 'Czy na pewno chcesz usunąć swój komentarz?', 'Usuń', () =>
      executeDeleteComment(cm.id)
    );
  };

  // Renderuje pojedynczy komentarz z informacją o autorze i roli.
  const renderComment = (cm: Comment) => {
    const isMe = cm.author_id === currentPlayer?.id;
    const commentAuthor = cm.players;
    const commentRole = commentAuthor ? commentAuthor.roles : undefined;
    const isCommentAdmin = commentRole?.name === 'admin';
    const kind: 'own' | 'admin' | 'other' = isMe ? 'own' : isCommentAdmin ? 'admin' : 'other';
    const name = commentAuthor?.full_name || FALLBACK_PLAYER;

    return (
      <Animated.View
        key={cm.id}
        entering={ZoomIn.duration(340)}
        exiting={FadeOut.duration(220)}
        layout={LinearTransition.springify()}
        style={[
          styles.commentCard,
          kind === 'own' && styles.commentOwn,
          kind === 'admin' && styles.commentAdmin,
        ]}
      >
        <View style={styles.commentHeaderRow}>
          <Avatar name={name} size={32} c={c} />
          <View style={styles.commentAuthorCol}>
            <View style={styles.commentAuthorRow}>
              <Text style={styles.commentAuthorName} numberOfLines={1}>
                {name}
              </Text>
              {kind === 'own' && <Pill c={c} variant="green" label="Ty" />}
              {kind === 'admin' && <Pill c={c} variant="blue" label="Admin" />}
            </View>
            <Text style={styles.commentDate}>{formatDateTime(cm.created_at)}</Text>
          </View>
          {kind === 'own' ? (
            <PressableScale
              onPress={() => confirmDeleteComment(cm)}
              style={[styles.trashBtn, { backgroundColor: c.tintR }]}
              accessibilityRole="button"
              accessibilityLabel="Usuń komentarz"
            >
              <Ionicons name="trash-outline" size={18} color={c.redInk} />
            </PressableScale>
          ) : (
            <PressableScale
              onPress={() => setReportTarget(cm)}
              style={styles.reportBtn}
              accessibilityRole="button"
              accessibilityLabel={`Zgłoś komentarz: ${name}`}
            >
              <Ionicons name="flag-outline" size={16} color={c.ink3} />
              <Text style={styles.reportText}>Zgłoś</Text>
            </PressableScale>
          )}
        </View>
        <CommentText content={cm.content} styles={styles} />
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <CustomAlert {...alertProps} />
      <ReportCommentModal visible={reportTarget !== null} onCancel={() => setReportTarget(null)} onSubmit={handleReport} />

      <View style={styles.topBar}>
        <PressableScale onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Wróć">
          <Ionicons name="chevron-back" size={22} color={c.ink} />
        </PressableScale>
        <Text style={styles.topBarTitle} numberOfLines={1} accessibilityRole="header">Szczegóły ogłoszenia</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior="height"
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeInDown.duration(340)}>
            <View style={styles.article}>
              <View style={styles.pillsRow}>
                <View style={styles.catRow}>
                  <Text style={styles.catText}>{meta.label}</Text>
                </View>
                {announcement.is_pinned && (
                  <View style={styles.catRow}>
                    <Ionicons name="pin-outline" size={14} color={c.ink3} />
                    <Text style={[styles.catText, { color: c.ink3 }]}>Przypięte</Text>
                  </View>
                )}
              </View>

              <Text style={styles.title}>{announcement.title}</Text>

              <View style={styles.authorRow}>
                <Avatar name={authorName} size={32} c={c} />
                <View style={styles.authorTextCol}>
                  {/* Wyświetla nagłówek artykułu wraz z nazwą kategorii i autorem. */}
                  <Text style={styles.authorName} numberOfLines={1}>
                    {authorName}
                  </Text>
                  <Text style={styles.authorDate}>{formatDateTime(announcement.created_at)}</Text>
                </View>
              </View>

              <View style={styles.hairline} />

              <Text style={styles.content}>{announcement.content}</Text>
            </View>

            {linkedMatch && (
              <>
                <PressableScale
                  onPress={() => {
                    if (fromMatch && linkedMatch.id === fromMatch) {
                      router.back();
                    } else {
                      router.push(`/(match)/${linkedMatch.id}?from=ogloszenie&fromId=${id}`);
                    }
                  }}
                >
                  <View style={styles.miniTicketRow}>
                    <DateChip date={linkedMatch.date} c={c} />
                    <View style={styles.miniTicketCol}>
                      <Text style={styles.miniTicketLabel}>Powiązany mecz</Text>
                      <Text
                        style={[styles.miniTicketTitle, matchIsCancelled && styles.miniTicketTitleCancelled]}
                        numberOfLines={1}
                      >
                        {matchTitle(linkedMatch)}
                      </Text>
                      <Text style={styles.miniTicketMeta} numberOfLines={1}>
                        {matchWeekday} · {formatTime(linkedMatch.time_start)}–{formatTime(linkedMatch.time_end)}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={c.ink3} />
                  </View>
                </PressableScale>
              </>
            )}

            {/* Renderuje sekcję komentarzy lub informację o ich braku. */}
            <Text style={styles.sectionHeading}>Komentarze ({comments.length})</Text>
            {comments.length === 0 ? (
              <Text style={styles.emptyText}>Brak komentarzy — bądź pierwszy.</Text>
            ) : (
              comments.map((cm) => renderComment(cm))
            )}

            <View style={{ height: composerHeight + 16 }} />
          </Animated.View>
        </ScrollView>

        <View
          style={[styles.composerOuter, { backgroundColor: c.card, borderTopColor: c.line }]}
          onLayout={(e) => setComposerHeight(e.nativeEvent.layout.height)}
        >
          {/* Umożliwia pisanie nowych komentarzy w dolnym panelu. */}
          {myComment ? (
            <View style={[styles.myCommentBar, { backgroundColor: c.tintG }]}>
              <Ionicons name="checkmark-circle-outline" size={18} color={c.greenInk} />
              <Text style={[styles.myCommentText, { color: c.ink }]}>
                Dodałeś swój komentarz. Możesz go usunąć.
              </Text>
            </View>
          ) : (
            <CommentComposer c={c} onSend={handleSend} />
          )}
        </View>
      </KeyboardAvoidingView>

      <ToastHost c={c} isDark={isDark} bottom={composerHeight + 10} />
    </SafeAreaView>
  );
}

// Generuje style dla wszystkich elementów interfejsu użytkownika.
const getStyles = (c: Palette) =>
  StyleSheet.create({
    flexOne: { flex: 1 },
    safeArea: { flex: 1, backgroundColor: c.bg },
    loadingContainer: { flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' },

    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 56,
      paddingLeft: 6,
      paddingRight: space.screen,
      paddingVertical: 4,
    },
    backBtn: {
      width: touch.min,
      height: touch.min,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topBarTitle: { flex: 1, fontSize: 18, lineHeight: 23, fontFamily: fonts.sansMedium, color: c.ink },

    scrollContent: { paddingHorizontal: space.screen, paddingTop: 8, paddingBottom: 12 },

    article: { paddingTop: 4, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: c.line },
    pillsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 6, minHeight: 28 },
    catRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    catText: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.caption, letterSpacing: 0.96, textTransform: 'uppercase', color: c.ink2 },
    title: { fontSize: 26, lineHeight: 30, letterSpacing: -0.52, fontFamily: fonts.display, color: c.ink, marginTop: 12 },
    authorRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
    authorTextCol: { marginLeft: 10 },
    authorName: { fontSize: fontSize.button, fontFamily: fonts.sansMedium, color: c.ink },
    authorDate: { fontSize: fontSize.small, fontFamily: fonts.sans, color: c.ink3 },
    hairline: { height: 1, backgroundColor: c.line, marginVertical: 16 },
    content: { fontSize: fontSize.bodyLg, fontFamily: fonts.sans, color: c.ink, lineHeight: 26 },

    miniTicketRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.lg, gap: 12, borderBottomWidth: 1, borderBottomColor: c.line, marginTop: 10 },
    miniTicketCol: { flex: 1, gap: 2 },
    miniTicketLabel: { fontSize: fontSize.caption, fontFamily: fonts.sansSemiBold, letterSpacing: 0.96, textTransform: 'uppercase', color: c.accent },
    miniTicketTitle: { fontSize: fontSize.bodyLg, fontFamily: fonts.sansMedium, color: c.ink },
    miniTicketTitleCancelled: { textDecorationLine: 'line-through', color: c.ink3 },
    miniTicketMeta: { fontSize: fontSize.small, fontFamily: fonts.sans, color: c.ink3 },

    sectionHeading: {
      fontSize: fontSize.caption,
      fontFamily: fonts.sansMedium,
      letterSpacing: 0.96,
      color: c.ink3,
      textTransform: 'uppercase',
      marginTop: 24,
      marginBottom: 8,
    },
    emptyText: { fontSize: fontSize.button, lineHeight: 22, color: c.ink3, fontFamily: fonts.sans },

    commentCard: { borderBottomWidth: 1, borderBottomColor: c.line, paddingVertical: 14 },
    commentOwn: {},
    commentAdmin: {},
    commentHeaderRow: { flexDirection: 'row', alignItems: 'center', minHeight: touch.min },
    commentAuthorCol: { flex: 1, marginLeft: 10 },
    commentAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    commentAuthorName: { fontSize: fontSize.button, fontFamily: fonts.sansMedium, color: c.ink, flexShrink: 1 },
    commentDate: { fontSize: fontSize.small, fontFamily: fonts.sans, color: c.ink3 },
    trashBtn: { width: touch.min, height: touch.min, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
    commentContent: { fontSize: fontSize.button, fontFamily: fonts.sans, color: c.ink, lineHeight: 22, marginTop: 10 },
    reportBtn: { minHeight: touch.min, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, borderRadius: radius.md },
    reportText: { fontSize: fontSize.small, fontFamily: fonts.sansMedium, color: c.ink3 },
    showMoreBtn: { alignSelf: 'flex-start', paddingVertical: 6 },
    showMoreText: { fontSize: fontSize.small, fontFamily: fonts.sansMedium, color: c.accent },

    composerOuter: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1 },
    myCommentBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: touch.min,
      borderRadius: radius.sm,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    myCommentText: { fontSize: fontSize.body, lineHeight: 20, fontFamily: fonts.sans, flexShrink: 1 },
  });
