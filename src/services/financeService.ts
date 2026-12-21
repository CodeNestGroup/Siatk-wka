import { fetchMyFinanceData, fetchPlayerBalance } from '@/api/api';
import { computeMyFees, FeeSummary } from '@/lib/finance';
import { logWarn } from '@/lib/log';

export type MyFinance = { summary: FeeSummary; balance: number };

const LOAD_ERROR = 'Nie udało się wczytać finansów.';

export async function fetchMyFinance(meId: string, now: Date = new Date()): Promise<MyFinance> {
  // Saldo nie zależy od reszty — leci równolegle od początku; błąd salda = 0, jak wcześniej.
  const balancePromise = fetchPlayerBalance(meId).catch(() => 0);

  try {
    // Moje zapisy, ich mecze i składy tych meczów — jedno zapytanie. computeMyFees sam pomija
    // mecze odwołane, darmowe i jeszcze nierozpoczęte.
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
