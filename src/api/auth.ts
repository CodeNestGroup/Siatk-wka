// Moduł obsługi uwierzytelniania i rejestracji graczy w Supabase.
import { db } from './client';
import { toApiError } from './errors';
import type { ChangePasswordResult, LoginResult } from './types';
import { normalizeEmail, normalizeInput } from '@/lib/validation';

// Weryfikuje dane logowania przez funkcję RPC bazy danych.
export async function verifyLogin(email: string, password: string): Promise<LoginResult> {
  const { data, error } = await db.rpc('verify_login', {
    p_email: normalizeEmail(email),
    p_password: password,
  });
  if (error) throw toApiError(error, 'logowanie');
  if (!data || data.error) {
    return { ok: false, reason: data?.error === 'pending' ? 'pending' : 'invalid' };
  }
  return { ok: true, playerId: String(data.id) };
}

// Zmienia hasło istniejącego gracza po weryfikacji starego.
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

// Sprawdza dostępność e-maila i nazwy podczas rejestracji.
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

// Rejestruje nowego gracza w tabeli players i zwraca jego ID.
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
