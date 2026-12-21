// Moduł z funkcjami API do zarządzania finansami graczy.
import { db } from './client';
import { toApiError } from './errors';

// Pobiera aktualne saldo gracza z bazy danych.
export async function fetchPlayerBalance(playerId: string): Promise<number> {
  const { data, error } = await db.from('player_balances').select('balance').eq('id', playerId).maybeSingle();
  if (error) throw toApiError(error, 'saldo');
  return Number(data?.balance) || 0;
}
