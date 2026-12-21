import { matchInstant } from './matchTime';

import { squadOf, type StatReg } from './stats';
import { groupBy } from './match-rules';

export type FinMatch = {
  id: string;
  date: string;
  timeStart: string | null;
  title: string | null;
  price: number;
  capacity: number | null;
  maxPlayers: number | null;
  statusId: number | null;
  seasonId: string | null;
  settled: boolean;
};

export type MyReg = {
  id: string;
  matchId: string;
  isPaid: boolean;
  paidFromCredit: boolean;
  reportedAt: string | null;
  method: string | null;
};

export type FeeStatus = 'paid' | 'credit' | 'reported' | 'unpaid';

export type FeeItem = {
  matchId: string;
  date: string;
  title: string;
  amount: number;
  status: FeeStatus;
  method: string | null;
  settled: boolean;
  seasonId: string | null;
};

export type FeeSummary = {
  items: FeeItem[];
  dueAmount: number;
  dueCount: number;
  paidAmount: number;
  creditAmount: number;
};

/**
 * Sprawdza, czy mecz już się rozpoczął (czas polski). Zła data zwraca false.
 */
export function hasStarted(m: FinMatch, now: Date): boolean {
  const start = matchInstant(m.date, m.timeStart ?? '00:00');
  if (Number.isNaN(start.getTime())) return false;
  return start.getTime() <= now.getTime();
}

/**
 * Określa status składki na podstawie rejestracji gracza.
 */
function feeStatus(r: MyReg): FeeStatus {
  if (r.paidFromCredit) {
    return 'credit';
  }
  if (r.isPaid) {
    return 'paid';
  }
  if (r.reportedAt) {
    return 'reported';
  }
  return 'unpaid';
}

/**
 * Oblicza podsumowanie składek dla gracza.
 */
export function computeMyFees(args: {
  meId: string;
  matches: FinMatch[];
  myRegs: MyReg[];
  allRegs: StatReg[];
  now: Date;
}): FeeSummary {
  const { meId, matches, myRegs, allRegs, now } = args;

  // Mapa rejestracji gracza po matchId dla szybkiego dostępu
  const myRegMap = new Map<string, MyReg>();
  for (const reg of myRegs) {
    myRegMap.set(reg.matchId, reg);
  }

  const items: FeeItem[] = [];

  const regsByMatch = groupBy(allRegs, (r) => r.matchId);
  for (const m of matches) {
    // Warunki: mecz istnieje, nieodwołany, cena > 0, już się zaczął
    if (m.statusId === 2 || m.price <= 0 || !hasStarted(m, now)) {
      continue;
    }

    // Sprawdź, czy gracz był w składzie (main)
    const matchRegs = regsByMatch.get(m.id) ?? [];
    const { main } = squadOf(matchRegs, m.maxPlayers);
    const isInSquad = main.some((r) => r.playerId === meId);

    if (!isInSquad) {
      continue;
    }

    // Znajdź rejestrację gracza dla tego meczu
    const myReg = myRegMap.get(m.id);
    const status = myReg ? feeStatus(myReg) : 'unpaid';
    const method = myReg?.method ?? null;

    // Tytuł meczu lub domyślny
    const title = m.title?.trim() || 'Mecz';

    items.push({
      matchId: m.id,
      date: m.date,
      title,
      amount: m.price,
      status,
      method,
      settled: m.settled,
      seasonId: m.seasonId,
    });
  }

  // Sortuj po dacie malejąco
  items.sort((a, b) => b.date.localeCompare(a.date));

  // Oblicz podsumowania
  let dueAmount = 0;
  let dueCount = 0;
  let paidAmount = 0;
  let creditAmount = 0;

  for (const item of items) {
    if (item.status === 'unpaid' || item.status === 'reported') {
      dueAmount += item.amount;
      dueCount += 1;
    } else if (item.status === 'paid') {
      paidAmount += item.amount;
    } else if (item.status === 'credit') {
      creditAmount += item.amount;
    }
  }

  return {
    items,
    dueAmount,
    dueCount,
    paidAmount,
    creditAmount,
  };
}

/**
 * Zwraca etykietę metody płatności.
 */
export function methodLabel(method: string | null): string {
  if (!method) return '';
  const lower = method.toLowerCase();
  if (lower === 'blik') return 'BLIK';
  if (lower === 'przelew') return 'Przelew';
  if (lower === 'gotowka') return 'Gotówka';
  return '';
}

/**
 * Formatuje kwotę w PLN.
 * Zaokrągla do 2 miejsc po przecinku.
 * Jeśli liczba jest całkowita, zwraca bez przecinka.
 */
export function formatPln(n: number): string {
  if (!Number.isFinite(n)) return '—';
  const rounded = Math.round(n * 100) / 100;
  const isInteger = rounded % 1 === 0;

  if (isInteger) {
    return `${rounded} zł`;
  }

  // Formatuj z przecinkiem jako separatorem dziesiętnym
  const parts = rounded.toFixed(2).split('.');
  return `${parts[0]},${parts[1]} zł`;
}
