// Moduł z funkcjami pomocniczymi do obliczeń czasowych i grupowania danych meczu.
import { matchInstant, matchRange } from './matchTime';
import type { Palette } from '@/constants/app-theme';

const CANCEL_LIMIT_MS = 2 * 60 * 60 * 1000;

// Oblicza termin graniczny odwołania zapisu na mecz.
export function cancelDeadline(matchDateStr: string, matchTimeStartStr: string): Date {
  return new Date(matchInstant(matchDateStr, matchTimeStartStr).getTime() - CANCEL_LIMIT_MS);
}

// Sprawdza, czy można jeszcze anulować zapis przed upływem terminu.
export function canCancelMatch(matchDateStr: string, matchTimeStartStr: string, now: number = Date.now()): boolean {
  const deadline = cancelDeadline(matchDateStr, matchTimeStartStr).getTime();
  return !Number.isNaN(deadline) && now < deadline;
}

// Weryfikuje, czy mecz już się rozpoczął w podanym momencie czasu.
export function hasMatchStarted(dateStr: string, timeStartStr: string | null | undefined, now: number = Date.now()): boolean {
  const start = matchInstant(dateStr, timeStartStr).getTime();
  return !Number.isNaN(start) && start <= now;
}

const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000;
const CANCELLED_STATUS = 2;

// Sprawdza, czy status meczu oznacza jego odwołanie.
export function isCancelledStatus(statusId: number | null | undefined): boolean {
  return statusId === CANCELLED_STATUS;
}

// Oblicza dokładny czas zakończenia meczu na podstawie danych wejściowych.
function matchEnd(dateStr: string, timeStartStr: string | null | undefined, timeEndStr: string | null | undefined): Date {
  if (timeEndStr) return timeStartStr ? matchRange(dateStr, timeStartStr, timeEndStr).end : matchInstant(dateStr, timeEndStr);
  const start = matchInstant(dateStr, timeStartStr);
  return new Date(start.getTime() + DEFAULT_DURATION_MS);
}

// Określa, czy mecz już się zakończył w bieżącym momencie czasu.
export function isMatchFinished(
  dateStr: string,
  timeEndStr: string | null | undefined,
  timeStartStr: string | null | undefined,
  now: number = Date.now()
): boolean {
  const end = matchEnd(dateStr, timeStartStr, timeEndStr).getTime();
  return !Number.isNaN(end) && end <= now;
}

const DEFAULT_SQUAD_SIZE = 12;

// Zwraca dopuszczalny rozmiar składu, używając domyślnego jeśli brak danych.
export function squadSize(maxPlayers: number | null | undefined): number {
  return maxPlayers != null && maxPlayers > 0 ? maxPlayers : DEFAULT_SQUAD_SIZE;
}

// Oblicza całkowity limit miejsc na mecz, biorąc pod uwagę pojemność boiska.
export function totalLimit(maxPlayers: number | null | undefined, capacity: number | null | undefined): number | null {
  return capacity != null ? Math.max(capacity, squadSize(maxPlayers)) : null;
}

// Grupuje listę obiektów według wartości klucza zwróconego przez funkcję.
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

// Grupa zapisów na mecze według identyfikatora meczu.
export function groupByMatch<T extends { match_id: string }>(regs: T[]): Map<string, T[]> {
  return groupBy(regs, (r) => r.match_id);
}

// Podział zapisów na główny skład i rezerwę z uwzględnieniem unikalności zawodników.
function splitSquad<T>(
  regs: T[],
  maxPlayers: number | null | undefined,
  playerOf: (reg: T) => string
): { main: T[]; reserve: T[] } {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const reg of regs) {
    const id = playerOf(reg);
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(reg);
  }
  const limit = squadSize(maxPlayers);
  return { main: unique.slice(0, limit), reserve: unique.slice(limit) };
}

// Kolejność zapisów: wcześniejszy zapis pierwszy, przy równym czasie decyduje id (tak samo na ekranach i w rozliczeniach).
export type SignUpOrder = { createdAt: string | null; id: string };
export function compareSignUps(a: SignUpOrder, b: SignUpOrder): number {
  if (a.createdAt !== b.createdAt) {
    if (a.createdAt === null) return 1;
    if (b.createdAt === null) return -1;
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  return a.id.localeCompare(b.id);
}

// Skład i rezerwa według kolejności zapisów (sortuje kopię listy).
export function squadByOrder<T>(
  regs: T[],
  maxPlayers: number | null | undefined,
  orderOf: (reg: T) => SignUpOrder,
  playerOf: (reg: T) => string
): { main: T[]; reserve: T[] } {
  const sorted = [...regs].sort((a, b) => compareSignUps(orderOf(a), orderOf(b)));
  return splitSquad(sorted, maxPlayers, playerOf);
}

// Miejsce gracza: w składzie, na rezerwie albo null (niezapisany).
export function squadStatus<T>(squad: { main: T[]; reserve: T[] }, isMine: (reg: T) => boolean): 'main' | 'reserve' | null {
  if (squad.main.some(isMine)) return 'main';
  if (squad.reserve.some(isMine)) return 'reserve';
  return null;
}

// Czy wypis gracza ze składu przesunie pierwszą osobę z rezerwy.

// Skład i rezerwa meczu według kolejności zapisów oraz miejsce gracza (null, gdy nie jest zapisany).
export function matchSquad<T extends { id: string; player_id: string; created_at: string }>(
  regs: T[],
  maxPlayers: number | null | undefined,
  playerId: string | null
): { main: T[]; reserve: T[]; status: 'main' | 'reserve' | null } {
  const squad = squadByOrder(
    regs,
    maxPlayers,
    (r) => ({ createdAt: r.created_at, id: String(r.id) }),
    (r) => r.player_id
  );
  const status = playerId ? squadStatus(squad, (r) => r.player_id === playerId) : null;
  return { main: squad.main, reserve: squad.reserve, status };
}

// Tytuł meczu; gdy w bazie go nie ma, „Trening Siatkówki”.
export function matchTitle(match: { title?: string | null }): string {
  return match.title?.trim() || 'Trening Siatkówki';
}

// Etykieta i kolor stanu meczu na listach; odwołanie ma pierwszeństwo przed zakończeniem.
export function matchStatusLabel(isCancelled: boolean, finished: boolean, c: Palette): { label: string; color: string } {
  if (isCancelled) return { label: 'Odwołany', color: c.redInk };
  if (finished) return { label: 'Zakończony', color: c.ink3 };
  return { label: 'Nadchodzący', color: c.accent };
}
export function cancelPromotesReserve(status: 'main' | 'reserve' | null, reserveCount: number): boolean {
  return status === 'main' && reserveCount > 0;
}
