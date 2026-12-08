-- ============================================================================
-- ZGŁOSZENIE WPŁATY PRZEZ ZAWODNIKA — „Oznacz jako wysłane” w nowych Finansach
-- ============================================================================
-- Jak uruchomić: Supabase Dashboard -> SQL Editor -> wklej całość -> Run.
-- Bezpieczne do uruchomienia więcej niż raz (idempotentne).
--
-- Kontekst: w nowym wyglądzie (ekran /finanse) zawodnik może zapłacić za
-- rozegrany mecz BLIK-iem albo przelewem i kliknąć „Oznacz jako wysłane”.
-- Do tej pory jedynym stanem płatności było `match_registrations.is_paid`,
-- które ustawia administrator — nie było gdzie zapisać „zawodnik twierdzi,
-- że zapłacił, czeka na potwierdzenie”.
--
-- Co robi ta migracja:
--   Dwie kolumny w `match_registrations` (wiersz zapisu = udział w meczu):
--   - `payment_reported_at` — kiedy zawodnik zgłosił wpłatę (NULL = nie zgłosił),
--   - `payment_method` — jak: 'blik' | 'przelew' | 'gotowka'.
--   Status płatności w appce:
--     is_paid = true                                 -> „Zapłacone”
--     is_paid = false i payment_reported_at NOT NULL -> „Czeka na potwierdzenie”
--     is_paid = false i payment_reported_at IS NULL  -> „Niezapłacone”
--   Administrator potwierdza tak jak dotąd — ustawiając is_paid = true
--   (stara appka nie musi nic wiedzieć o nowych kolumnach).
--
-- Uwagi:
--   - Kolumny dziedziczą uprawnienia tabeli (stara appka i tak czyta ją anon
--     kluczem); nowa appka zapisuje przez połączenie serwerowe (DATABASE_URL).
--   - Bez tej migracji nowa appka działa, tylko ukrywa przycisk
--     „Oznacz jako wysłane” (sprawdza obecność kolumny).
-- ============================================================================

alter table match_registrations add column if not exists payment_reported_at timestamptz;
alter table match_registrations add column if not exists payment_method text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'match_registrations_payment_method_check'
  ) then
    alter table match_registrations
      add constraint match_registrations_payment_method_check
      check (payment_method is null or payment_method in ('blik', 'przelew', 'gotowka'));
  end if;
end $$;
