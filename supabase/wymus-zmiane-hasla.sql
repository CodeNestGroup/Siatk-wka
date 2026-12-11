-- ============================================================================
-- WYMUSZENIE ZMIANY HASŁA — po haśle tymczasowym od administratora
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: administrator nadaje hasło tymczasowe, gdy dodaje zawodnika
-- (/admin/zawodnicy → „Dodaj”) albo resetuje hasło („Resetuj hasło”).
-- Zawodnik powinien od razu ustawić własne — po zalogowaniu appka zasłania
-- ekran komunikatem „Zmień hasło” z przyciskiem do /ustawienia.
--
-- Co robi ta migracja:
--   Kolumna `players.must_change_password` (boolean, domyślnie false).
--   - true ustawia serwer przy dodaniu zawodnika przez admina i przy resecie hasła
--     (lib/admin-zawodnicy.ts),
--   - false — gdy zawodnik zmieni hasło w Ustawieniach (lib/ustawienia.ts).
--
-- Uwagi:
--   - Istniejący zawodnicy dostają false — nie wiemy, kto ma jeszcze hasło
--     tymczasowe, więc nikogo nie blokujemy wstecz.
--   - WDRAŻAĆ RAZEM z kodem (lib/sesja.ts czyta tę kolumnę przy każdym
--     sprawdzeniu sesji): najpierw ta migracja, potem kod — inaczej nikt się
--     nie zaloguje.
-- ============================================================================

alter table public.players
  add column if not exists must_change_password boolean not null default false;

comment on column public.players.must_change_password is
  'true = zawodnik ma hasło tymczasowe od admina i po zalogowaniu musi je zmienić w Ustawieniach.';
