// Wspólny kontrakt błędów warstwy API. Funkcje z src/api/ nigdy nie zwracają surowego
// { data, error } konkretnego hostingu — przy błędzie rzucają ApiError z jednym z kodów niżej.
// Ekrany sprawdzają tylko `code`, więc po zmianie bazy wystarczy dopasować mapowanie w toApiError.

export type ApiErrorCode =
  | 'not_found' // rekord nie istnieje
  | 'duplicate' // naruszenie unikalności (np. drugi komentarz pod tym samym ogłoszeniem)
  | 'unknown'; // każdy inny błąd bazy / sieci

export class ApiError extends Error {
  code: ApiErrorCode;
  cause?: unknown;

  constructor(message: string, code: ApiErrorCode = 'unknown', cause?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.cause = cause;
  }
}

/** Zamienia błąd klienta bazy na ApiError (tu jedyne miejsce ze znajomością kodów Postgres/PostgREST). */
export function toApiError(error: { message?: string; code?: string } | null | undefined, context: string): ApiError {
  const raw = error?.message ?? 'nieznany błąd';
  console.warn(`API: ${context}`, raw);
  if (error?.code === '23505') return new ApiError(raw, 'duplicate', error);
  if (error?.code === 'PGRST116') return new ApiError(raw, 'not_found', error);
  return new ApiError(raw, 'unknown', error);
}

/** Dzieli listę id na kawałki — filtr `in (...)` w adresie zapytania ma ograniczoną długość. */
export function chunk<T>(arr: T[], size = 40): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) result.push(arr.slice(i, i + size));
  return result;
}

/** Relacje 1:1 z PostgREST potrafią przyjść jako obiekt albo tablica — API zawsze oddaje obiekt. */
export function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/** Data YYYY-MM-DD w strefie telefonu (tak jak liczyły ją wcześniej ekrany). */
export function localDateString(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
