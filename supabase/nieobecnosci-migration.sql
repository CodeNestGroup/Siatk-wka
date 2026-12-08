-- ============================================================================
-- ZGŁASZANIE NIEOBECNOŚCI — „Zgłoś nieobecność” na pulpicie zawodnika
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: w prototypie zawodnik zgłasza nieobecność na okres (tydzień,
-- dwa tygodnie, miesiąc albo własne daty) i zostaje wypisany z meczów w tym
-- okresie. Sam wypis nie mówi jednak administratorowi „ten zawodnik nie
-- przyjdzie” — zwłaszcza przy stałym składzie, który admin dopisuje do
-- meczów sam w kreatorze. Do tej pory nie było gdzie tego zapisać.
--
-- Co robi ta migracja:
--   Tabela `match_absences` — jeden wiersz = zawodnik zgłosił, że nie będzie
--   na danym meczu (unikalne: mecz + zawodnik). Usunięcie meczu albo
--   zawodnika usuwa jego zgłoszenia (on delete cascade).
--   Zapis na mecz w appce usuwa zgłoszenie nieobecności na ten mecz.
--
-- Uprawnienia: appka czyta i zapisuje tylko z serwera (DATABASE_URL, rola
-- postgres). RLS włączone bez polityk, prawa anon/authenticated odebrane —
-- przeglądarka nie ma do tej tabeli dostępu.
--
-- Kolejność wdrożenia: dowolna. Kod bez tej tabeli działa jak dotąd, tylko
-- ukrywa „Zgłoś nieobecność” (sprawdza, czy tabela istnieje, co minutę).
-- ============================================================================

create table if not exists match_absences (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references matches(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint match_absences_match_player_key unique (match_id, player_id)
);

create index if not exists match_absences_player_idx on match_absences (player_id);

alter table match_absences enable row level security;
revoke all on table match_absences from anon, authenticated;
