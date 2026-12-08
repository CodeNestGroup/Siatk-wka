-- ============================================================================
-- ODEBRANIE PRAW ROLOM anon I authenticated W SCHEMACIE public
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne: revoke praw, których
-- rola nie ma, nic nie robi).
--
-- KOLEJNOŚĆ WDROŻENIA: najpierw na produkcji musi być kod bez starej appki
-- (PR „Wycofaj starą appkę”, a przed nim „Przenieś crony na serwerową bazę”).
-- Dopiero potem ta migracja. Odwrotnie: stare ekrany i crony przestaną działać,
-- zanim zostaną zastąpione.
--
-- Kontekst: stara appka łączyła się z bazą z przeglądarki kluczem anon, więc rola
-- anon musiała mieć prawa do tabel. Nowa appka czyta i zapisuje dane wyłącznie
-- z serwera (lib/db.ts, DATABASE_URL, rola postgres — właściciel tabel, którego
-- ta migracja nie dotyczy). Klucz anon nie jest już do niczego potrzebny w schemacie
-- public, więc odbieramy mu (i roli authenticated — nie używamy Supabase Auth)
-- wszystkie prawa: tabele, widoki, sekwencje, funkcje i dostęp do schematu.
--
-- Co robi:
--   1. revoke all na wszystkich tabelach/widokach, sekwencjach i funkcjach public,
--   2. zmienia domyślne prawa (dla obiektów tworzonych w przyszłości przez postgres),
--      żeby nowe tabele nie dostawały automatycznie praw dla anon/authenticated,
--   3. odbiera usage na schemacie public — PostgREST z kluczem anon nie zobaczy
--      w nim nic, także funkcji RPC.
--
-- Jak cofnąć (awaryjnie): grant usage on schema public to anon, authenticated;
-- oraz granty na potrzebne tabele.
-- ============================================================================

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;

alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;

revoke usage on schema public from anon, authenticated;

-- Sprawdzenie (powinno zwrócić 0 wierszy):
-- select table_name, privilege_type, grantee from information_schema.role_table_grants
-- where table_schema = 'public' and grantee in ('anon', 'authenticated');
