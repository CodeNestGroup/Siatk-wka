-- ============================================================================
-- ODEBRANIE PRAWA WYWOŁYWANIA FUNKCJI W SCHEMACIE public ROLI PUBLIC
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: supabase/odbierz-prawa-anon-public.sql odebrał prawa nadane wprost
-- rolom anon i authenticated. Postgres domyślnie nadaje jednak EXECUTE na każdej
-- nowej funkcji pseudo-roli PUBLIC (czyli wszystkim rolom, także anon), więc
-- funkcje ze schematu public dalej dało się wywołać kluczem anon.
-- Appka wywołuje funkcje wyłącznie z serwera (lib/db.ts, rola postgres —
-- właściciel funkcji), a funkcje wyzwalaczy działają bez prawa EXECUTE
-- (Postgres sprawdza je tylko przy tworzeniu wyzwalacza), więc to niczego nie psuje.
--
-- Co robi:
--   1. odbiera EXECUTE na wszystkich funkcjach public roli PUBLIC (i dla pewności anon/authenticated),
--   2. jawnie zostawia EXECUTE dla postgres i service_role,
--   3. zmienia domyślne prawa, żeby nowe funkcje tworzone przez postgres nie dostawały EXECUTE dla PUBLIC.
--
-- Jak cofnąć (awaryjnie): grant execute on all functions in schema public to public;
-- ============================================================================

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to postgres, service_role;

alter default privileges for role postgres in schema public revoke execute on functions from public;

-- Sprawdzenie (powinno zwrócić 0 wierszy):
-- select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE');
