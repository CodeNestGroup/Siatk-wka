import { useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRefreshWhenStale } from '@/hooks/use-refresh-when-stale';
import { markFresh, SLOW_TTL_MS } from '@/lib/freshness';
import { useAppTheme } from '@/hooks/use-theme';
import { getCurrentPlayer, getSessionPlayerId } from '@/lib/player';
import { fetchMyFinance, type MyFinance } from '@/services/financeService';
import { fetchSeasons, type StatSeason } from '@/services/statsService';
import { formatPln, methodLabel, type FeeItem, type FeeStatus } from '@/lib/finance';
import { formatDateDots } from '@/lib/format';
import { showToast } from '@/lib/toast';
import Chip from '@/components/ui/Chip';
import Card from '@/components/ui/Card';
import PrimaryButton from '@/components/ui/PrimaryButton';
import { fonts, radius, space, type Palette } from '@/constants/app-theme';
import { useSecureScreen } from '@/hooks/use-secure-screen';

// Ekran finansów gracza z podsumowaniem stanu konta i historią składek.
export default function FinanseScreen() {
  useSecureScreen('finanse');
  const { c, isDark } = useAppTheme();
  const [data, setData] = useState<MyFinance | null>(null);
  const [seasons, setSeasons] = useState<StatSeason[]>([]);
  const [seasonFilter, setSeasonFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Czy dane były już na ekranie: nieudane odświeżenie w tle zostawia je i pokazuje tylko krótki komunikat.
  const loadedOnceRef = useRef(false);

  // Wczytuje dane finansowe oraz listę sezonów z bazy danych.
  // Po błędzie (np. bez sieci) następne wejście na kartę wczytuje dane od nowa.
  const load = useCallback(async () => {
    const startedAt = performance.now();
    const sessionId = getSessionPlayerId();
    if (!sessionId) {
      setErrorMsg('Nie zidentyfikowano zalogowanego gracza.');
      setLoading(false);
      return;
    }
    // Gracz, finanse i sezony pobierają się równolegle; bez potwierdzonego gracza dane są odrzucane.
    const wynik = await Promise.all([
      getCurrentPlayer(),
      fetchMyFinance(sessionId),
      fetchSeasons().catch(() => []),
    ]).catch(() => null);
    setLoading(false);
    if (!wynik) {
      if (loadedOnceRef.current) showToast('Nie udało się odświeżyć finansów. Sprawdź połączenie.', 'alert-circle');
      else setErrorMsg('Nie udało się wczytać finansów.');
      return;
    }
    const [gracz, financeData, lista] = wynik;
    if (!gracz?.id || String(gracz.id) !== sessionId) {
      setErrorMsg('Nie zidentyfikowano zalogowanego gracza.');
      return;
    }
    setData(financeData);
    setSeasons(lista);
    setErrorMsg(null);
    loadedOnceRef.current = true;
    markFresh('finance', startedAt);
  }, []);

  // „Spróbuj ponownie” jak na Starcie: stan błędu nie ma listy do pociągnięcia w dół.
  const retry = () => {
    setLoading(true);
    void load();
  };

  // Dane pobierają się przy wejściu, gdy są starsze niż 5 minut (także po powrocie z tła).
  useRefreshWhenStale('finance', SLOW_TTL_MS, load);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  if (loading && !data) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: c.bg }]}>
        <ActivityIndicator size="large" color={c.accent} style={styles.loader} />
      </SafeAreaView>
    );
  }

  if (errorMsg) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: c.bg }]}>
        <View style={styles.errorBox}>
          <Text style={[styles.errorText, { color: c.redInk }]}>{errorMsg}</Text>
          <PrimaryButton c={c} label="Spróbuj ponownie" loading={loading} onPress={retry} style={styles.retryButton} />
        </View>
      </SafeAreaView>
    );
  }

  if (!data) return null;

  // Filtruje pozycje składek według wybranego sezonu.
  const filteredItems = data.summary.items.filter(
    (item) => seasonFilter === 'all' || item.seasonId === seasonFilter
  );

  // Pobiera unikalne identyfikatory sezonów z historii.
  const availableSeasons = Array.from(
    new Set(data.summary.items.map((item) => item.seasonId).filter((id): id is string => !!id))
  );

  // Nagłówek listy: depozyt, kafelki i filtry sezonów.
  const header = (
    <>
      <Text style={[styles.header, { color: c.ink }]}>Finanse</Text>

      <Card c={c} isDark={isDark}>
        <Text style={[styles.label, { color: c.ink3 }]}>Mój depozyt</Text>
        <Text
          accessible
          accessibilityLabel={data.balance === null ? 'Depozyt: nie udało się wczytać' : `Depozyt: ${formatPln(data.balance)}`}
          style={[
            styles.balance,
            { color: data.balance !== null && data.balance < 0 ? c.redInk : c.ink },
          ]}
        >
          {data.balance === null ? '—' : formatPln(data.balance)}
        </Text>
        <Text style={[styles.desc, { color: c.ink3 }]}>
          {data.balance === null
            ? 'Nie udało się wczytać depozytu. Pociągnij w dół, aby spróbować ponownie.'
            : 'Pieniądze wpłacone z góry. Z nich płacimy za Twoje mecze.'}
        </Text>
      </Card>

      <View style={styles.row}>
        <Card c={c} isDark={isDark} style={styles.tile}>
          <Text style={[styles.label, { color: c.ink3 }]}>Do zapłaty</Text>
          <Text
            style={[
              styles.tileAmount,
              { color: data.summary.dueAmount > 0 ? c.redInk : c.ink },
            ]}
          >
            {formatPln(data.summary.dueAmount)}
          </Text>
          <Text style={[styles.tileSub, { color: c.ink3 }]}>
            {data.summary.dueCount} mecz.
          </Text>
        </Card>
        <Card c={c} isDark={isDark} style={styles.tile}>
          <Text style={[styles.label, { color: c.ink3 }]}>Opłacone</Text>
          <Text style={[styles.tileAmount, { color: c.ink }]}>
            {formatPln(data.summary.paidAmount)}
          </Text>
        </Card>
        <Card c={c} isDark={isDark} style={styles.tile}>
          <Text style={[styles.label, { color: c.ink3 }]}>Z depozytu</Text>
          <Text style={[styles.tileAmount, { color: c.ink }]}>
            {formatPln(data.summary.creditAmount)}
          </Text>
        </Card>
      </View>

      {seasons.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Chip
            key="all"
            label="Wszystkie"
            active={seasonFilter === 'all'}
            onPress={() => setSeasonFilter('all')}
            c={c}
          />
          {availableSeasons.map((seasonId) => {
            const season = seasons.find((s) => s.id === seasonId);
            if (!season) return null;
            const activeSeasonId = seasonId ?? 'all';
            return (
              <Chip
                key={seasonId}
                label={season.current ? `${season.name} · bieżący` : season.name}
                active={seasonFilter === activeSeasonId}
                onPress={() => setSeasonFilter(seasonId)}
                c={c}
              />
            );
          })}
        </ScrollView>
      )}
    </>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: c.bg }]}>
      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.matchId}
        renderItem={({ item }) => <FeeRow item={item} c={c} />}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={[styles.emptyText, { color: c.ink3 }]}>Brak składek do wyświetlenia.</Text>}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl tintColor={c.accent} refreshing={refreshing} onRefresh={onRefresh} />}
      />
    </SafeAreaView>
  );
}

