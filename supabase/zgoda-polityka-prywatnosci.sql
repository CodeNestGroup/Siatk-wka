-- ============================================================================
-- ZGODA NA POLITYKĘ PRYWATNOŚCI — data akceptacji przy rejestracji
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: formularz /rejestracja ma wymagane pole „Akceptuję politykę
-- prywatności”, a POST /api/auth/rejestracja odrzuca rejestrację bez zgody.
-- Żeby mieć dowód zgody (RODO), zapisujemy, kiedy zawodnik ją zaakceptował.
--
-- Co robi ta migracja:
--   Kolumna `players.privacy_accepted_at` (timestamptz, NULL = brak zapisanej
--   zgody). Rejestracja wpisuje tu now() z bazy w chwili zakładania konta.
--
-- Uwagi:
--   - Zawodnicy dodani wcześniej (albo przez admina) mają NULL — nie wiemy,
--     czy i kiedy akceptowali politykę. Nie uzupełniamy tego na siłę.
--   - WDRAŻAĆ RAZEM z kodem rejestracji, który wpisuje tę kolumnę: najpierw ta
--     migracja, potem kod — inaczej insert do `players` się wywali i nikt nie
--     założy konta.
--   - Kolumna dziedziczy uprawnienia tabeli; appka zapisuje przez połączenie
--     serwerowe (DATABASE_URL).
-- ============================================================================

alter table public.players
  add column if not exists privacy_accepted_at timestamptz;

comment on column public.players.privacy_accepted_at is
  'Kiedy zawodnik zaakceptował politykę prywatności (przy rejestracji). NULL = brak zapisanej zgody.';
