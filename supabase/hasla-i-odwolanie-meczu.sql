-- ============================================================================
-- MOCNIEJSZE HASZOWANIE HASEŁ I KONIEC STAREGO WYZWALACZA PRZY ODWOŁANIU MECZU
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst:
--   1. Hasła haszuje trigger na players.password, ale z domyślnym kosztem bcrypt
--      (6). Przy wycieku bazy takie hasze zgaduje się kilkanaście razy szybciej
--      niż przy koszcie 10, uznawanym dziś za minimum.
--   2. Trigger trg_match_cancelled jest z czasów starej appki i istnieje tylko
--      w bazie. Przy odwołaniu meczu dodaje ogłoszenie z autorem wpisanym na
--      sztywno (konto „Administrator”). Gdy tego konta nie ma w `players`,
--      zapis łamie klucz obcy i meczu nie da się odwołać.
--
-- Co robi ta migracja:
--   1. hash_player_password: koszt 10. Za gotowy hash uznaje tylko pełny zapis
--      bcrypt (60 znaków); wcześniej wystarczył początek „$2a$”, więc hasło
--      zaczynające się od tych znaków trafiało do bazy jawnym tekstem.
--   2. Usuwa trg_match_cancelled i fn_notify_match_cancelled. Ogłoszenie
--      o odwołaniu dodaje wtedy appka (lib/admin-mecze.ts, odwolajMecze),
--      z prawdziwym autorem.
--
-- Czego nie robi: nie zmienia istniejących haseł ani sesji. Stare hasze działają
-- dalej, a mocniejsze powstają przy zmianie hasła i przy nowych kontach.
--
-- Kolejność wdrożenia: względem kodu dowolna. Na nowej bazie uruchomić PO
-- password-hashing-migration.sql; ponowne uruchomienie tamtego pliku cofa
-- koszt do 6, więc wtedy trzeba puścić też ten.
-- ============================================================================

create or replace function public.hash_player_password()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  if new.password is not null and new.password !~ '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$' then
    new.password := extensions.crypt(new.password::text, extensions.gen_salt('bf', 10));
  end if;
  return new;
end;
$$;

revoke all on function public.hash_player_password() from public, anon, authenticated;

drop trigger if exists trg_match_cancelled on public.matches;
drop function if exists public.fn_notify_match_cancelled();
