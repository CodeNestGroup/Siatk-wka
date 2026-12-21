// Definicje typów błędów API oraz klasa wyjątku do obsługi błędów z Supabase.
import { logWarn } from '@/lib/log';

export type ApiErrorCode =
  | 'not_found'
  | 'duplicate'
  | 'forbidden'
  | 'unknown';

// Mapowanie kodów błędów na czytelne komunikaty dla użytkownika.
const MESSAGES: Record<ApiErrorCode, string> = {
  not_found: 'Nie znaleziono danych.',
  duplicate: 'Taki wpis już istnieje.',
  forbidden: 'Serwer odrzucił żądanie (brak uprawnień). Skontaktuj się z administratorem.',
  unknown: 'Nie udało się połączyć z serwerem. Spróbuj ponownie.',
};

// Klasa wyjątku rozszerzająca Error o dodatkowy kod i przyczynę.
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

// Mapowanie wewnętrznych kodów błędów PostgreSQL na standardowe kody API.
const PG_CODES: Record<string, ApiErrorCode> = {
  '23505': 'duplicate',
  PGRST116: 'not_found',
  '42501': 'forbidden',
};

// Konwertuje surowy błąd z klienta Supabase na ustandaryzowany obiekt ApiError.
export function toApiError(
  error: { message?: string; code?: string } | null | undefined,
  context: string,
  message?: string
): ApiError {
  logWarn(`API: ${context}`, error?.message);
  const code = PG_CODES[error?.code ?? ''] ?? 'unknown';
  return new ApiError(code, message, error);
}
