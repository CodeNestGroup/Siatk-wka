-- ============================================================================
-- USTAWIENIA GRUPY — wspólne przełączniki, na początek „Głosowanie na MVP”
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: baza pamięta ustawienia tylko przy zawodniku (np. powiadomienia).
-- Nie ma miejsca na ustawienie całej grupy, a nie każda drużyna chce głosować
-- na MVP (prośba Mateusza, 23.12.2026).
--
-- Co robi ta migracja:
--   Tabela `group_settings` — jeden wiersz = jeden przełącznik (`klucz`,
--   `wlaczone`). Brak wiersza znaczy „jak dotąd”, czyli włączone, dlatego
--   tabela zaczyna pusta i sama migracja niczego w appce nie zmienia.
--   Wiersz powstaje dopiero, gdy administrator użyje przełącznika.
--   Nie zmienia żadnej istniejącej tabeli ani danych. Wyłączenie MVP nie
--   kasuje głosów z `match_mvp_votes`.
--
-- Uprawnienia: appka czyta i zapisuje tylko z serwera (DATABASE_URL, rola
-- postgres). RLS włączone bez polityk, prawa anon/authenticated odebrane —
-- przeglądarka nie ma do tej tabeli dostępu.
--
-- Kolejność wdrożenia: dowolna. Bez tabeli MVP jest włączone, a przełącznik
-- w ustawieniach administratora się nie pokazuje.
--
-- Cofnięcie (MVP wraca do włączonego): drop table if exists group_settings;
-- ============================================================================

create table if not exists group_settings (
  klucz text primary key,
  wlaczone boolean not null,
  updated_at timestamptz not null default now()
);

alter table group_settings enable row level security;
revoke all on table group_settings from anon, authenticated;
