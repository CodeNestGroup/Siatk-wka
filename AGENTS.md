<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md

## Project

ESCO VolleyManager — a Polish-language PWA for running a local volleyball group: matches and sign-ups (main roster + waitlist), cash payments and player deposits, announcements, stats/seasons, MVP voting, web-push notifications. Next.js 16 (App Router) + React 19 + Tailwind v4 + własne komponenty `components/vm`, backed by Postgres in Supabase, deployed on Vercel. UI text, code comments and commit messages are in Polish.

## Commands

```bash
npm run dev          # dev server on :3000 (also .claude/launch.json "volley-dev")
npm run build        # production build
npx tsc --noEmit     # type-check — needed because next.config.mjs sets typescript.ignoreBuildErrors: true
```

There is no test suite. `npm run lint` runs `eslint .`, but ESLint is not installed and there is no config, so it does not work as-is.

To test from a phone on the LAN, the Mac's IP must be listed in `allowedDevOrigins` in `next.config.mjs`.

Required env (`.env.local`): `DATABASE_URL` (Postgres w Supabase, pooler), `SESSION_SECRET` (min. 32 znaki, podpis ciasteczka sesji); for push/cron also `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`. The same are set on Vercel (functions run in `fra1`, next to the database — `vercel.json`).

## Architecture

**Server-side data, thin client.** Each screen is `app/<ekran>/page.tsx` (server component: session guard + first data load, `export const dynamic = "force-dynamic"`) plus a client `*-ekran.tsx`. SQL lives in `lib/<ekran>.ts` (`lib/mecze.ts`, `lib/finanse.ts`, `lib/admin-*.ts`, …) and goes through `lib/db.ts` (postgres.js, `DATABASE_URL`, `prepare: false`, server-only). Client mutations call `app/api/*` route handlers, which re-check the session. Admin panel: `app/admin/*` + `app/api/admin/*`. Each screen has `loading.tsx` (`components/vm/ladowanie-ekranu.tsx`) so tab switches show a skeleton at once.
- **Run queries one after another, not in `Promise.all`** — parallel queries through the Supabase pooler used to hang connections and the whole server.
- The browser never talks to the database. The old client-side app (anon-key Supabase client, `localStorage` session `volley_user`) was removed; `supabase/odbierz-prawa-anon-public.sql` revokes anon/authenticated rights in `public`.

**Auth (custom, not Supabase Auth).** `POST /api/auth/logowanie` checks the password with the DB function `verify_login` (bcrypt in Postgres; hashing via trigger on `players.password`) and blocks deactivated accounts (`player_status_id = 2`). The session is an HMAC-signed httpOnly cookie `vm_sesja` (`lib/sesja.ts`, `SESSION_SECRET`, 30 days); `pobierzZalogowanego()` reads it and loads the player. Pages redirect to `/logowanie?dalej=…` without a session. Admin = `role_id === 1` (`czyAdminRola`). Client side, `components/vm/use-sesja.ts` only mirrors `/api/auth/ja` for the header — real checks are on the server.
- The server connects as `postgres` and can read `players.password`: **never select or return that column** — always list columns explicitly.

**UI.** New look only: `components/vm/*` (AppShell, ui.tsx, mecz-format.ts, …), styles in `app/nowy-wyglad.css` (add new rules before the `prefers-reduced-motion` block). `/` and the old addresses (`/login`, `/finances`, `/announcements`, `/players`, `/stats`, `/settings`) are just redirects to the new screens.

**Domain rules worth knowing:**
- Roster = first `capacity` registrations by `created_at`; the rest is the waitlist.
- Deposits: `player_credit_ledger` is append-only (positive = top-up, negative = spent on a match); view `player_balances` aggregates it. `match_registrations.paid_from_credit` marks fees paid from deposit so they aren't counted twice in a match's cash settlement.
- Seasons: `seasons.closed_at IS NULL` = the active season; new matches get `season_id` of the active one; `/stats` filters by season.
- Read/unread state (tab badges, e.g. new announcements) is per-player in the DB (`notification_reads`, `lib/admin-ogloszenia.ts`, `lib/ogloszenia.ts`), not localStorage.

