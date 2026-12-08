# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ESCO VolleyManager — a Polish-language PWA for running a local volleyball group: matches and sign-ups (main roster + waitlist), cash payments and player deposits, announcements, stats/seasons, MVP voting, web-push notifications. Next.js 16 (App Router) + React 19 + Tailwind v4 + shadcn (`base-nova` style, Base UI), backed by Supabase, deployed on Vercel. UI text, code comments and commit messages are in Polish.

## Commands

```bash
npm run dev          # dev server on :3000 (also .claude/launch.json "volley-dev")
npm run build        # production build
npx tsc --noEmit     # type-check — needed because next.config.mjs sets typescript.ignoreBuildErrors: true
```

There is no test suite. `npm run lint` runs `eslint .`, but ESLint is not installed and there is no config, so it does not work as-is.

To test from a phone on the LAN, the Mac's IP must be listed in `allowedDevOrigins` in `next.config.mjs`.

Required env (`.env.local`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`; for push/cron also `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`.

## Architecture

**Almost everything is client-side.** Pages under `app/*/page.tsx` are large `"use client"` components (1–2.4k lines each; `app/page.tsx` is the dashboard/matches view) that query Supabase directly from the browser via the single anon-key client in `lib/supabase.ts`. There is no server data layer; the only server code is `app/api/*`.

**Custom auth, not Supabase Auth.** Login goes through the RPCs `verify_login` / `set_player_password` (security definer, bcrypt hashing via DB trigger). The session is the player row stored in `localStorage` under `volley_user`; each page reads it and returns `null` if absent — that is the only guard. Admin check: `role === "admin" || is_admin || role_id === 1`. Since everything runs on the anon key, real access control must live in Supabase RLS/grants, not in the app.
- The `players.password` column is revoked from anon (`supabase/harden-anon-access.sql`): **never `select("*")` from `players`** — always list columns explicitly, or the whole query fails.

**Data shapes.** `lib/data.ts` defines `Match`/`Player` and helpers (`mainRoster`, `waitlist`, `paidCount`, `isMatchCancelled`, `getActiveSeasonId`, …). Two shapes coexist in the `Match` type: camelCase from `getMatches()` and raw snake_case rows (`time_start`, `max_players`, `price_per_player`) that `app/page.tsx` and `match-detail.tsx` use directly from `select("*")`. Helpers are deliberately defensive about both (`players`/`registrations`, `paid`/`is_paid`). Use `isMatchCancelled` everywhere so list and detail views agree.

**Domain rules worth knowing:**
- Roster = first `capacity` registrations by `created_at`; the rest is the waitlist.
- Deposits: `player_credit_ledger` is append-only (positive = top-up, negative = spent on a match); view `player_balances` aggregates it. `match_registrations.paid_from_credit` marks fees paid from deposit so they aren't counted twice in a match's cash settlement.
- Seasons: `seasons.closed_at IS NULL` = the active season; new matches get `season_id` of the active one; `/stats` filters by season.
- Read/unread state for the bell and sidebar dots is per-player in the DB (`notification_reads`, `lib/notifications.ts`), not localStorage.

**Push notifications.** Browser side: `lib/push.ts` (subscribe → `/api/push/subscribe`; `notifyPush` fire-and-forget → `/api/push/send`). Server side: `lib/push-server.ts` `sendPushToAll` (VAPID via `web-push`, prunes 404/410 subscriptions, supports `excludePlayerId`/`onlyPlayerIds`). Cron routes in `app/api/cron/*` call `sendPushToAll` directly; schedules live in `vercel.json` (Vercel Hobby = at most once per day each), auth via `Authorization: Bearer $CRON_SECRET`, and "today" is computed in `Europe/Warsaw`.

**PWA.** `public/sw.js` is intentionally minimal — never caches Supabase requests (network-first navigations, cached images only); bump `CACHE_NAME` when changing caching. The iOS-specific metadata in `app/layout.tsx` (`appleWebApp`, `apple-mobile-web-app-capable`, `viewportFit`) is required for standalone mode — don't remove it. The Android APK is hosted in GitHub Releases, not in the repo (`public/downloads/*.apk` is git/vercel-ignored, >100MB).

## Database migrations

`supabase/*.sql` are hand-run scripts (Supabase Dashboard → SQL Editor), written to be idempotent, each with a Polish header explaining context and what it does. There is no migration runner. When a code change depends on a schema change, add a new idempotent SQL file in the same style and note that both must be deployed together.

## Conventions

- Each source file starts with a Polish header comment: *Co to jest / Eksportuje / robi / Używany przez / Uwagi*. Keep it updated when changing a file's role, and follow the pattern for new files. Inline comments explain the *why* (often a past bug).
- Import alias `@/*` → repo root. UI primitives in `components/ui`, app components in `components/dashboard`, `cn()` from `lib/utils.ts`.
- `engine/`, `js/`, `phpMyBackupPro/` are untracked local leftovers, not part of the app; `engine/env.local` is not covered by `.gitignore` — don't commit it.


## Zasady pracy w zespole

- Główny branch to main. Nigdy nie commituj na niego bezpośrednio – każda zmiana na osobnym branchu i przez pull request do main.
- Pracuj tylko na branchu wskazanym przez użytkownika; nie przełączaj, nie zmieniaj i nie merguj innych branchy bez wyraźnej prośby.
- Zmieniaj tylko pliki związane z bieżącym zadaniem, nie poprawiaj "przy okazji" innych części kodu.
- Przed commitem uruchom npm run build i npx tsc --noEmit – nie commituj kodu, który się nie buduje.
- Nie instaluj nowych paczek npm bez zapytania.
- Nie zmieniaj bez pytania: next.config.mjs, vercel.json, package.json ani niczego w folderze supabase (schemat bazy, migracje).
- Nie czytaj, nie wypisuj i nie commituj plików .env*.
- Nie dodawaj do commitów folderów engine/, js/, phpMyBackupPro/ (pozostałości starej wersji PHP).
- Nie usuwaj plików bez pytania.
- Nigdy nie używaj git push --force ani nie przepisuj historii.
- Nie merguj pull requestów – merge robi człowiek po review.
- Wiadomości commitów po polsku, krótko: "Dodaj...", "Popraw...", "Usuń...".
## Nowy wygląd appki — jeden branch `wyglad-v2`

Przebudowa appki w nowym wyglądzie (prototyp Claude Design; kod w `components/vm/*`, `app/nowy-wyglad.css`,
nowe ekrany typu `app/pulpit`, `app/finanse`, `app/ogloszenia`, dane przez `lib/db.ts`) idzie **w całości na
jednym branchu `wyglad-v2`** z jednym PR do `main` (#278; zastąpił #277 z branchu `wyglad`,
który jest w nim w całości — na `wyglad` już nie commituj). Dla tej pracy to wyjątek od zasady
„jedno zadanie = jeden branch”:
- Nie zakładaj nowych branchy pod kolejne ekrany nowego wyglądu — commituj i pushuj na `wyglad-v2`
  (jeden commit na ekran/zmianę, opis po polsku).
- Przed pracą: `git switch wyglad-v2 && git pull`. Build i `npx tsc --noEmit` przed każdym commitem — bez zmian.
- Zmiany niezwiązane z nowym wyglądem (poprawki starej appki) dalej idą osobnymi branchami z `main`.

## Współpraca dwóch osób (i ich sesji Claude)

Nad repo pracują dwie osoby, każda z własnym Claude. Sesje nie widzą się nawzajem — jedynym wspólnym kanałem jest GitHub: ten plik, commity i pull requesty. Dlatego wszystko, co druga strona ma wiedzieć, musi trafić do jednego z nich.

**Na start każdego zadania**
- `git switch main && git pull`, potem `git log --oneline -15` i `gh pr list` — sprawdź, co ostatnio weszło i co jest w toku.
- Jeśli otwarty PR dotyka tych samych plików lub tej samej funkcji, powiedz o tym użytkownikowi, zanim zaczniesz.
- Nowy branch zawsze z aktualnego `main`, nazwa po polsku z myślnikami, opisująca zadanie (np. `popraw-zapisy-na-mecz`).

**W trakcie**
- Jedno zadanie = jeden branch = jeden PR. Małe PR-y, łatwe do przejrzenia.
- Po pierwszym commicie wypchnij branch i otwórz PR jako draft (`gh pr create --draft --base main`) — to sygnał dla drugiej osoby „nad tym pracuję”. Gdy gotowe: `gh pr ready`.
- Nie commituj ani nie pushuj na cudzy branch bez zgody jego autora.
- Przerywasz pracę w połowie? Wypchnij branch i dopisz w opisie PR, co zostało do zrobienia.

**Opis PR** (po polsku, w tym układzie):
- **Co** — co się zmienia z punktu widzenia użytkownika appki.
- **Dlaczego** — powód lub zgłoszenie.
- **Jak sprawdzić** — kroki do ręcznego przetestowania (testów automatycznych nie ma).
- **Baza danych** — nowy plik w `supabase/`? Napisz, czy został już uruchomiony w Supabase. Baza jest wspólna: migrację uruchamia jedna osoba, raz, i odnotowuje to w PR.
- **Do zrobienia / ryzyka** — jeśli coś zostało.

**Przed oznaczeniem PR jako gotowy**
- Zaktualizuj branch o `main` (`git pull origin main`, merge — bez rebase wypchniętych commitów) i sprawdź `npm run build` oraz `npx tsc --noEmit`.
- Konflikt w kodzie drugiej osoby: nie rozwiązuj go na zgadywanie — pokaż użytkownikowi, co koliduje, i zapytaj.

**Review**
- Każdy PR przegląda druga osoba (jej Claude może pomóc: `gh pr diff <nr>`, `gh pr view <nr> --comments`). Uwagi zostawiaj jako komentarze w PR, nie tylko na czacie — żeby autor i jego Claude je zobaczyli.
- Zmiany w tym pliku (`CLAUDE.md`) też idą przez PR i wymagają akceptacji obu osób.
