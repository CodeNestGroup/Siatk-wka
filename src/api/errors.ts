// Wspólny kontrakt błędów warstwy API. Funkcje z src/api/ nigdy nie zwracają surowego
// { data, error } konkretnego hostingu — przy błędzie rzucają ApiError z jednym z kodów niżej.
// `message` to zawsze ogólny polski tekst, który można pokazać użytkownikowi; surowy błąd bazy
// (nazwy tabel/kolumn) trafia wyłącznie do `cause` i nigdy na ekran.
import { logWarn } from '@/lib/log';

export type ApiErrorCode =
  | 'not_found' // rekord nie istnieje
  | 'duplicate' // naruszenie unikalności (np. drugi komentarz pod tym samym ogłoszeniem)
  | 'unknown'; // każdy inny błąd bazy / sieci

const MESSAGES: Record<ApiErrorCode, string> = {
  not_found: 'Nie znaleziono danych.',
  duplicate: 'Taki wpis już istnieje.',
  unknown: 'Nie udało się połączyć z serwerem. Spróbuj ponownie.',
};

export class ApiError extends Error {
  code: ApiErrorCode;
  cause?: unknown;

  constructor(code: ApiErrorCode = 'unknown', message?: string, cause?: unknown) {
    super(message ?? MESSAGES[code]);
    this.name = 'ApiError';
    this.code = code;
    this.cause = cause;
  }
}

/** Zamienia błąd klienta bazy na ApiError (tu jedyne miejsce ze znajomością kodów Postgres/PostgREST). */
export function toApiError(
  error: { message?: string; code?: string } | null | undefined,
  context: string,
  message?: string
): ApiError {
  logWarn(`API: ${context}`, error?.message);
  const code: ApiErrorCode =
    error?.code === '23505' ? 'duplicate' : error?.code === 'PGRST116' ? 'not_found' : 'unknown';
  return new ApiError(code, message, error);
}
