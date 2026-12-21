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
