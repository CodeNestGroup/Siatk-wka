-- ============================================================================
-- USUNIĘCIE NIEUŻYWANYCH TABEL I MARTWYCH TRIGGERÓW
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: przegląd bazy przed przenosinami na MariaDB (09.12.2026). Tych tabel
-- nie czyta ani nie zapisuje strona WWW (stary i nowy wygląd, stan main po #329)
-- ani aplikacja na telefon (lista obiektów z gałęzi APKATELEFON_UPDATE).
-- Wszystkie były puste.
--   match_messages, match_payments, match_settlements — pozostałości starej wersji
--     (match_id jako text, bez klucza obcego); płatności są w match_registrations.
--   player_announcements — wypełniał ją tylko trigger trg_new_announcement,
--     nikt jej nie czytał (przeczytane ogłoszenia są w notification_reads).
--   trigger trg_push_notification_new_announcement (pg_net -> Expo) — nic nie
--     wysyłał, bo nikt nie zapisuje tokenów w player_devices. Push działa przez
--     push_subscriptions + lib/push-server.ts.
--
-- ZOSTAJĄ (używane w kodzie): match_absences (nieobecności, lib/mecze.ts)
-- i player_devices (czyszczone przy usuwaniu gracza, lib/admin-zawodnicy.ts).
--
-- Co robi: sprawdza, że tabele są puste (jeśli nie — przerywa bez zmian),
-- usuwa 2 triggery na announcements, ich funkcje i 4 tabele.
-- ============================================================================

begin;

do $$
declare
  t text;
  n bigint;
begin
  foreach t in array array['match_messages','match_payments','match_settlements',
                           'player_announcements'] loop
    if to_regclass('public.' || t) is not null then
      execute format('select count(*) from public.%I', t) into n;
      if n > 0 then
        raise exception 'Tabela % ma % wierszy — przerwano, nic nie usunięto', t, n;
      end if;
    end if;
  end loop;
end $$;

drop trigger if exists trg_new_announcement on public.announcements;
drop trigger if exists trg_push_notification_new_announcement on public.announcements;
drop function if exists public.fn_create_player_announcements();
drop function if exists public.notify_new_announcement();

drop table if exists public.match_messages, public.match_payments, public.match_settlements,
  public.player_announcements;

commit;
