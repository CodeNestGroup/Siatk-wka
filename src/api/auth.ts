import { db } from './client';
import { toApiError } from './errors';
import type { ChangePasswordResult, LoginResult } from './types';
import { normalizeEmail, normalizeInput } from '@/lib/validation';

// Logowanie i konta. Nie używamy Supabase Auth — to zwykły Postgres: hasła są haszowane
// (bcrypt/pgcrypto) triggerem w bazie, a weryfikację robią funkcje RPC po stronie serwera.

/**
 * Sprawdza e-mail i hasło. Nigdy nie zwraca hasła ani hasha.
 * Rzuca ApiError tylko przy błędzie połączenia; złe dane = { ok: false }.
 */
export async function verifyLogin(email: string, password: string): Promise<LoginResult> {
  const { data, error } = await db.rpc('verify_login', {
    p_email: normalizeEmail(email),
    p_password: password,
  });
  if (error) throw toApiError(error, 'logowanie');
  if (!data || data.error) {
    // role_id = 3 ("pending") = konto czeka na akceptację admina.
    return { ok: false, reason: data?.error === 'pending' ? 'pending' : 'invalid' };
  }
  return { ok: true, playerId: String(data.id) };
}

/** Atomowo sprawdza stare hasło i ustawia nowe. Rzuca ApiError przy błędzie połączenia. */
export async function changePassword(
  playerId: string,
  oldPassword: string,
  newPassword: string
): Promise<ChangePasswordResult> {
  const { data, error } = await db.rpc('change_player_password', {
    p_player_id: playerId,
    p_old_password: oldPassword,
    p_new_password: newPassword,
  });
  if (error) throw toApiError(error, 'zmiana hasła');
  if (data?.error === 'wrong_password') return 'wrong_password';
  if (data?.error) return 'failed';
  return 'ok';
}

/** Czy e-mail / nazwa są już zajęte (obie kolumny są UNIQUE). Oba sprawdzenia lecą równolegle. */
export async function checkRegistrationAvailability(
  email: string,
  fullName: string
): Promise<{ emailTaken: boolean; nameTaken: boolean }> {
  const [byEmail, byName] = await Promise.all([
    db.from('players').select('id').eq('email', normalizeEmail(email)).limit(1),
    db.from('players').select('id').eq('full_name', normalizeInput(fullName)).limit(1),
  ]);
  if (byEmail.error) throw toApiError(byEmail.error, 'rejestracja: sprawdzenie e-maila');
  if (byName.error) throw toApiError(byName.error, 'rejestracja: sprawdzenie nazwy');
  return {
    emailTaken: (byEmail.data?.length ?? 0) > 0,
    nameTaken: (byName.data?.length ?? 0) > 0,
  };
}

/**
 * Tworzy konto (domyślnie w roli "pending"). Hasło idzie jawnym tekstem tylko w tym zapytaniu —
 * trigger w bazie zamienia je na hash bcrypt przed zapisem. Zwraca id nowego gracza.
 */
export async function registerPlayer(input: {
  fullName: string;
  email: string;
  phone: string | null;
  password: string;
}): Promise<string> {
  const { data, error } = await db
    .from('players')
    .insert({
      full_name: normalizeInput(input.fullName),
      email: normalizeEmail(input.email),
      phone: input.phone ? normalizeInput(input.phone) : null,
      password: input.password,
    })
    .select('id')
    .single();
  if (error || !data) throw toApiError(error, 'rejestracja: zapis');
  return String(data.id);
}