// Etykieta i kolory statusu składki.
function feeStatusMeta(s: FeeStatus, method: string | null, c: Palette): { text: string; bg: string; fg: string; border?: string } {
  if (s === 'paid') return { text: 'Opłacone', bg: c.greenInk, fg: c.bg };
  if (s === 'credit') return { text: 'Z depozytu', bg: c.accent, fg: c.onAccent };
  if (s === 'reported') {
    const m = methodLabel(method);
    return { text: `Zgłoszone${m ? ' · ' + m : ''}`, bg: c.priInk, fg: '#0E1433' };
  }
  return { text: 'Do zapłaty', bg: 'transparent', fg: c.redInk, border: c.redInk };
}

// Podpowiedź przy statusie „Zgłoszone”.
const REPORTED_HINT = 'Napisałeś, że zapłaciłeś. Czekamy, aż prowadzący to potwierdzi.';

// Wiersz historii składek.
function FeeRow({ item, c }: { item: FeeItem; c: Palette }) {
  const dateStr = formatDateDots(item.date);
  const meta = feeStatusMeta(item.status, item.method, c);
  return (
    <View
      accessible
      accessibilityLabel={`${dateStr}, ${item.title}, ${formatPln(item.amount)}, ${meta.text}${item.status === 'reported' ? `. ${REPORTED_HINT}` : ''}`}
      style={[styles.itemRow, { borderBottomColor: c.line }]}
    >
      <View style={styles.itemCol1}>
        <Text style={[styles.itemDate, { color: c.ink }]}>{dateStr}</Text>
        <Text numberOfLines={1} style={[styles.itemTitle, { color: c.ink3 }]}>
          {item.title}
          {item.settled ? ' · rozliczony' : ''}
        </Text>
        {item.status === 'reported' && <Text style={[styles.itemHint, { color: c.ink3 }]}>{REPORTED_HINT}</Text>}
      </View>
      <View style={styles.itemCol2}>
        <Text style={[styles.itemAmount, { color: c.ink }]}>{formatPln(item.amount)}</Text>
        <View style={[styles.statusBadge, { backgroundColor: meta.bg }, meta.border ? { borderWidth: 1, borderColor: meta.border } : null]}>
          <Text style={[styles.statusText, { color: meta.fg }]}>
            {meta.text}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: space.screen, paddingTop: 8, paddingBottom: 32 },
  header: { fontFamily: fonts.display, fontSize: 32, lineHeight: 35, letterSpacing: -0.64, paddingHorizontal: 4, paddingBottom: 16 },
  label: { fontFamily: fonts.sans, fontSize: 13, color: 'inherit' },
  balance: { fontFamily: fonts.sansBold, fontSize: 28, marginVertical: 4 },
  desc: { fontFamily: fonts.sans, fontSize: 12 },
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  tile: { flex: 1, paddingVertical: space.md, paddingHorizontal: space.sm },
  tileAmount: { fontFamily: fonts.sansBold, fontSize: 17, marginVertical: 2 },
  tileSub: { fontFamily: fonts.sans, fontSize: 12 },
  chipRow: { gap: 8, marginVertical: 12 },
  itemRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 10, borderBottomWidth: 1 },
  itemCol1: { flex: 1 },
  itemCol2: { alignItems: 'flex-end' },
  itemDate: { fontFamily: fonts.sansMedium, fontSize: 14 },
  itemTitle: { fontFamily: fonts.sans, fontSize: 12 },
  itemHint: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, marginTop: 2, paddingBottom: 6 },
  itemAmount: { fontFamily: fonts.sansBold, fontSize: 15 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
  statusText: { fontFamily: fonts.sansBold, fontSize: 11 },
  emptyText: { fontSize: 14, textAlign: 'center', padding: 24 },
  errorBox: { padding: 24, alignItems: 'center' },
  errorText: { fontSize: 14 },
  retryButton: { marginTop: space.lg, minWidth: 220 },
  loader: { marginTop: 32 },
});
