import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { fetchAnnouncements, type AnnouncementListItem } from '@/api/api';

import { FALLBACK_AUTHOR, formatRelativeDate } from '@/lib/format';
import { getCategoryMeta } from '@/lib/announcement-category';
import { useAppTheme } from '@/hooks/use-theme';
import { useRefreshWhenStale } from '@/hooks/use-refresh-when-stale';
import { LIST_TTL_MS, markFresh } from '@/lib/freshness';
import { useItemBadges } from '@/hooks/use-badges';
import { fonts, fontSize, radius, space, type Palette } from '@/constants/app-theme';
import PressableScale from '@/components/ui/PressableScale';
import EmptyBox from '@/components/EmptyBox';
import Chip from '@/components/ui/Chip';

// Typ oznaczający listę ogłoszeń pobieranych z API.
type Announcement = AnnouncementListItem;

// Komponent karty pojedynczego ogłoszenia z metadanymi i akcją kliknięcia.
function AnnouncementCard({
  item,
  isNew,
  c,
  onPress,
}: {
  item: Announcement;
  isNew: boolean;
  c: Palette;
  onPress: () => void;
}) {
  const styles = getCardStyles(c);
  const category = item.announcements_category;
  const meta = getCategoryMeta(category?.name);
  const authorName = item.players?.full_name || FALLBACK_AUTHOR;
  const commentCount = item.comment_count;

  // Renderuje interfejs karty z nagłówkiem, treścią i stopką zawierającą autora oraz datę.
  return (
    <PressableScale
      onPress={onPress}
      style={styles.wrap}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${meta.label}${item.is_pinned ? ', przypięte' : ''}${isNew ? ', nowe' : ''}`}
    >
      <View style={styles.pillsRow}>
        <View style={styles.catRow}>
          <Text style={styles.catText}>{meta.label}</Text>
        </View>
        {item.is_pinned && (
          <View style={styles.catRow}>
            <Ionicons name="pin-outline" size={14} color={c.ink3} />
            <Text style={[styles.catText, { color: c.ink3 }]}>Przypięte</Text>
          </View>
        )}
        {isNew && <Text style={styles.newChip}>Nowe</Text>}
      </View>

      <View style={styles.titleRow}>
        {isNew && <View style={styles.newDot} />}
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
      </View>

      <Text style={styles.content} numberOfLines={3}>
        {item.content}
      </Text>

      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <Ionicons name="chatbubble-outline" size={16} color={c.accent} />
          <Text style={[styles.footerCommentText, { color: c.accent }]}>
            {commentCount > 0 ? `Komentarze (${commentCount})` : 'Skomentuj'}
          </Text>
        </View>
        <Text style={styles.footerMeta} numberOfLines={1}>
          {authorName} · {formatRelativeDate(item.created_at)}
        </Text>
      </View>
    </PressableScale>
  );
}

// Główny ekran wyświetlający listę ogłoszeń z obsługą ładowania i odświeżania.
export default function AnnouncementsScreen() {
  const router = useRouter();
  const { c } = useAppTheme();
  const styles = getStyles(c);
  const badges = useItemBadges('announcements');

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<number | 'all'>('all');

  // Asynchroniczna funkcja pobierająca dane i aktualizująca stan komponentu.
  const loadData = useCallback(async () => {
    const startedAt = performance.now();
    try {
      setAnnouncements(await fetchAnnouncements());
      setErrorMsg(null);
      markFresh('announcements', startedAt);
    } catch {
      setErrorMsg('Nie udało się pobrać ogłoszeń. Spróbuj ponownie później.');
    }
    setLoading(false);
  }, []);

  // Wejście na kartę zeruje jej odznakę; lista pobiera się, gdy jest starsza niż minuta (także po powrocie z tła).
  const enterBadges = badges.enter;
  useFocusEffect(
    useCallback(() => {
      enterBadges();
    }, [enterBadges])
  );
  useRefreshWhenStale('announcements', LIST_TTL_MS, loadData);

  // Obsługa gestu odświeżania listy poprzez ponowne pobranie danych.
  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Przechodzi do szczegółów ogłoszenia i oznacza je jako otwarte w statystykach.
  const handleOpen = (item: Announcement) => {
    badges.markOpened(item.id);
    router.push(`/(announcement)/${item.id}`);
  };

  // Buduje mapę unikalnych kategorii dostępnych w aktualnie pobranych ogłoszeniach.
  const uniqueCategoriesMap = new Map<number, string>();
  announcements.forEach((a) => {
    const cat = a.announcements_category;
    if (cat) uniqueCategoriesMap.set(cat.id, cat.name);
  });

  // Mapuje kategorie na ich wizualne warianty (kolory) dla filtrów.
  const categoryVariants = new Map<number, string>();
  uniqueCategoriesMap.forEach((name, id) => categoryVariants.set(id, getCategoryMeta(name).pillVariant));

  const availableFilters = [
    { key: 'all' as const, label: 'Wszystkie' },
    ...Array.from(uniqueCategoriesMap.entries()).map(([id, name]) => ({ key: id, label: name })),
  ];

  // Filtruje listę ogłoszeń zgodnie z wybranym kryterium kategorii.
  const filtered = announcements.filter((a) => (filter === 'all' ? true : a.category_id === filter));

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={c.accent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accent} />}
        ListHeaderComponent={
          <View>
            <Text style={styles.headerTitle} accessibilityRole="header">Ogłoszenia</Text>

            {errorMsg && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>Błąd wczytywania: {errorMsg}</Text>
              </View>
            )}

            {availableFilters.length > 1 && (
              <FlatList
                horizontal
                data={availableFilters}
                keyExtractor={(f) => String(f.key)}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
                renderItem={({ item }) => (
                  <Chip
                    label={item.label}
                    active={filter === item.key}
                    onPress={() => setFilter(item.key)}
                    c={c}
                  />
                )}
              />
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <EmptyBox c={c} />
            <Text style={styles.emptyText}>
              {announcements.length === 0 ? 'Brak ogłoszeń.' : 'Brak ogłoszeń spełniających kryteria.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <AnnouncementCard
            item={item}
            isNew={badges.isNew(item.id, item.created_at)}
            c={c}
            onPress={() => handleOpen(item)}
          />
        )}
      />
    </SafeAreaView>
  );
}

// Funkcja tworząca style głównego ekranu zależne od aktualnego motywu aplikacji.
const getStyles = (c: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: c.bg },
    loadingContainer: { flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' },
    listContent: { paddingHorizontal: space.screen, paddingTop: 8, paddingBottom: 24 },

    headerTitle: {
      fontFamily: fonts.display,
      fontSize: 32,
      lineHeight: 35,
      letterSpacing: -0.64,
      color: c.ink,
      paddingHorizontal: 4,
      paddingBottom: space.lg,
    },

    errorBox: {
      flexDirection: 'row',
      backgroundColor: c.tintR,
      borderRadius: radius.md,
      paddingVertical: 12,
      paddingHorizontal: 14,
      marginBottom: space.gap,
      borderWidth: 1,
      borderColor: c.redInk,
    },
    errorText: { color: c.ink, fontFamily: fonts.sans, fontSize: fontSize.body, lineHeight: 20 },

    filterRow: { gap: 8, paddingBottom: space.gap },

    emptyState: { alignItems: 'center', gap: 14, paddingVertical: 32, paddingHorizontal: 12 },
    emptyText: { fontFamily: fonts.sans, fontSize: fontSize.bodyLg, lineHeight: 24, color: c.ink2, textAlign: 'center' },
  });

// Funkcja tworząca style wewnętrzne komponentu karty ogłoszenia.
const getCardStyles = (c: Palette) =>
  StyleSheet.create({
    wrap: {
      padding: space.lg,
      marginBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: c.line,
    },
    pillsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 6, minHeight: 28, marginBottom: 8 },
    catRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    catText: {
      fontFamily: fonts.sansSemiBold,
      fontSize: fontSize.caption,
      letterSpacing: 0.96,
      textTransform: 'uppercase',
      color: c.ink2,
    },
    newChip: { fontFamily: fonts.sansSemiBold, fontSize: fontSize.caption, color: c.accent },
    titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
    newDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent, marginTop: 8 },
    title: { fontFamily: fonts.sansMedium, fontSize: fontSize.lead, lineHeight: 23, color: c.ink, flex: 1 },
    content: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: c.ink2, marginBottom: 8 },
    footer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: 12,
      rowGap: 4,
      borderTopWidth: 1,
      borderTopColor: c.line,
      marginTop: 4,
      paddingTop: space.md,
    },
    footerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    footerCommentText: { fontFamily: fonts.sansMedium, fontSize: fontSize.body, lineHeight: 20 },
    footerMeta: { marginLeft: 'auto', fontFamily: fonts.sans, fontSize: fontSize.small, lineHeight: 20, color: c.ink3, flexShrink: 1 },
  });
