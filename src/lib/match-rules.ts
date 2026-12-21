// Wspólne reguły czasu meczów. Godziny z bazy liczymy w czasie polskim (lib/matchTime.ts),
// więc zmiana strefy czasowej w telefonie nie zmienia terminów.
// UWAGA: to tylko podpowiedź dla UI — wiążąco reguły musi pilnować serwer.
import { matchInstant, matchRange } from './matchTime';

const CANCEL_LIMIT_MS = 2 * 60 * 60 * 1000;

/** Termin, do którego można się wypisać (2 h przed startem). Zła data → Date z NaN. */
export function cancelDeadline(matchDateStr: string, matchTimeStartStr: string): Date {
  return new Date(matchInstant(matchDateStr, matchTimeStartStr).getTime() - CANCEL_LIMIT_MS);
}

/** Czy wciąż można się wypisać: musi zostać więcej niż 2 h do startu meczu. Zła data → false. */
export function canCancelMatch(matchDateStr: string, matchTimeStartStr: string, now: number = Date.now()): boolean {
  const deadline = cancelDeadline(matchDateStr, matchTimeStartStr).getTime();
  return !Number.isNaN(deadline) && now < deadline;
}

/** Czy mecz już się zaczął. Zła data → false. */
export function hasMatchStarted(dateStr: string, timeStartStr: string, now: number = Date.now()): boolean {
  const start = matchInstant(dateStr, timeStartStr).getTime();
  return !Number.isNaN(start) && start <= now;
}

/** Czy mecz się już zakończył (od godziny końca, z fallbackiem na start; mecz przez północ kończy się następnego dnia). */
export function isMatchFinished(dateStr: string, timeEndStr: string, timeStartStr: string, now: number = Date.now()): boolean {
  const start = timeStartStr || timeEndStr || '23:59';
  const { end } = matchRange(dateStr, start, timeEndStr || start);
  return !Number.isNaN(end.getTime()) && end.getTime() < now;
}

// ── Skład i limity zapisów ─────────────────────────────────────────────────────
// max_players = ilu gra na boisku (skład główny), capacity = limit całego meczu (skład + rezerwa).
// Np. max_players 12, capacity 16 → 12 w składzie, max 4 na ławce rezerwowej, dalej zapisy zamknięte.
// Kolejność zapisów (created_at) decyduje, kto jest w składzie. W bazie nie ma flagi "rezerwa".
const DEFAULT_SQUAD_SIZE = 12;

/** Ilu gra w składzie głównym (max_players). */
export function squadSize(maxPlayers: number | null | undefined): number {
  return maxPlayers != null && maxPlayers > 0 ? maxPlayers : DEFAULT_SQUAD_SIZE;
}

/** Limit wszystkich zapisów (capacity, nie mniej niż skład). null = brak limitu rezerwy. */
export function totalLimit(maxPlayers: number | null | undefined, capacity: number | null | undefined): number | null {
  return capacity != null ? Math.max(capacity, squadSize(maxPlayers)) : null;
}

/** Grupuje elementy po kluczu jednym przejściem (kolejność w grupie = kolejność wejścia). */
export function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  }
  return map;
}

/** Zapisy pogrupowane po match_id. */
export function groupByMatch<T extends { match_id: string }>(regs: T[]): Map<string, T[]> {
  return groupBy(regs, (r) => r.match_id);
}
