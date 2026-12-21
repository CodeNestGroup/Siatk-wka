// Moduł do obliczania statystyk sezonowych i zarządzania danymi meczowymi.
import { MONTH_ABBR } from './format';
import { groupBy, isCancelledStatus, isMatchFinished, splitSquad } from './match-rules';

export type StatMatch = {
  id: string;
  date: string;
  timeStart?: string | null;
  timeEnd: string | null;
  price: number;
  capacity: number | null;
  maxPlayers: number | null;
  statusId: number | null;
};

export type StatReg = {
  id: string;
  matchId: string;
  playerId: string;
  createdAt: string | null;
  isPaid: boolean;
  paidFromCredit: boolean;
};

export type StatVote = {
  matchId: string;
  votedForId: string;
};

export type StatPlayer = {
  id: string;
  name: string;
  active: boolean;
  position: number | null;
};

export type RankRow = {
  id: string;
  name: string;
  position: number | null;
  matches: number;
  mvp: number;
  paid: number;
  pct: number | null;
};

// Definicja stanów kalendarza zawodnika: obecny, nieobecny, odwołany, przyszły.
export type MatchState = 'in' | 'out' | 'cx' | 'fut';

export type MonthBar = {
  key: string;
  label: string;
  mine: number;
  total: number;
};

export type MyStats = {
  matches: number;
  pct: number | null;
  mvp: number;
  paid: number;
  place: number | null;
  months: MonthBar[];
  calendar: { matchId: string; date: string; state: MatchState }[];
  streak: number;
  record: number;
};

export type SeasonStats = {
  played: number;
  ranking: RankRow[];
  my: MyStats | null;
  fees: number;
  leader: RankRow | null;
  mvpOfSeason: RankRow | null;
};

// Sprawdza, czy mecz został odwołany na podstawie jego statusu.
export function isCancelled(m: StatMatch): boolean {
  return isCancelledStatus(m.statusId);
}

// Czy mecz już się zakończył.
export function isPlayed(m: StatMatch, now: Date): boolean {
  return isMatchFinished(m.date, m.timeEnd, m.timeStart, now.getTime());
}

// Dzieli listę zapisów na główny skład i rezerwę zgodnie z limitem miejsc.
export function squadOf(
  regs: StatReg[],
  maxPlayers: number | null,
): { main: StatReg[]; reserve: StatReg[] } {
  const sorted = [...regs].sort((a, b) => {
    if (a.createdAt !== b.createdAt) {
      if (a.createdAt === null) return 1;
      if (b.createdAt === null) return -1;
      return a.createdAt < b.createdAt ? -1 : 1;
    }
    return a.id.localeCompare(b.id);
  });
  return splitSquad(sorted, maxPlayers, (r) => r.playerId);
}

// Wyznacza zwycięzców głosowania na MVP, wybierając osoby z największą liczbą głosów.
function mvpWinners(votes: StatVote[]): Set<string> {
  const counts = new Map<string, number>();
  for (const v of votes) {
    counts.set(v.votedForId, (counts.get(v.votedForId) ?? 0) + 1);
  }

  if (counts.size === 0) {
    return new Set<string>();
  }

  let maxVotes = 0;
  for (const c of counts.values()) {
    if (c > maxVotes) {
      maxVotes = c;
    }
  }

  const winners = new Set<string>();
  for (const [id, count] of counts.entries()) {
    if (count === maxVotes) {
      winners.add(id);
    }
  }
  return winners;
}

// Oblicza procentowy udział liczby A względem Z, zwracając null przy zerowym mianowniku.
export function pct(a: number, z: number): number | null {
  if (z > 0) {
    return Math.round((a / z) * 100);
  }
  return null;
}

