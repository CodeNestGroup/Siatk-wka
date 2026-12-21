import { fetchMyFinanceData, fetchPlayerBalance } from '@/api/api';
import { computeMyFees, FeeSummary } from '@/lib/finance';
import { logWarn } from '@/lib/log';

// Typ reprezentujący wynik operacji finansowej użytkownika.
export type MyFinance = { summary: FeeSummary; balance: number };

// Stała zawierająca komunikat błędu wyświetlany przy niepowodzeniu ładowania danych.
const LOAD_ERROR = 'Nie udało się wczytać finansów.';

// Asynchroniczna funkcja pobierająca saldo i obliczająca podsumowanie opłat dla gracza.
export async function fetchMyFinance(meId: string, now: Date = new Date()): Promise<MyFinance> {
  const balancePromise = fetchPlayerBalance(meId).catch(() => 0);

  try {
    const { myRegs, matches, squadRegs: allRegs } = await fetchMyFinanceData(meId);

    return {
      summary: computeMyFees({ meId, matches, myRegs, allRegs, now }),
      balance: await balancePromise,
    };
  } catch (err: any) {
    logWarn('Finanse:', err?.message);
    throw new Error(LOAD_ERROR);
  }
}
