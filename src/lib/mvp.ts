export type MvpVote = { voterId: string; votedForId: string };
export type MvpTally = { counts: Record<string, number>; total: number; leaders: string[]; uniqueLeader: string | null; ranking: { id: string; votes: number }[] };
export type MvpPhase = 'before' | 'open' | 'none';

/**
 * Określa fazę głosowania na podstawie stanu meczu.
 * @param args - Obiekt z flagami cancelled i ended.
 * @returns Faza głosowania: 'none', 'before' lub 'open'.
 */
export function mvpPhase(args: { cancelled: boolean; ended: boolean }): MvpPhase {
  if (args.cancelled) {
    return 'none';
  }
  if (!args.ended) {
    return 'before';
  }
  return 'open';
}

/**
 * Sprawdza, czy użytkownik może oddać głos.
 * @param meId - ID aktualnie zalogowanego użytkownika.
 * @param squadIds - Lista ID zawodników w składzie głównym.
 * @param phase - Aktualna faza głosowania.
 * @returns true jeśli głosowanie jest otwarte, użytkownik jest zalogowany i jest w składzie.
 */
export function canVote(meId: string | null, squadIds: string[], phase: MvpPhase): boolean {
  return phase === 'open' && meId != null && squadIds.includes(meId);
}

/**
 * Zwraca listę kandydatów do głosowania dla danego użytkownika.
 * @param meId - ID aktualnie zalogowanego użytkownika.
 * @param squadIds - Lista ID zawodników w składzie głównym.
 * @returns Lista ID kandydatów bez meId (nie można głosować na siebie), zachowująca kolejność.
 */
export function candidatesFor(meId: string | null, squadIds: string[]): string[] {
  // Set usuwa duplikaty ze składu (np. podwójny zapis tego samego gracza).
  return [...new Set(squadIds)].filter((id) => id !== meId);
}

/**
 * Waliduje próbę oddania głosu.
 * @param meId - ID aktualnie zalogowanego użytkownika.
 * @param targetId - ID zawodnika, na którego głosujemy.
 * @param squadIds - Lista ID zawodników w składzie głównym.
 * @param phase - Aktualna faza głosowania.
 * @returns null jeśli głos jest poprawny, lub komunikat błędu po polsku.
 */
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

/**
 * Zwraca ID zawodnika, na którego głosował dany użytkownik.
 * @param meId - ID aktualnie zalogowanego użytkownika.
 * @param votes - Lista wszystkich oddanych głosów.
 * @returns ID głosowanego lub null, jeśli użytkownik nie głosował.
 */
export function myVoteOf(meId: string | null, votes: MvpVote[]): string | null {
  if (meId == null) {
    return null;
  }
  // Znajdź ostatni głos użytkownika (jeśli głosował wielokrotnie, ostatni jest ważny)
  const lastVote = [...votes].reverse().find((v) => v.voterId === meId);
  return lastVote ? lastVote.votedForId : null;
}

/**
 * Oblicza wyniki głosowania.
 * @param votes - Lista wszystkich oddanych głosów.
 * @returns Obiekt z wynikami: licznikami, rankingiem, liderami.
 */
export function tally(votes: MvpVote[]): MvpTally {
  // Liczniki w Map, a na wyjściu obiekt bez prototypu — id typu "constructor"/"__proto__"
  // nie zderzą się z polami Object.prototype.
  const countMap = new Map<string, number>();
  
  // Przyjmujemy, że ostatni głos danego voterId jest ważny
  const uniqueVotes = new Map<string, string>();
  for (const vote of votes) {
    uniqueVotes.set(vote.voterId, vote.votedForId);
  }

  // Policz głosy dla każdego kandydata
  for (const votedForId of uniqueVotes.values()) {
    countMap.set(votedForId, (countMap.get(votedForId) ?? 0) + 1);
  }
  const counts: Record<string, number> = Object.create(null);
  for (const [id, n] of countMap) counts[id] = n;

  const total = uniqueVotes.size;

  // Przygotuj ranking: malejąco po votes, remis po id rosnąco
  const ranking = [...countMap.entries()]
    .map(([id, votesCount]) => ({ id, votes: votesCount }))
    .sort((a, b) => {
      if (b.votes !== a.votes) {
        return b.votes - a.votes;
      }
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });

  // Znajdź liderów (maksymalna liczba głosów)
  const maxVotes = ranking.length > 0 ? ranking[0].votes : 0;
  const leaders = ranking.filter((r) => r.votes === maxVotes).map((r) => r.id);

  const uniqueLeader = leaders.length === 1 ? leaders[0] : null;

  return { counts, total, leaders, uniqueLeader, ranking };
}
