import { fetchMyFinanceData, fetchPlayerBalance } from '@/api/api';
import { computeMyFees, FeeSummary } from '@/lib/finance';
import { logWarn } from '@/lib/log';

// Wynik dla ekranu Finanse; saldo null = nie udało się go wczytać.
export type MyFinance = { summary: FeeSummary; balance: number | null };

// Stała zawierająca komunikat błędu wyświetlany przy niepowodzeniu ładowania danych.
const LOAD_ERROR = 'Nie udało się wczytać finansów.';

// Asynchroniczna funkcja pobierająca saldo i obliczająca podsumowanie opłat dla gracza.
export async function fetchMyFinance(meId: string, now: Date = new Date()): Promise<MyFinance> {
  // Saldo pobiera się osobno: jego błąd nie blokuje składek, ale ekran nie pokaże fałszywego 0 zł.
  const balancePromise = fetchPlayerBalance(meId).catch((): null => null);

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
