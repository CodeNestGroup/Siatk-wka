-- ============================================================================
-- ZGŁOSZENIA GRUP NA DARMOWY MIESIĄC — formularz /wyprobuj
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: nowa grupa zostawia kontakt na publicznej stronie /wyprobuj.
-- To nie jest konto w appce: grupę uruchamia potem człowiek, więc zgłoszenie
-- leży osobno i nie dotyka tabeli `players`.
--
-- Co robi ta migracja:
--   Tabela `trial_requests` — jeden wiersz = jedno zgłoszenie (imię, e-mail,
--   nazwa grupy, liczba zawodników, data). Admin czyta je w /admin/zgloszenia.
--
-- Uprawnienia: appka czyta i zapisuje tylko z serwera (DATABASE_URL, rola
-- postgres). RLS włączone bez polityk, prawa anon/authenticated odebrane —
-- przeglądarka nie ma do tej tabeli dostępu.
--
-- Kolejność wdrożenia: NAJPIERW ta migracja, potem kod. Bez tabeli /wyprobuj
-- pokazuje błąd i zgłoszenia przepadają, a panel admina mówi, czego brakuje.
--
-- Usuwanie starych zgłoszeń (okres z /polityka-prywatnosci) jest ręczne:
--   delete from trial_requests where created_at < now() - interval '6 months';
-- ============================================================================

create table if not exists trial_requests (
  id uuid primary key default gen_random_uuid(),
  contact_name text not null,
  email text not null,
  group_name text not null,
  players_count int not null,
  created_at timestamptz not null default now()
);

create index if not exists trial_requests_created_at_idx on trial_requests (created_at desc);

alter table trial_requests enable row level security;
revoke all on table trial_requests from anon, authenticated;
