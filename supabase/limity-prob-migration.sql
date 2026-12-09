-- ============================================================================
-- LIMITY PRÓB LOGOWANIA I REJESTRACJI — liczniki w bazie zamiast w pamięci
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: /api/auth/logowanie i /api/auth/rejestracja liczyły nieudane
-- próby w pamięci procesu (Map). Na Vercelu każda instancja funkcji i każdy
-- zimny start ma własny licznik, więc limit „10 prób na 15 minut” w praktyce
-- nie hamował zgadywania haseł.
--
-- Co robi ta migracja:
--   Tabela `auth_attempts` — jeden wiersz = jeden licznik (klucz to sha256
--   z np. „IP|e-mail”, żeby w bazie nie leżały adresy e-mail ani IP), liczba
--   prób `ile` i początek okna `od`. Appka sama zeruje licznik po upływie
--   okna i co jakiś czas kasuje wiersze starsze niż dzień (lib/limit-prob.ts).
--
-- Uprawnienia: appka czyta i zapisuje tylko z serwera (DATABASE_URL, rola
-- postgres). RLS włączone bez polityk, prawa anon/authenticated odebrane —
-- przeglądarka nie ma do tej tabeli dostępu.
--
-- Kolejność wdrożenia: dowolna. Kod bez tej tabeli wraca do liczników
-- w pamięci (jak dotąd) i loguje ostrzeżenie.
-- ============================================================================

create table if not exists auth_attempts (
  klucz text primary key,
  ile int not null default 1,
  od timestamptz not null default now()
);

create index if not exists auth_attempts_od_idx on auth_attempts (od);

alter table auth_attempts enable row level security;
revoke all on table auth_attempts from anon, authenticated;
