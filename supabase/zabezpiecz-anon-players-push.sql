-- ============================================================================
-- ZABEZPIECZENIE KLUCZA ANON — players (hasła, rola admina) i push_subscriptions
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- KOLEJNOŚĆ WDROŻENIA: najpierw kod z tego samego PR (lib/push-server.ts i
-- app/api/push/subscribe/route.ts czytają push_subscriptions przez postgres.js,
-- a nie kluczem anon) musi być na produkcji — dopiero potem ta migracja.
-- Odwrotnie powiadomienia push przestaną działać do czasu wdrożenia kodu.
--
-- Kontekst: stara appka (app/page.tsx, app/players, app/finances, …) łączy się
-- z bazą kluczem anon prosto z przeglądarki, więc ten klucz jest publiczny.
-- Nowa appka łączy się przez lib/db.ts jako postgres i tych ograniczeń nie widzi.
-- Pełne zabranie praw anonowi zepsułoby starą appkę — tu zamykamy tylko to,
-- czego żaden ekran nie potrzebuje, a co pozwalało przejąć grupę:
--
--   1. TRUNCATE / TRIGGER / REFERENCES na wszystkich tabelach public — żaden
--      ekran ich nie używa, a TRUNCATE kasował np. całą kasę jednym zapytaniem.
--   2. players.password — odczyt i UPDATE tylko przez funkcje security definer
--      (verify_login, set_player_password). Wcześniejszy harden-anon-access.sql
--      odbierał prawa do samej kolumny, ale anon miał SELECT/UPDATE na CAŁEJ
--      tabeli, a prawo do tabeli wygrywa z odebraniem kolumny — więc hashe haseł
--      dalej dało się czytać. Tu odbieramy prawo do tabeli i dajemy z powrotem
--      prawa do konkretnych kolumn (bez password). INSERT zostaje (rejestracja
--      i „Dodaj zawodnika” w starej appce wstawiają hasło; trigger je hashuje).
--   3. Rola admina — wyzwalacz trg_chron_role: kluczem anon/authenticated nie da
--      się nadać ani odebrać role_id = 1, a nowe konto nie dostanie admina przy
--      wstawianiu; nie da się też usunąć konta admina. Stara appka dalej może
--      zatwierdzać konta (3 → 2) i zmieniać statusy. Adminów nadaje się w nowym
--      panelu admina albo w SQL Editorze (tam działamy jako postgres).
--   4. push_subscriptions — bez żadnego dostępu dla anon/authenticated (+ RLS
--      bez polityk). Wcześniej z klucza anon dało się pobrać endpointy i klucze
--      wszystkich urządzeń i wysyłać im powiadomienia z pominięciem appki.
--
-- Docelowo, gdy wszystkie ekrany będą w nowej wersji (bez klucza anon w przeglądarce):
-- odebrać anonowi prawa na całym schemacie public osobną migracją.
--
-- UWAGA na przyszłość: gdy do players dojdzie nowa kolumna, a stara appka ma ją
-- czytać/zapisywać kluczem anon, trzeba jej dopisać grant select/update niżej.
--
-- Cofnięcie (gdyby coś w starej appce przestało działać):
--   grant select, update on public.players to anon, authenticated;
--   drop trigger if exists trg_chron_role on public.players;
--   grant select, insert, update, delete on public.push_subscriptions to anon, authenticated;
-- ============================================================================

begin;

-- 1. Uprawnienia, których żaden ekran nie używa
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;

-- 2. players: wszystko poza kolumną password
revoke select, update on public.players from anon, authenticated;
grant select (id, full_name, email, phone, created_at, notif_announcements, notif_match_reminders,
              role_id, player_status_id, is_core_roster, core_order, core_added_at, calendar_sync_enabled)
  on public.players to anon, authenticated;
grant update (full_name, email, phone, notif_announcements, notif_match_reminders,
              role_id, player_status_id, is_core_roster, core_order, core_added_at, calendar_sync_enabled)
  on public.players to anon, authenticated;

-- 3. Rola admina tylko spoza klucza anon. Funkcja celowo NIE jest security definer:
--    current_user to rola wywołującego (anon/authenticated z PostgREST, postgres z nowej appki).
create or replace function public.chron_role_admina() returns trigger
language plpgsql as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return coalesce(new, old);
  end if;
  if tg_op = 'INSERT' then
    if new.role_id is null or new.role_id = 1 then
      new.role_id := 3; -- konto czeka na akceptację
    end if;
    return new;
  elsif tg_op = 'UPDATE' then
    if new.role_id is distinct from old.role_id and (new.role_id = 1 or old.role_id = 1) then
      new.role_id := old.role_id;
    end if;
    return new;
  else -- DELETE
    if old.role_id = 1 then
      raise exception 'Konta administratora nie można usunąć z tego miejsca.';
    end if;
    return old;
  end if;
end $$;

drop trigger if exists trg_chron_role on public.players;
create trigger trg_chron_role
  before insert or update or delete on public.players
  for each row execute function public.chron_role_admina();

-- 4. push_subscriptions tylko dla serwera
revoke all on public.push_subscriptions from anon, authenticated;
alter table public.push_subscriptions enable row level security;

commit;
