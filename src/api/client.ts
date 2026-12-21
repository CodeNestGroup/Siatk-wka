import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';

// Jedyny klient bazy w apce. Importują go WYŁĄCZNIE pliki z src/api/ — ekrany, hooki i serwisy
// korzystają z funkcji eksportowanych przez src/api/api.ts. Przy zmianie hostingu podmieniamy
// ten plik i ciała funkcji w src/api/*, a nazwy funkcji i kształt zwracanych danych zostają.
//
// Autoryzacja Supabase jest wyłączona celowo — logowanie nie korzysta z Supabase Auth
// (patrz src/api/auth.ts i src/lib/player.ts), więc nie ma tu tokenu do trzymania/odświeżania.
// Wszystkie zapytania lecą kluczem anon; kontrolę dostępu robią funkcje RPC
// (verify_login, change_player_password) i uprawnienia po stronie bazy.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const db = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