// Główna funkcja agregująca dane do wygenerowania pełnego raportu statystycznego sezonu.
export function computeSeason({
  current,
  matches,
  regs,
  votes,
  players,
  meId,
  now,
}: {
  current: boolean;
  matches: StatMatch[];
  regs: StatReg[];
  votes: StatVote[];
  players: StatPlayer[];
  meId: string | null;
  now: Date;
}): SeasonStats {
  const sortedMatches = [...matches].sort((a, b) => a.date.localeCompare(b.date));
  const playedMatches = sortedMatches.filter((m) => !isCancelled(m) && isPlayed(m, now));
  const regsByMatch = groupBy(regs, (r) => r.matchId);
  const votesByMatch = groupBy(votes, (v) => v.matchId);
  const played = playedMatches.length;

  const playerMap = new Map<string, StatPlayer>();
  for (const p of players) {
    playerMap.set(p.id, p);
  }

  const stats = new Map<string, { matches: number; mvp: number; paid: number }>();
  const mvpCounts = new Map<string, number>();

  // Iteruje po rozegranych meczach w celu zebrania podstawowych statystyk zawodników.
  for (const m of playedMatches) {
    const mReqs = regsByMatch.get(m.id) ?? [];
    const mVotes = votesByMatch.get(m.id) ?? [];
    const { main } = squadOf(mReqs, m.maxPlayers);
    const winners = mvpWinners(mVotes);

    for (const reg of main) {
      const pid = reg.playerId;
      if (!stats.has(pid)) {
        stats.set(pid, { matches: 0, mvp: 0, paid: 0 });
      }
      const s = stats.get(pid)!;
      s.matches += 1;
      if (reg.isPaid || reg.paidFromCredit) {
        s.paid += 1;
      }
    }

    for (const winnerId of winners) {
      if (!mvpCounts.has(winnerId)) {
        mvpCounts.set(winnerId, 0);
      }
      mvpCounts.set(winnerId, mvpCounts.get(winnerId)! + 1);
    }
  }

  // Inicjuje mapę pozycji rankingowej dla aktywnych zawodników, jeśli to aktualny sezon.
  const rankingRowsMap = new Map<string, RankRow>();

  if (current) {
    for (const p of players) {
      if (p.active) {
        rankingRowsMap.set(p.id, {
          id: p.id,
          name: p.name,
          position: p.position,
          matches: 0,
          mvp: 0,
          paid: 0,
          pct: null,
        });
      }
    }
  }

  // Uzupełnia ranking o mecze i płatności zawodników.
  for (const [id, s] of stats.entries()) {
    if (!rankingRowsMap.has(id)) {
      const p = playerMap.get(id);
      rankingRowsMap.set(id, {
        id,
        name: p?.name ?? 'Zawodnik',
        position: p?.position ?? null,
        matches: 0,
        mvp: 0,
        paid: 0,
        pct: null,
      });
    }
    const row = rankingRowsMap.get(id)!;
    row.matches = s.matches;
    row.paid = s.paid;
  }

  // Dodaje liczbę tytułów MVP do odpowiednich rekordów w rankingu.
  for (const [id, count] of mvpCounts.entries()) {
    if (!rankingRowsMap.has(id)) {
      const p = playerMap.get(id);
      rankingRowsMap.set(id, {
        id,
        name: p?.name ?? 'Zawodnik',
        position: p?.position ?? null,
        matches: 0,
        mvp: 0,
        paid: 0,
        pct: null,
      });
    }
    const row = rankingRowsMap.get(id)!;
    row.mvp += count;
  }

  const rankingRows = Array.from(rankingRowsMap.values());

  // Sortuje ranking po liczbie meczów, MVP, a następnie alfabetycznie.
  rankingRows.sort((a, b) => {
    if (b.matches !== a.matches) return b.matches - a.matches;
    if (b.mvp !== a.mvp) return b.mvp - a.mvp;
    return a.name.localeCompare(b.name, 'pl');
  });

  for (const row of rankingRows) {
    row.pct = pct(row.matches, played);
  }

  let leader: RankRow | null = null;
  for (const row of rankingRows) {
    if (row.matches > 0) {
      leader = row;
      break;
    }
  }

  const mvpSorted = [...rankingRows].sort((a, b) => {
    if (b.mvp !== a.mvp) return b.mvp - a.mvp;
    if (b.matches !== a.matches) return b.matches - a.matches;
    return a.name.localeCompare(b.name, 'pl');
  });
  let mvpOfSeason: RankRow | null = null;
  for (const row of mvpSorted) {
    if (row.mvp > 0) {
      mvpOfSeason = row;
      break;
    }
  }

  let my: MyStats | null = null;
  // Generuje szczegółowe statystyki osobiste dla zalogowanego użytkownika.
  if (meId) {
    const myRow = rankingRows.find((r) => r.id === meId) ?? {
      id: meId,
      name: playerMap.get(meId)?.name ?? 'Zawodnik',
      position: playerMap.get(meId)?.position ?? null,
      matches: 0,
      mvp: 0,
      paid: 0,
      pct: null,
    };
    const place = rankingRows.findIndex((r) => r.id === meId) + 1;

    const calendar: { matchId: string; date: string; state: MatchState }[] = [];
    for (const m of sortedMatches) {
      let state: MatchState;
      if (isCancelled(m)) {
        state = 'cx';
      } else if (!isPlayed(m, now)) {
        state = 'fut';
      } else {
        const mReqs = regsByMatch.get(m.id) ?? [];
        const { main } = squadOf(mReqs, m.maxPlayers);
        const isIn = main.some((r) => r.playerId === meId);
        state = isIn ? 'in' : 'out';
      }
      calendar.push({ matchId: m.id, date: m.date, state });
    }

    // Buduje agregację miesięczną liczby rozegranych meczów przez użytkownika i ogółem.
    const monthsMap = new Map<string, { key: string; label: string; mine: number; total: number }>();
    for (const m of playedMatches) {
      const key = m.date.slice(0, 7);
      const monthIdx = parseInt(m.date.slice(5, 7), 10) - 1;
      const label = MONTH_ABBR[monthIdx] ?? '';
      if (!monthsMap.has(key)) {
        monthsMap.set(key, { key, label, mine: 0, total: 0 });
      }
      const bar = monthsMap.get(key)!;
      bar.total += 1;
      const mReqs = regsByMatch.get(m.id) ?? [];
      const { main } = squadOf(mReqs, m.maxPlayers);
      if (main.some((r) => r.playerId === meId)) {
        bar.mine += 1;
      }
    }
    const months = Array.from(monthsMap.values()).sort((a, b) => a.key.localeCompare(b.key));

    let streak = 0;
    let record = 0;
    let currentStreak = 0;

    // Oblicza serię obecności (streak) oraz rekordową serię meczów w kalendarzu.
    const playedStates = calendar.filter((c) => c.state === 'in' || c.state === 'out');

    for (const c of playedStates) {
      if (c.state === 'in') {
        currentStreak += 1;
        if (currentStreak > record) {
          record = currentStreak;
        }
      } else {
        currentStreak = 0;
      }
    }

    for (let i = playedStates.length - 1; i >= 0; i--) {
      if (playedStates[i].state === 'in') {
        streak += 1;
      } else {
        break;
      }
    }

    my = {
      matches: myRow.matches,
      pct: myRow.pct,
      mvp: myRow.mvp,
      paid: myRow.paid,
      place: place > 0 ? place : null,
      months,
      calendar,
      streak,
      record,
    };
  }

  // Sumuje opłaty gracza za rozegrane mecze.
  let fees = 0;
  for (const m of playedMatches) {
    const mReqs = regsByMatch.get(m.id) ?? [];
    const { main } = squadOf(mReqs, m.maxPlayers);
    for (const reg of main) {
      if (reg.isPaid || reg.paidFromCredit) {
        fees += m.price;
      }
    }
  }

  return {
    played,
    ranking: rankingRows,
    my,
    fees,
    leader,
    mvpOfSeason,
  };
}
