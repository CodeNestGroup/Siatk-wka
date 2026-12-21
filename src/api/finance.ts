import { db } from './client';
import { toApiError } from './errors';

/** Saldo depozytu gracza. Brak wiersza = 0. */
export async function fetchPlayerBalance(playerId: string): Promise<number> {
  const { data, error } = await db.from('player_balances').select('balance').eq('id', playerId).maybeSingle();
  if (error) throw toApiError(error, 'saldo');
  return Number(data?.balance) || 0;
}
