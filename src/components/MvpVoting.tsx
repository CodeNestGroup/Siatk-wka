import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import PrimaryButton from '@/components/ui/PrimaryButton';
import { fonts, type Palette } from '@/constants/app-theme';
import { mvpPhase, canVote, candidatesFor, validateVote, myVoteOf, tally, type MvpVote } from '@/lib/mvp';
import { fetchMatchVotes, castMvpVote, ApiError } from '@/api/api';
import { isMatchFinished } from '@/lib/match-rules';
import { FALLBACK_PLAYER, formatTime } from '@/lib/format';
import { courtCaption } from '@/lib/courtCaption';
import { showToast } from '@/lib/toast';

// Komponent do głosowania na MVP meczu siatkówki.
export default function MvpVoting(props: {
  c: Palette;
  isDark: boolean;
  matchId: string;
  date: string;
  timeStart: string;
  timeEnd: string | null;
  cancelled: boolean;
  squad: { id: string; name: string }[];
  meId: string | null;
}) {
  const { c, isDark, matchId, date, timeStart, timeEnd, cancelled, squad, meId } = props;

  const ended = isMatchFinished(date, timeEnd, timeStart);
  const phase = mvpPhase({ cancelled, ended });

  const squadIds = squad.map((s) => s.id);

  // Pomocnicza funkcja pobierająca nazwę zawodnika po ID ze składu.
  const nameOf = (id: string) => {
    const member = squad.find((s) => s.id === id);
    return member ? member.name : FALLBACK_PLAYER;
  };

  const [votes, setVotes] = useState<MvpVote[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Asynchroniczne wczytywanie aktualnych wyników głosowania z API.
  const load = useCallback(async () => {
    if (phase !== 'open') return;
    setLoading(true);
    try {
      const data = await fetchMatchVotes(matchId);
      setVotes(data);
    } catch (e: any) {
      setError(e instanceof ApiError ? e.message : 'Nie udało się wczytać głosowania.');
    }
    setLoading(false);
  }, [matchId, phase]);

  useEffect(() => {
    load();
  }, [load]);

  if (phase === 'none') {
    return null;
  }

  const t = tally(votes);
  const mine = myVoteOf(meId, votes);
  const mayVote = canVote(meId, squadIds, phase);

  // Walidacja i wysyłka wybranego głosu do serwera.
  const submit = async () => {
    const err = validateVote(meId, selected ?? '', squadIds, phase);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await castMvpVote(matchId, meId!, selected!);
      showToast('Głos zapisany');
      setEditing(false);
      await load();
    } catch (e: any) {
      setError(e instanceof ApiError ? e.message : 'Nie udało się zapisać głosu. Spróbuj ponownie.');
    }
    setSaving(false);
  };

  if (phase === 'before') {
    return (
      <Card c={c} isDark={isDark} style={styles.card}>
        <View style={styles.header}>
          <Ionicons name="trophy-outline" size={18} color={c.priInk} />
          <Text style={[styles.headerText, { color: c.ink }]}>MVP meczu</Text>
        </View>
        <Text style={[styles.text, { color: c.ink2 }]}>
          Głosowanie ruszy po zakończeniu meczu
          {timeEnd ? `, o ${formatTime(timeEnd)}` : ''}. Głosują zawodnicy ze składu głównego.
        </Text>
      </Card>
    );
  }

  return (
    <Card c={c} isDark={isDark} style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="trophy-outline" size={18} color={c.priInk} />
        <Text style={[styles.headerText, { color: c.ink }]}>MVP meczu</Text>
      </View>

      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={c.accent} />
        </View>
      )}

      <View style={styles.resultsContainer}>
        {t.total === 0 ? (
          <Text style={[styles.text, { color: c.ink2 }]}>Brak głosów.</Text>
        ) : (
          <>
            {/* Wyświetlanie lidera lub informacji o remisie w wynikach. */}
            {t.uniqueLeader ? (
              <View style={styles.resultRow}>
                <Ionicons name="star" size={16} color={c.priInk} />
                <Text style={[styles.text, { color: c.ink }]}>
                  Prowadzi: {nameOf(t.uniqueLeader)} ({t.counts[t.uniqueLeader]})
                </Text>
              </View>
            ) : (
              <Text style={[styles.text, { color: c.ink }]}>
                Remis: {t.leaders.map(nameOf).join(', ')}
              </Text>
            )}
            <Text style={[styles.subText, { color: c.ink3 }]}>
              Oddane głosy: {t.total}
            </Text>
          </>
        )}
      </View>

      {mayVote && mine && !editing && (
        <View style={styles.myVoteContainer}>
          <Text style={[styles.myVoteText, { color: c.greenInk }]}>
            Twój głos: {nameOf(mine)}
          </Text>
          <Chip
            label="Zmień głos"
            onPress={() => {
              setSelected(mine);
              setEditing(true);
            }}
            c={c}
            style={styles.chip}
          />
        </View>
      )}

      {mayVote && (!mine || editing) && (
        <View style={styles.voteForm}>
          <Text style={[styles.label, { color: c.ink2 }]}>Wybierz zawodnika ze składu:</Text>
          <View style={styles.chipsContainer}>
            {candidatesFor(meId, squadIds).map((id) => (
              <Chip
                key={id}
                label={courtCaption(nameOf(id)) || nameOf(id)}
                active={selected === id}
                onPress={() => setSelected(id)}
                c={c}
                style={styles.chip}
              />
            ))}
          </View>
          <PrimaryButton
            label={mine ? 'Zmień głos' : 'Oddaj głos'}
            onPress={submit}
            loading={saving}
            disabled={!selected}
            c={c}
            style={styles.button}
          />
        </View>
      )}

      {!mayVote && (
        <Text style={[styles.text, { color: c.ink3 }]}>
          Głosują tylko zawodnicy ze składu głównego.
        </Text>
      )}

      {error && <Text style={[styles.errorText, { color: c.redInk }]}>{error}</Text>}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerText: {
    fontFamily: fonts.sansBold,
    fontSize: 16,
    marginLeft: 8,
  },
  text: {
    fontFamily: fonts.sans,
    fontSize: 13,
    marginBottom: 4,
  },
  loadingContainer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  resultsContainer: {
    marginBottom: 12,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  subText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    marginTop: 4,
  },
  myVoteContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  myVoteText: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
  },
  chip: {
    marginLeft: 8,
  },
  voteForm: {
    marginTop: 8,
  },
  label: {
    fontFamily: fonts.sans,
    fontSize: 13,
    marginBottom: 8,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  button: {
    marginTop: 8,
  },
  errorText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    marginTop: 8,
  },
});
