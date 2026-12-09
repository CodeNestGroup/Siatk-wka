import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, LinearTransition, ZoomIn, FadeOut } from 'react-native-reanimated';
import { supabase } from '@/lib/supabase';
import { formatMatchDate, formatTime, isDateInPast } from '@/lib/format';
import { unwrapRelation } from '@/lib/relations';
import { getCategoryMeta } from '@/lib/announcement-category';
import { getCurrentPlayer, type Player } from '@/lib/player';
import { fetchComments, addComment, deleteComment, type Comment } from '@/services/commentService';
import { showToast } from '@/lib/toast';
import { useAppTheme } from '@/hooks/use-theme';
import { radius, space, touch, fontSize, type Palette, fonts } from '@/constants/app-theme';
import CustomAlert from '@/components/CustomAlert';
import PressableScale from '@/components/ui/PressableScale';
import DateChip from '@/components/ui/DateChip';
import Pill from '@/components/ui/Pill';
import ToastHost from '@/components/ui/Toast';

type LinkedMatch = {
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

type NestedCategory = { id: number; name: string };
type NestedAuthor = { full_name: string; roles?: { name: string } | { name: string }[] | null };

type AnnouncementDetail = {
  id: string;
  title: string;
  content: string;
  category_id: number | null;
  is_pinned: boolean;
  author_id: string;
  created_at: string;
  match_id: string | null;
  announcements_category?: NestedCategory | NestedCategory[] | null;
  matches?: LinkedMatch | LinkedMatch[] | null;
  players?: NestedAuthor | NestedAuthor[] | null;
};

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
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

function dotFor(variant: string, c: Palette): string {
  switch (variant) {
    case 'amber':
      return c.amberInk;
    case 'blue':
      return c.accent;
    case 'red':
      return c.redInk;
    case 'green':
      return c.greenInk;
    default:
      return c.ink3;
  }
}

type AlertState = {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel?: () => void;
};

const EMPTY_ALERT: AlertState = { visible: false, title: '', message: '', onConfirm: () => {} };

export default function AnnouncementDetailScreen() {
  const { id, fromMatch } = useLocalSearchParams<{ id: string; fromMatch?: string }>();
  const router = useRouter();
  const { isDark, c } = useAppTheme();
  const styles = useMemo(() => getStyles(c), [c]);

  const [announcement, setAnnouncement] = useState<AnnouncementDetail | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [composerFocused, setComposerFocused] = useState(false);
  const [composerHeight, setComposerHeight] = useState(0);

  const [alertState, setAlertState] = useState<AlertState>(EMPTY_ALERT);

  const showAlert = (title: string, message: string, onConfirm?: () => void) => {
    setAlertState({
      visible: true,
      title,
      message,
      confirmText: 'OK',
      onConfirm: () => {
        setAlertState(EMPTY_ALERT);
        onConfirm?.();
      },
    });
  };

  const showConfirm = (title: string, message: string, confirmText: string, onConfirm: () => void) => {
    setAlertState({
      visible: true,
      title,
      message,
      confirmText,
      cancelText: 'Anuluj',
      onConfirm: () => {
        setAlertState(EMPTY_ALERT);
        onConfirm();
      },
      onCancel: () => setAlertState(EMPTY_ALERT),
    });
  };

  const loadAll = useCallback(async (silent?: boolean) => {
    if (!id) return;
    // Po zapisie/wypisie z powiązanego meczu (silent=true) nie pokazujemy pełnoekranowego
    // spinnera — inaczej odmontowywał ToastHost i ucinał toast zanim zdążył się pokazać.
    if (!silent) setLoading(true);

    const [player, annRes] = await Promise.all([
      getCurrentPlayer(),
      supabase
        .from('announcements')
        .select(
          `
          id, title, content, category_id, is_pinned, author_id, created_at, match_id,
          announcements_category ( id, name ),
          matches ( id, title, date, time_start, time_end, location, max_players, capacity, price_per_player, status_id ),
          players:author_id ( full_name, roles:role_id ( name ) )
        `
        )
        .eq('id', id)
        .single(),
    ]);

    setCurrentPlayer(player);

    if (annRes.error || !annRes.data) {
      setLoading(false);
      showAlert('Błąd', 'Nie udało się pobrać ogłoszenia.', () => router.back());
      return;
    }

    const ann = annRes.data as unknown as AnnouncementDetail;
    setAnnouncement(ann);

    try {
      const commentsData = await fetchComments(id);
      setComments(commentsData);
    } catch (e) {
      console.error('Błąd pobierania komentarzy:', e);
    }

    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  if (loading || !announcement) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={c.accent} />
        <CustomAlert
          visible={alertState.visible}
          title={alertState.title}
          message={alertState.message}
          confirmText={alertState.confirmText}
          cancelText={alertState.cancelText}
          onClose={alertState.onConfirm}
          onCancel={alertState.onCancel}
        />
      </SafeAreaView>
    );
  }

  const category = unwrapRelation(announcement.announcements_category);
  const meta = getCategoryMeta(category?.name);
  const author = unwrapRelation(announcement.players);
  const authorName = author?.full_name || 'Administrator';
  const linkedMatch = unwrapRelation(announcement.matches);

  const matchIsCancelled = linkedMatch?.status_id === 2;
  const matchWeekday = linkedMatch ? formatMatchDate(linkedMatch.date).weekday : '';

  const myComment = comments.find((cm) => cm.author_id === currentPlayer?.id);

  const handleSend = async () => {
    if (!currentPlayer || !draft.trim() || sending) return;
    setSending(true);
    try {
      const created = await addComment(id, currentPlayer.id, draft.trim());
      if (created) {
        setComments((prev) => [...prev, created]);
        setDraft('');
        showToast('Dodano komentarz.', 'chatbubble-ellipses');
      }
    } catch (e: any) {
      console.warn('Komentarz: błąd dodawania', e?.message);
      showAlert('Błąd', 'Nie udało się dodać komentarza.');
    } finally {
      setSending(false);
    }
  };

  const executeDeleteComment = async (commentId: string) => {
    if (!currentPlayer) return;
    try {
      await deleteComment(commentId, currentPlayer.id);
      setComments((prev) => prev.filter((cm) => cm.id !== commentId));
      showToast('Usunięto komentarz.', 'trash-outline');
    } catch (e: any) {
      console.warn('Komentarz: błąd usuwania', e?.message);
      showAlert('Błąd', 'Nie udało się usunąć komentarza.');
    }
  };

  const confirmDeleteComment = (cm: Comment) => {
    showConfirm('Usuń komentarz', 'Czy na pewno chcesz usunąć swój komentarz?', 'Usuń', () =>
      executeDeleteComment(cm.id)
    );
  };

  const renderComment = (cm: Comment) => {
    const isMe = cm.author_id === currentPlayer?.id;
    const commentAuthor = cm.players;
    const commentRole = commentAuthor ? unwrapRelation(commentAuthor.roles) : undefined;
    const isCommentAdmin = commentRole?.name === 'admin';
    const kind: 'own' | 'admin' | 'other' = isMe ? 'own' : isCommentAdmin ? 'admin' : 'other';
    const name = commentAuthor?.full_name || 'Użytkownik';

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
          {kind === 'own' && (
            <PressableScale
              onPress={() => confirmDeleteComment(cm)}
              style={[styles.trashBtn, { backgroundColor: c.tintR }]}
              accessibilityRole="button"
              accessibilityLabel="Usuń komentarz"
            >
              <Ionicons name="trash-outline" size={18} color={c.redInk} />
            </PressableScale>
          )}
        </View>
        <Text style={styles.commentContent}>{cm.content}</Text>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <CustomAlert
        visible={alertState.visible}
        title={alertState.title}
        message={alertState.message}
        confirmText={alertState.confirmText}
        cancelText={alertState.cancelText}
        onClose={alertState.onConfirm}
        onCancel={alertState.onCancel}
      />

      <View style={styles.topBar}>
        <PressableScale onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Wróć">
          <Ionicons name="chevron-back" size={22} color={c.ink} />
        </PressableScale>
        <Text style={styles.topBarTitle} numberOfLines={1} accessibilityRole="header">Szczegóły ogłoszenia</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
                    // Ten sam zabieg co w MatchView.renderAnnouncement, w drugą stronę: jeśli to
                    // mecz, z którego przyszliśmy do tego ogłoszenia, wracamy zamiast pchać nowy
                    // ekran — zapobiega pętli mecz↔ogłoszenie rosnącej w nieskończoność na stosie.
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
                        {linkedMatch.title?.trim() || 'Trening Siatkówki'}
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
          {myComment ? (
            <View style={[styles.myCommentBar, { backgroundColor: c.tintG }]}>
              <Ionicons name="checkmark-circle-outline" size={18} color={c.greenInk} />
              <Text style={[styles.myCommentText, { color: c.ink }]}>
                Dodałeś swój komentarz. Możesz go usunąć.
              </Text>
            </View>
          ) : (
            <View style={styles.composerRow}>
              <TextInput
                style={[
                  styles.composerInput,
                  { backgroundColor: c.card2, borderColor: composerFocused ? c.accent : c.field, color: c.ink },
                ]}
                placeholder="Napisz komentarz..."
                placeholderTextColor={c.ink3}
                value={draft}
                onChangeText={setDraft}
                onFocus={() => setComposerFocused(true)}
                onBlur={() => setComposerFocused(false)}
                multiline
              />
              <PressableScale
                onPress={handleSend}
                disabled={sending || !draft.trim()}
                style={[styles.sendBtn, (sending || !draft.trim()) && styles.sendBtnDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Wyślij komentarz"
              >
                {sending ? <ActivityIndicator color={c.onAccent} /> : <Ionicons name="paper-plane-outline" size={20} color={c.onAccent} />}
              </PressableScale>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      <ToastHost c={c} isDark={isDark} bottom={composerHeight + 10} />
    </SafeAreaView>
  );
}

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
    catDot: { width: 8, height: 8, borderRadius: 4 },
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
    composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
    composerInput: {
      flex: 1,
      minHeight: 48,
      maxHeight: 120,
      borderRadius: radius.sm,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 12,
      fontFamily: fonts.sans,
      fontSize: fontSize.bodyLg,
    },
    sendBtn: {
      width: 48,
      height: 48,
      borderRadius: radius.pill,
      backgroundColor: c.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendBtnDisabled: { opacity: 0.4 },
  });
