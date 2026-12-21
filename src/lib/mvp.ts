// Typy głosowania na MVP i jego wyników.
export type MvpVote = { voterId: string; votedForId: string };
export type MvpTally = { counts: Record<string, number>; total: number; leaders: string[]; uniqueLeader: string | null; ranking: { id: string; votes: number }[] };
export type MvpPhase = 'before' | 'open' | 'none';

// Określa fazę głosowania na podstawie statusu meczu.
export function mvpPhase(args: { cancelled: boolean; ended: boolean }): MvpPhase {
  if (args.cancelled) {
    return 'none';
  }
  if (!args.ended) {
    return 'before';
  }
  return 'open';
}

// Sprawdza, czy dany zawodnik może oddać głos w obecnej fazie.
export function canVote(meId: string | null, squadIds: string[], phase: MvpPhase): boolean {
  return phase === 'open' && meId != null && squadIds.includes(meId);
}

// Zwraca listę kandydatów do głosowania, wykluczając samego siebie.
export function candidatesFor(meId: string | null, squadIds: string[]): string[] {
  return [...new Set(squadIds)].filter((id) => id !== meId);
}

// Waliduje poprawność głosu i zwraca komunikat błędu lub null.
export function validateVote(
  meId: string | null,
  targetId: string,
  squadIds: string[],
  phase: MvpPhase,
): string | null {
  if (phase === 'none') {
    return 'Mecz odwołany — głosowania nie ma.';
  }
  if (phase === 'before') {
    return 'Głosowanie ruszy po zakończeniu meczu.';
  }
  if (meId == null) {
    return 'Zaloguj się, aby głosować.';
  }
  if (!squadIds.includes(meId)) {
    return 'Głosują tylko zawodnicy ze składu głównego.';
  }
  if (targetId === meId) {
    return 'Nie można głosować na siebie.';
  }
  if (!squadIds.includes(targetId)) {
    return 'Można wybrać tylko zawodnika ze składu.';
  }
  return null;
}

// Znajduje ostatni oddany głos danego zawodnika w liście wszystkich.
export function myVoteOf(meId: string | null, votes: MvpVote[]): string | null {
  if (meId == null) {
    return null;
  }
  const lastVote = [...votes].reverse().find((v) => v.voterId === meId);
  return lastVote ? lastVote.votedForId : null;
}

// Liczy głosy (jeden na gracza) i układa ranking MVP.
export function tally(votes: MvpVote[]): MvpTally {
  const countMap = new Map<string, number>();
  
  const uniqueVotes = new Map<string, string>();
  for (const vote of votes) {
    uniqueVotes.set(vote.voterId, vote.votedForId);
  }

  for (const votedForId of uniqueVotes.values()) {
    countMap.set(votedForId, (countMap.get(votedForId) ?? 0) + 1);
  }
  const counts: Record<string, number> = Object.create(null);
  for (const [id, n] of countMap) counts[id] = n;

  const total = uniqueVotes.size;

  const ranking = [...countMap.entries()]
    .map(([id, votesCount]) => ({ id, votes: votesCount }))
    .sort((a, b) => {
      if (b.votes !== a.votes) {
        return b.votes - a.votes;
      }
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });

  const maxVotes = ranking.length > 0 ? ranking[0].votes : 0;
  const leaders = ranking.filter((r) => r.votes === maxVotes).map((r) => r.id);

  const uniqueLeader = leaders.length === 1 ? leaders[0] : null;

  return { counts, total, leaders, uniqueLeader, ranking };
}
