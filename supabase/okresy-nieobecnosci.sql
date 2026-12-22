-- ============================================================================
-- OKRESY NIEOBECNOŚCI — „Nie ma mnie od–do”, także dla meczów dodanych później
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: zawodnik zgłasza nieobecność na okres (np. dwa tygodnie), ale baza
-- pamięta ją tylko przy meczach, które już są w terminarzu (`match_absences`).
-- Sam okres przepada. Gdy administrator doda potem nowy mecz ze stałym
-- składem, ta osoba znów trafia do składu, choć zgłosiła, że jej nie będzie.
--
-- Co robi ta migracja:
--   Tabela `player_absence_periods` — jeden wiersz = zawodnika nie ma od
--   `date_from` do `date_to` (oba dni włącznie). Koniec nie może być przed
--   początkiem, a okres może mieć najwyżej 366 dni (ochrona przed pomyłką
--   w roku). Ten sam okres nie zapisze się dwa razy (np. podwójne kliknięcie).
--   Nie zmienia żadnej istniejącej tabeli ani danych. `match_absences` zostaje
--   i dalej mówi, na których konkretnie meczach zawodnika nie będzie.
--
-- Powodu nieobecności celowo nie zapisujemy (mógłby dotyczyć zdrowia).
--
-- Usunięcie zawodnika: „Usuń” w panelu admina zostawia wiersz w `players`
-- (czyści tylko dane), więc on delete cascade wtedy nie zadziała — okresy musi
-- skasować kod (lib/admin-zawodnicy.ts, usunZawodnika).
--
-- Uprawnienia: appka czyta i zapisuje tylko z serwera (DATABASE_URL, rola
-- postgres). RLS włączone bez polityk, prawa anon/authenticated odebrane —
-- przeglądarka nie ma do tej tabeli dostępu.
--
-- Kolejność wdrożenia: najpierw ta migracja, potem kod. Sama migracja niczego
-- w appce nie zmienia, więc można ją uruchomić wcześniej.
--
-- Cofnięcie (kasuje zapisane okresy): drop table if exists player_absence_periods;
-- ============================================================================

create table if not exists player_absence_periods (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players(id) on delete cascade,
  date_from date not null,
  date_to date not null,
  created_at timestamptz not null default now(),
  constraint player_absence_periods_kolejnosc check (date_to >= date_from),
  constraint player_absence_periods_dlugosc check (date_to - date_from < 366),
  constraint player_absence_periods_bez_powtorzen unique (player_id, date_from, date_to)
);

alter table player_absence_periods enable row level security;
revoke all on table player_absence_periods from anon, authenticated;
