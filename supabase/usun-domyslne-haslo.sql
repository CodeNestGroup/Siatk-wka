-- ============================================================================
-- USUNIĘCIE DOMYŚLNEGO HASŁA Z KOLUMNY players.password
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: kolumna `password` ma stałą wartość domyślną z początków projektu.
-- Appka zawsze podaje hasło sama (rejestracja: wpisane przez gracza, konto od
-- admina: losowe), ale wiersz dodany ręcznie w Supabase bez hasła dostawał to
-- jedno, łatwe do odgadnięcia, i dało się na takie konto zalogować.
--
-- Co robi ta migracja: usuwa wartość domyślną. Nie zmienia żadnego istniejącego
-- hasła. Konto dodane ręcznie bez hasła nie zaloguje się, dopóki admin nie
-- zresetuje mu hasła w panelu.
--
-- Kolejność wdrożenia: dowolna, kod nie korzysta z wartości domyślnej.
-- ============================================================================

alter table public.players alter column password drop default;
