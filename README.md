<div align="center">

<img src="public/icons/icon-512.png" alt="Logo ESCO VolleyManager" width="120" />

# ESCO VolleyManager

**Aplikacja do prowadzenia amatorskiej grupy siatkarskiej — mecze, zapisy, kasa, statystyki i powiadomienia w jednym miejscu.**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![PWA](https://img.shields.io/badge/PWA-iOS_%7C_Android-5A0FC8?logo=pwa&logoColor=white)](#-aplikacja-mobilna)

[**Otwórz aplikację**](https://esco-volleymanager.vercel.app) ·
[**Pobierz na Androida**](https://github.com/CodeNestGroup/Siatk-wka/releases/latest) ·
[**Plan projektu**](https://github.com/CodeNestGroup/Siatk-wka/milestones?sort=title&direction=asc)

</div>

---

## 📖 O projekcie

ESCO VolleyManager zastępuje grupowy czat, kartkę z listą chętnych i zeszyt z wpłatami. Zawodnicy zapisują się na mecze, widzą, czy są w składzie czy na liście rezerwowej, płacą z góry do depozytu i dostają przypomnienia na telefon. Admin ma w jednym miejscu harmonogram, rozliczenia i kasę zespołu.

Aplikacja jest w całości po polsku i działa w przeglądarce, jako aplikacja na ekranie głównym iPhone'a (PWA) oraz jako aplikacja na Androida.

## ✨ Funkcje

| | |
|---|---|
| 🏐 **Mecze i zapisy** | Harmonogram z wyszukiwarką i filtrami, zapis jednym kliknięciem, skład podstawowy + automatyczna lista rezerwowa, blokada wypisania na mniej niż 2 h przed meczem, zgłaszanie urlopu, dodawanie meczu do kalendarza. |
| 💰 **Finanse** | Księga kasowa zespołu (wpłaty, sponsorzy, wydatki wg kategorii), rozliczenie każdego meczu, depozyty zawodników opłacane gotówką z góry, ostrzeżenie o kończącym się depozycie, eksport do CSV. |
| 📊 **Statystyki i sezony** | Ranking frekwencji, terminowość wpłat, podium TOP 3, „Twoja frekwencja”, zamykanie sezonów i porównywanie ich ze sobą, Zawodnik Sezonu. |
| 🏆 **MVP meczu** | Głosowanie na najlepszego zawodnika po zakończonym meczu, z wieczornym przypomnieniem. |
| 📢 **Ogłoszenia** | Tablica ogłoszeń od admina i graczy, kategorie, przypinanie, komentarze w formie dymków czatu. |
| 🔔 **Powiadomienia** | Prawdziwe powiadomienia push na telefon i komputer, dzwoneczek z licznikiem nieprzeczytanych, odświeżanie na żywo. |
| 🔎 **Wyszukiwarka** | Jedno pole (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd>) szukające po meczach, zawodnikach i ogłoszeniach naraz — odporne na literówki i brak polskich znaków. |
| 👥 **Zawodnicy i role** | Lista zawodników, aktywacja kont, uprawnienia admina, profil i ustawienia konta. |

## 📱 Aplikacja mobilna

- **Android** — plik APK do pobrania z [GitHub Releases](https://github.com/CodeNestGroup/Siatk-wka/releases/latest) (link jest też na ekranie logowania).
- **iPhone** — w Safari: *Udostępnij → Do ekranu początkowego*. Aplikacja uruchamia się wtedy na pełnym ekranie i może wysyłać powiadomienia.

## 🧰 Technologie

| Warstwa | Użyte narzędzia |
|---|---|
| Frontend | [Next.js 16](https://nextjs.org/) (App Router), [React 19](https://react.dev/), TypeScript |
| Wygląd | [Tailwind CSS v4](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/) (Base UI), ikony [Lucide](https://lucide.dev/) |
| Baza danych | [Supabase](https://supabase.com/) (PostgreSQL, RLS, funkcje RPC, Realtime) |
| Powiadomienia | Web Push (VAPID, biblioteka `web-push`) + Service Worker |
| Ochrona przed botami | Cloudflare Turnstile przy rejestracji |
| Hosting | [Vercel](https://vercel.com/) + Vercel Cron |

## 🏗️ Jak to działa

```mermaid
flowchart LR
    U["📱 Zawodnik / Admin<br/>przeglądarka · PWA · APK"]
    subgraph Vercel
        N["Next.js<br/>strony aplikacji"]
        A["API<br/>/api/push/*"]
        C["Vercel Cron<br/>/api/cron/*"]
    end
    S[("Supabase<br/>PostgreSQL + RLS")]
    P["🔔 Powiadomienia push"]

    U -- "wczytuje stronę" --> N
    U -- "zapytania i RPC<br/>(klucz anon)" --> S
    U -- "subskrypcja / wysyłka" --> A
    C -- "codzienne przypomnienia" --> A
    A --> S
    A --> P --> U
```

- **Prawie wszystko dzieje się w przeglądarce.** Strony to komponenty klienckie, które czytają i zapisują dane bezpośrednio w Supabase. Dlatego **o tym, kto co może, decydują reguły RLS w bazie**, a nie kod aplikacji.
- **Własne logowanie** (nie Supabase Auth): funkcja `verify_login` w bazie sprawdza hasło (bcrypt), a zalogowany zawodnik jest zapamiętywany w przeglądarce.
- **Serwer** to tylko trasy `app/api/*`: zapis subskrypcji, wysyłka powiadomień push i zadania cykliczne.

### Automatyczne przypomnienia

| Zadanie | Kiedy (UTC) | Co robi |
|---|---|---|
| `match-reminders` | codziennie 6:00 | przypomnienie o dzisiejszym meczu |
| `settlement-reminders` | codziennie 6:05 | przypomnienie adminowi o nierozliczonych meczach |
| `low-deposit-warning` | codziennie 6:10 | ostrzeżenie o kończącym się depozycie |
| `match-tomorrow` | codziennie 17:00 | pytanie „Grasz jutro?” do składu jutrzejszego meczu |
| `mvp-vote-reminder` | codziennie 20:00 | przypomnienie o głosowaniu na MVP |

Harmonogram jest w [`vercel.json`](vercel.json). Czas polski = UTC + 1 h zimą, + 2 h latem.

## 📂 Struktura projektu

```
app/
├── page.tsx            # pulpit: najbliższy mecz, harmonogram, akcje admina
├── login/              # logowanie, rejestracja, pobieranie aplikacji
├── players/            # zawodnicy i role
├── finances/           # kasa zespołu, depozyty
├── stats/              # statystyki, sezony, ranking
├── announcements/      # ogłoszenia i komentarze
├── settings/           # profil, powiadomienia, hasło, depozyt
├── api/push/           # subskrypcja i wysyłka powiadomień
└── api/cron/           # codzienne przypomnienia (Vercel Cron)
components/
├── dashboard/          # pasek boczny, szczegóły meczu, dzwoneczek, wyszukiwarka
├── pwa/                # rejestracja Service Workera, zachęta do instalacji
└── ui/                 # przyciski, modale, okna potwierdzeń
lib/                    # dostęp do danych, powiadomienia, klient Supabase, narzędzia
supabase/               # skrypty SQL (migracje uruchamiane ręcznie)
public/                 # ikony, logo, service worker (sw.js)
```

Każdy plik źródłowy zaczyna się od polskiego komentarza: *co to jest, co eksportuje, kto go używa, na co uważać*. To najlepszy punkt startu przy czytaniu kodu.

## 🚀 Uruchomienie lokalne

**Wymagania:** Node.js 20.9 lub nowszy, dostęp do projektu Supabase.

```bash
git clone https://github.com/CodeNestGroup/Siatk-wka.git
cd Siatk-wka
npm install
```

Utwórz plik `.env.local` w głównym folderze (nie trafia do repozytorium):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...

# Powiadomienia push i przypomnienia (opcjonalne lokalnie)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:...
CRON_SECRET=...
```

Klucze VAPID wygenerujesz poleceniem `npx web-push generate-vapid-keys`.

```bash
npm run dev          # serwer deweloperski → http://localhost:3000
npm run build        # build produkcyjny
npx tsc --noEmit     # sprawdzenie typów (build ich obecnie nie sprawdza)
```

> 💡 Żeby testować na telefonie w tej samej sieci Wi-Fi, dopisz IP komputera do `allowedDevOrigins` w `next.config.mjs`.

## 🗄️ Baza danych

Zmiany w bazie to skrypty SQL w folderze [`supabase/`](supabase/). Uruchamia się je ręcznie: *Supabase → SQL Editor → wklej → Run*. Każdy skrypt można bezpiecznie uruchomić ponownie, a na początku pliku jest po polsku opisane, co robi.

| Skrypt | Co dodaje |
|---|---|
| `password-hashing-migration.sql` | hashowanie haseł (bcrypt) i logowanie przez funkcję w bazie |
| `harden-anon-access.sql` | ukrycie kolumny z hasłami przed przeglądarką |
| `push-notifications.sql` | subskrypcje push i stan „przeczytane” |
| `enable-realtime-replication.sql` | odświeżanie na żywo (Realtime) |
| `announcement-comments.sql` | komentarze pod ogłoszeniami |
| `player-credit-ledger-migration.sql` | depozyty zawodników |
| `match-mvp-votes-migration.sql` | głosowanie na MVP |
| `seasons-migration.sql` | sezony i ich porównywanie |

> ⚠️ Podstawowy schemat bazy (tabele meczów, zawodników, transakcji…) nie jest jeszcze zapisany w repozytorium. Jest to zaplanowane w etapie 06.

## 🗺️ Plan projektu

Prace są podzielone na etapy — każdy to [milestone](https://github.com/CodeNestGroup/Siatk-wka/milestones?sort=title&direction=asc) z listą zadań, a kolejny etap zaczyna się po zamknięciu poprzedniego.

| | Etap |
|---|---|
| 00 | Przygotowanie i porządek |
| 01 | Inspiracje i projekt nowego wyglądu |
| 02 | Wdrożenie nowego wyglądu (WWW i mobilna) |
| 03 | Dodanie i usunięcie funkcji |
| 04 | Testy zabezpieczeń |
| 05 | Optymalizacja kodu |
| 06 | Czyszczenie starej bazy danych |
| 07 | Przeniesienie bazy na własny serwer |
| 08 | Testy po przeniesieniu bazy |
| 09 | Przeniesienie strony na własną domenę |
| 10 | Testy końcowe i start |
| 11 | Utrzymanie po starcie |

## 🤝 Jak pracujemy

1. Każda zmiana zaczyna się od [issue](https://github.com/CodeNestGroup/Siatk-wka/issues) — zadania, błędu albo pomysłu.
2. Przed pracą: `git pull`. Potem nowa gałąź, np. `git checkout -b popraw-logowanie`.
3. Przed commitem: `npm run build` — nie wrzucamy kodu, który się nie buduje.
4. Commity po polsku, krótko: *„Dodaj…”, „Popraw…”, „Usuń…”*.
5. Pull request z dopiskiem `Closes #numer` — po scaleniu zadanie zamknie się samo. Scala człowiek, po przejrzeniu zmian.

**Nigdy nie commitujemy:** plików `.env*`, `node_modules/`, `.next/` ani pozostałości starej wersji PHP (`engine/`, `js/`, `phpMyBackupPro/`).

## 👥 Zespół

Projekt tworzą [PodzoXD](https://github.com/PodzoXD) i [Bartosz-magister](https://github.com/Bartosz-magister) w ramach [CodeNestGroup](https://github.com/CodeNestGroup).