**Push notifications.** Browser side: `lib/push.ts` (used by `/ustawienia`) (subscribe → `/api/push/subscribe`; `notifyPush` → `/api/push/send`, session required). Server side: `lib/push-server.ts` `sendPushToAll` (VAPID via `web-push`, prunes 404/410 subscriptions, supports `excludePlayerId`/`onlyPlayerIds`). Cron routes in `app/api/cron/*` read data via `lib/db.ts` and call `sendPushToAll` directly; schedules live in `vercel.json` (Vercel Hobby = at most once per day each), auth via `Authorization: Bearer $CRON_SECRET`, and "today" is computed in `Europe/Warsaw`.

**PWA.** `public/sw.js` is intentionally minimal — never caches API/data requests (network-first navigations, cached images only); bump `CACHE_NAME` when changing caching. The iOS-specific metadata in `app/layout.tsx` (`appleWebApp`, `apple-mobile-web-app-capable`, `viewportFit`) is required for standalone mode — don't remove it. The Android APK is hosted in GitHub Releases, not in the repo (`public/downloads/*.apk` is git/vercel-ignored, >100MB); `/logowanie` links to it (`components/vm/instalacja-appki.tsx`).

## Database migrations

`supabase/*.sql` are hand-run scripts (Supabase Dashboard → SQL Editor), written to be idempotent, each with a Polish header explaining context and what it does. There is no migration runner. When a code change depends on a schema change, add a new idempotent SQL file in the same style and note that both must be deployed together.

## Conventions

- Each source file starts with a Polish header comment: *Co to jest / Eksportuje / robi / Używany przez / Uwagi*. Keep it updated when changing a file's role, and follow the pattern for new files. Inline comments explain the *why* (often a past bug).
- Import alias `@/*` → repo root. UI components live in `components/vm`, styles in `app/nowy-wyglad.css` (Tailwind is still loaded via `app/globals.css`).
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
## Nowy wygląd appki

Przebudowa na nowy wygląd jest zakończona (#278 zmergowany do `main`, stara appka wycofana). Branch `wyglad-v2` nie jest już używany — każda zmiana idzie normalnie: osobny branch z `main` i PR.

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
- Zmiany w tym pliku (`AGENTS.md`) też idą przez PR i wymagają akceptacji obu osób.

## Praca z gitem

- Każde zadanie na osobnym branchu.
- Nigdy nie używaj `git add .` ani `git add -A`.
- Dodawaj tylko pliki, które zmieniłeś.
- Pushuj tylko własny branch. Nigdy nie pushuj na main. Nigdy nie merguj bez zgody człowieka.

## Podział pracy: Claude i Codex

Gdy przy zadaniu pracują oba agenty, Codex robi ciężką robotę, a Claude oszczędza limit tokenów.

- **Codex:** nowe funkcje, logika, SQL, API, poprawki błędów, refaktor, zmiany w wielu plikach. Zadania trafiają najpierw do Codexa.
- **Claude:** wygląd i UX (układ, kolory, animacje, teksty w interfejsie) oraz review gotowych branchy Codexa (diff względem `main`).
- **Review krzyżowe:** Claude przegląda branche Codexa, Codex przegląda branche Claude'a (`/codex:review --base main`) — raz na gotowy branch.
- Zadanie z częściami z obu działek: zrób swoją część, a resztę wypisz na końcu odpowiedzi jako „Dla Claude:” albo „Dla Codexa:” — nie rób jej sam.
- **Decyduje człowiek.** Jeśli wolisz zrobić coś inaczej niż w poleceniu, uważasz, że zadanie lepiej pasuje drugiemu agentowi, albo nie zgadzasz się z uwagą z review — napisz krótko opcje i dlaczego, i poczekaj na decyzję. Nie rozstrzygaj sam.
- Agenty pracują po kolei w tym samym folderze. Równolegle tylko w osobnym `git worktree`, żeby nie przełączać sobie nawzajem branchy.
