// Konfiguracja klienta Supabase z wyłączoną autentykacją sesji.
import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';

// Pobieranie URL bazy danych ze zmiennych środowiskowych.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
// Pobieranie klucza anonimowego ze zmiennych środowiskowych.
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const db = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
