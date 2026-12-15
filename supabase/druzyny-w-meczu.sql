-- ============================================================================
-- DRUŻYNY W MECZU — losowanie z ręcznym przypinaniem zawodników
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Uruchom przed wdrożeniem kodu. Skrypt można powtarzać (idempotentny).
--
-- Kontekst: admin przypina wybrane osoby i losuje pozostałe ze składu głównego.
-- Podział należy do zapisu na konkretny mecz, więc znika przy wypisie.
-- Co robi: dodaje do match_registrations drużynę (1 = żółta, 2 = niebieska,
-- NULL = bez drużyny) i znacznik przypięcia zachowywany przy kolejnym losowaniu.
-- Nowe zapisy, również na rezerwę, zaczynają bez drużyny i bez przypięcia.
-- ============================================================================

alter table public.match_registrations
  add column if not exists team smallint null,
  add column if not exists team_pinned boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.match_registrations'::regclass
      and conname = 'match_registrations_team_check'
  ) then
    alter table public.match_registrations
      add constraint match_registrations_team_check
      check (team in (1, 2) and (team is not null or not team_pinned));
  end if;
end $$;
