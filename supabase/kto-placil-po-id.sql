-- ============================================================================
-- KTO ZBIERAŁ / PŁACIŁ PO ID GRACZA — pole „Kto zbierał/płacił” w Finansach admina
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: w `transactions` osoba, która zebrała lub zapłaciła pieniądze, była
-- zapisana tylko jako tekst (`collected_by`, np. „Administrator”). Po zmianie
-- imienia i nazwiska gracza stare wpisy pokazywały starą nazwę, a dwie osoby
-- o tej samej nazwie były nie do odróżnienia (uwagi z testów, grudzień 2026).
--
-- Co robi ta migracja:
--   1. Dodaje kolumnę `transactions.collected_by_player_id` (klucz do `players`,
--      przy usunięciu gracza -> NULL) i indeks na niej.
--   2. Przenosi stare wpisy: tam, gdzie tekst `collected_by` pasuje do imienia
--      i nazwiska DOKŁADNIE JEDNEGO gracza, wpisuje jego id.
--   Tekst `collected_by` zostaje bez zmian — appka pokazuje go, gdy id nie ma
--   (wpisy bez pasującego konta, „Przelew na konto”, usunięte konto).
--
-- WAŻNE: kod z PR „Poprawki z testów 3” czyta i zapisuje tę kolumnę, więc
-- migrację trzeba uruchomić PRZED wdrożeniem tego PR (inaczej Finanse admina,
-- rozliczenie meczu i doładowanie depozytu zwrócą błąd).
-- ============================================================================

alter table public.transactions
  add column if not exists collected_by_player_id uuid
  references public.players(id) on delete set null;

create index if not exists transactions_collected_by_player_id_idx
  on public.transactions (collected_by_player_id);

-- Przeniesienie starych wpisów (tylko jednoznaczne dopasowania).
update public.transactions t
set collected_by_player_id = p.id
from public.players p
where t.collected_by_player_id is null
  and nullif(trim(t.collected_by), '') is not null
  and trim(p.full_name) = trim(t.collected_by)
  and (select count(*) from public.players p2 where trim(p2.full_name) = trim(t.collected_by)) = 1;

-- Sprawdzenie: ile wpisów ma id, a ile zostało tylko z tekstem.
select
  count(*) filter (where collected_by_player_id is not null) as z_id_gracza,
  count(*) filter (where collected_by_player_id is null and nullif(trim(collected_by), '') is not null) as tylko_tekst
from public.transactions;
