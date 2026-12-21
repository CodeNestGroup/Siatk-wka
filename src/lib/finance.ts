import { squadOf, type StatReg } from './stats';
import { groupBy, hasMatchStarted, isCancelledStatus } from './match-rules';

// Definicja typu reprezentującego mecz z perspektywy finansowej.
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

// Typ zapisu (rezerwacji) użytkownika na konkretny mecz.
export type MyReg = {
  id: string;
  matchId: string;
  isPaid: boolean;
  paidFromCredit: boolean;
  reportedAt: string | null;
  method: string | null;
};

// Stan płatności za udział w meczu.
export type FeeStatus = 'paid' | 'credit' | 'reported' | 'unpaid';

// Pojedynczy element zestawienia finansowego meczu.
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

// Podsumowanie wszystkich należności i wpłat użytkownika.
export type FeeSummary = {
  items: FeeItem[];
  dueAmount: number;
  dueCount: number;
  paidAmount: number;
  creditAmount: number;
};

// Wyznacza stan płatności na podstawie danych zapisu.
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

// Oblicza pełne zestawienie finansowe dla zalogowanego użytkownika.
export function computeMyFees(args: {
  meId: string;
  matches: FinMatch[];
  myRegs: MyReg[];
  allRegs: StatReg[];
  now: Date;
}): FeeSummary {
  const { meId, matches, myRegs, allRegs, now } = args;

  const myRegMap = new Map<string, MyReg>();
  for (const reg of myRegs) {
    myRegMap.set(reg.matchId, reg);
  }

  const items: FeeItem[] = [];

  // Grupuje zapisy według meczów.
  const regsByMatch = groupBy(allRegs, (r) => r.matchId);
  for (const m of matches) {
    if (isCancelledStatus(m.statusId) || m.price <= 0 || !hasMatchStarted(m.date, m.timeStart ?? '00:00', now.getTime())) {
      continue;
    }

    const matchRegs = regsByMatch.get(m.id) ?? [];
    const { main } = squadOf(matchRegs, m.maxPlayers);
    const isInSquad = main.some((r) => r.playerId === meId);

    if (!isInSquad) {
      continue;
    }

    const myReg = myRegMap.get(m.id);
    const status = myReg ? feeStatus(myReg) : 'unpaid';
    const method = myReg?.method ?? null;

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

  // Sortuje pozycje po dacie od najnowszych do najstarszych.
  items.sort((a, b) => b.date.localeCompare(a.date));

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

// Zwraca czytelny polski opis metody płatności lub pusty ciąg.
export function methodLabel(method: string | null): string {
  if (!method) return '';
  const lower = method.toLowerCase();
  if (lower === 'blik') return 'BLIK';
  if (lower === 'przelew') return 'Przelew';
  if (lower === 'gotowka') return 'Gotówka';
  return '';
}

// Formatuje kwotę w formacie walutowym PLN z obsługą ułamków.
export function formatPln(n: number): string {
  if (!Number.isFinite(n)) return '—';
  const rounded = Math.round(n * 100) / 100;
  const isInteger = rounded % 1 === 0;

  if (isInteger) {
    return `${rounded} zł`;
  }

  const parts = rounded.toFixed(2).split('.');
  return `${parts[0]},${parts[1]} zł`;
}
