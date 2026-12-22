// Konfiguracja klienta Supabase z wyłączoną autentykacją sesji i limitem czasu zapytań.
import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';

// Pobieranie URL bazy danych ze zmiennych środowiskowych.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
// Pobieranie klucza anonimowego ze zmiennych środowiskowych.
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

// Limit czasu zapytania: OkHttp w React Native domyślnie czeka bez końca (np. Wi-Fi bez internetu).
const REQUEST_TIMEOUT_MS = 15_000;

// fetch z przerwaniem po REQUEST_TIMEOUT_MS; AbortSignal.timeout i AbortSignal.any nie są pewne w React Native.
function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const outer = init?.signal;
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener('abort', () => controller.abort());
  }
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

export const db = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
  global: { fetch: fetchWithTimeout },
});
