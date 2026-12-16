# Strona dla gości (promocyjna) — wspólny plan Claude + Codex

Data: 2026-12-16. Źródła: design A („Wizualizacja strony VolleyManager – Strona główna”), design B („VolleyManager – strona dla gości 1”), model `esco-ball.glb`.
Pełna, niezależna analiza Codexa (xhigh): [analiza-codex.md](analiza-codex.md). Ten plik to wynik zestawienia obu analiz.

---

## 1. Werdykt w jednym akapicie

**Szkielet i przekaz z B, treść dowodowa i wygląd appki z A, piłka 3D jako jedyny „wow” w otwarciu.**
B lepiej sprzedaje: mówi do organizatora, ma jedno wezwanie „Zapytaj o cenę”, uczciwą sekcję „nie sprawdzi się, gdy” i formularz.
A lepiej pokazuje produkt: panel organizatora obok widoku gracza, terminarz, finanse, bezpieczeństwo, „dla kogo”, FAQ — ale to raczej katalog funkcji niż strona sprzedażowa, a pierwszy ekran jest w praktyce pusty (H1 ukryty jako sr-only, w eksporcie nie wczytuje się 18 z 31 obrazów).

## 2. Na czym obaj się zgadzamy

| Decyzja | Skąd | Dlaczego |
|---|---|---|
| Główny odbiorca: organizator amatorskiej grupy; szkoły, uczelnie, drużyny — jako jedna sekcja, nie osobne strony | B | Strona mówiąca do wszystkich nie trafia do nikogo |
| Jedno CTA: „Zapytaj o cenę” → `#kontakt`; „Zaloguj się” tylko dla obecnych graczy | B | Jedna akcja = wyższa konwersja |
| Paleta, fonty, wygląd UI jak w appce (`#F2F4FB`, `#0E1433`, kobalt `#2442D6`, żółć `#FFD12A`, Instrument Sans + Inter) | A (zgodne z `app/nowy-wyglad.css`) | Ciągłość z produktem, zero nowych fontów (B dokłada Bricolage Grotesque — wyrzucamy) |
| Bilet meczu z perforacją i żółtym „kuponem” jako motyw przewodni | B | Najbardziej charakterystyczny element obu projektów |
| Pokaz rezerwy na boisku: ktoś się wypisuje → R1 wchodzi do składu | B | Jedno zdarzenie tłumaczy najważniejszą regułę appki |
| **Wyrzucić pasek sponsorów** („Hossa Invest”, „Bank Asowy”…) | A | Zmyślone marki = fałszywy dowód popularności. Nie do obrony |
| **Wyrzucić przewijanie przejmujące stronę** (przypięta ciemna sekcja „Od zapisu do ścięcia”) | B | W teście sekcja była przez większość przewijania pustym granatowym ekranem. Zwykłe przewijanie + pokaz na kliknięcie |
| Bez opinii, liczb klientów, logotypów — tylko działanie funkcji na danych testowych z podpisem „dane przykładowe” | oba | Nie mamy prawdziwych |
| Teksty muszą zgadzać się z kodem appki (szczegóły niżej) | — | Klient sprawdzi to pierwszego dnia |

### Obietnice z makiet, które są nieprawdziwe (Codex sprawdził w kodzie)
- „6 kroków” tworzenia meczu → kreator ma **5 kroków** (`app/admin/mecze/kreator-meczu.tsx`). Pisać „Dodaj kilka piątków naraz”.
- B: „wypisać można aż do rozpoczęcia meczu” → **ze składu do 3 h przed meczem**, z rezerwy do startu (`lib/wypisy.ts`).
- B: po zapisie od razu „25 zł do zapłaty” → finanse liczą rozpoczęte mecze; depozyt może pokryć składkę przy wejściu do składu.
- Odznaki App Store / Google Play → nie ma ich: jest APK na Androida i „dodaj do ekranu głównego” na iPhonie.
- B, pakiet „Klub”: „osobny terminarz i kasa dla każdej grupy, kilku administratorów” → **appka obsługuje dziś jedną grupę**. Nie obiecujemy.

## 3. Gdzie się różniliśmy i jak to rozstrzygam

| Temat | Codex | Claude | Rozstrzygnięcie |
|---|---|---|---|
| **H1** | „Kto gra w piątek? Kto już zapłacił?” (B to obietnica pełnego składu) | „Skład na piątek zbiera się sam.” — pewny siebie, zapamiętywalny, mówi o efekcie | **H1 z B**, a dwa pytania Codexa jako nadtytuł nad nim. Do decyzji Mateusza (D1) |
| **Piłka 3D** | Statyczny render 180–220 px przy bilecie, WebGL tylko opcjonalnie ≥960 px | Piłka to podpis marki i jedyny efekt „wow”; za mała = dekoracja, nikt jej nie zauważy | **Kompromis:** obraz AVIF zawsze pierwszy (nie psuje LCP), na wydajnym desktopie podmiana na WebGL 300–360 px z obrotem przy przewijaniu i obracaniem myszą. Telefon: statyczny obraz 120–150 px. Szczegóły w §5 |
| **Pakiety** | Żadnych — brak potwierdzonej oferty | Zgoda co do 3 pakietów z B, ale „wersja z Waszym logo i kolorami” (z A) to realna usługa, jeśli zespół chce ją robić | Pakietów nie pokazujemy. Jeden blok „Dopasujemy do Was” tylko jeśli potwierdzisz, że robicie wersje na zamówienie (D3) |
| **Bezpieczeństwo** | Pominięte | Szkoły i uczelnie zapytają o dane — warto pokazać | Jeden wąski pasek z 3 prawdziwymi faktami: hasła hashowane (bcrypt), limit prób logowania, nowe konta zatwierdza organizator. Bez „ochrony przed botami” na wyrost |
| **Wyszukiwarka w FAQ (B)** | Nie | Nie | Zgoda: 5–7 pytań, natywne `details/summary` |

## 4. Układ strony (od góry)

Siatka: treść maks. 1200 px, 12 kolumn, odstęp 24 px; poniżej 960 px jedna kolumna; telefon margines 20 px (16 px przy 320 px).
Typografia: H1 Instrument Sans 700, `clamp(40px, 5vw, 68px)`; H2 `clamp(30px, 3.4vw, 46px)`; treść Inter 17/26 (telefon 16/24).
Ruch: 160–240 ms, `cubic-bezier(.2,.8,.2,1)`; tekst i CTA widoczne od pierwszej klatki (bez wjazdów nagłówka).

| # | Sekcja | Treść | Desktop / telefon | Ruch |
|---|---|---|---|---|
| 1 | **Pasek** (przyklejony) | Logo ESCO VolleyManager · Jak to działa · Rozliczenia · Pytania · Zaloguj się · **Zapytaj o cenę** | 72 px / 60 px, na telefonie tylko logo + logowanie + CTA | brak |
| 2 | **Otwarcie** | Nadtytuł (2 pytania), H1, lead: „Zawodnicy sami się zapisują, rezerwa wchodzi na zwolnione miejsca, a wpłaty widzisz bez Messengera i notatek.” CTA + link „Zobacz, jak działa rezerwa”. Obok: bilet przykładowego meczu (Piątek 19:00 · 12/12 · rezerwa 2 · 25 zł) + **piłka 3D** nad rogiem biletu | 6+6 kolumn / najpierw tekst i pełnej szerokości CTA, pod spodem bilet | piłka: §5 |
| 3 | **Rezerwa** (jeden ciemny pas `#0A0F24`) | „Ktoś się wypisuje. Kto wchodzi do gry?” Boisko SVG + kolejka R1/R2, przycisk „Pokaż wypis” | 5 kol. tekst + 7 kol. boisko / przycisk nad boiskiem | na kliknięcie: koszulka znika 120 ms, R1 wjeżdża 300 ms, podpis po 520 ms; `aria-live` |
| 4 | **Widok gracza ↔ panel organizatora** | Zrzut panelu organizatora obok telefonu gracza (pomysł z A): organizator dodaje mecz → gracz widzi go i dostaje powiadomienie | laptop + telefon / sam telefon + podpis | powiększenie zrzutu na klik |
| 5 | **Rozliczenia** | „Kto już zapłacił za halę?” — zaległości w panelu, gotówka oznaczana jednym kliknięciem, depozyt gracza | wycinek finansów + wycinek „Mój depozyt” | brak; CTA powtórzone |
| 6 | **Seria meczów** | „Dodaj kilka piątków naraz” — podsumowanie kreatora (4 daty) + terminarz gracza; jedna linia o ogłoszeniach, statystykach sezonu i MVP | 2 kadry / 1 kadr | brak |
| 7 | **Dla kogo + kiedy się nie sprawdzi** | Grupy znajomych, drużyny amatorskie, sekcje szkolne i uczelniane (krótko, bez siatki identycznych kart) + uczciwa lista z B: nie zapisuje wyników setów, nie przyjmuje płatności kartą | 2 kolumny / akapity | brak |
| 8 | **Bezpieczeństwo** (pasek) | 3 fakty z §3 | 1 wiersz / 3 wiersze | brak |
| 9 | **FAQ** | 5–7 pytań (gotowa lista w analizie Codexa §3): instalacja, akceptacja kont, termin wypisu, płatności, cena | `details/summary`, wiersze ≥52 px | brak |
| 10 | **Kontakt** (granatowy pas) | „Zapytaj o cenę” + formularz (§6) | 5+7 kolumn / jedna kolumna | tylko stany wysyłki |
| 11 | **Stopka** | Nazwa podmiotu, dokumenty prawne (gdy będą gotowe), Zaloguj się, kontakt | — | — |

Z A świadomie **nie bierzemy**: interaktywnej makiety całej appki (~300 KB szablonu, kilkadziesiąt animacji `@keyframes`) — to demo, nie strona sprzedażowa; zastępujemy ją prawdziwymi zrzutami.

## 5. Piłka 3D

**Stan modelu** (pomiary nasze i Codexa): 1,87 MB, 24 864 trójkątów (OK), ale **18 osobnych siatek** (do 18 wywołań rysowania), 6 tekstur JPEG = 57% pliku, same mapy normalnych to połowa pliku. Tekstury Yellow i Valve są w 99% identyczne.

**Do zrobienia z modelem:**
1. Scalić geometrię według materiału → 2–3 wywołania rysowania.
2. Tekstury do 512 px (próba Codexa: 1,06 MB → 0,22 MB), wentyl obrócić do tyłu i współdzielić materiał Yellow.
3. Kompresja meshopt albo Draco (porównać). **Cel ≤400 kB, granica 550 kB.**
4. Wyrenderować z tego samego kadru obraz zastępczy AVIF/WebP z przezroczystością (240/480 px, ≤25/55 kB).

**Zachowanie na stronie:**
- Pierwsza klatka to zawsze obraz (0 B JS do 3D na start). WebGL ładowany dynamicznym `import()` dopiero gdy: szerokość ≥960 px, WebGL2, brak `prefers-reduced-motion` i oszczędzania danych, >2 rdzenie. Inaczej zostaje obraz.
- Podmiana obrazu na scenę po narysowaniu pierwszej klatki, przenikanie 160 ms, bez skoku układu.
- Pierwsze ~300 px przewijania obraca piłkę (oś Y o ok. 32°, lekko w dół), do tego obracanie myszą z bezwładnością. Bez stałej pętli, bez lotu piłki przez stronę, bez przypinania. 0 kl./s w bezruchu, zatrzymanie poza ekranem.
- Three.js jest już w `package.json`; wzorzec sprawdzania urządzenia i sprzątania zasobów jest w `components/vm/scena-logowania-3d.ts`. Bez React Three Fiber i `<model-viewer>` (nowe paczki).

**⚠️ Ryzyko znaku towarowego:** obok modelu leży `Bez-Mikasa-z-oznaczeniami.glb`, a niebiesko-żółty układ paneli to znany wygląd piłki Mikasa. Na stronie, która ma sprzedawać produkt, lepiej nie mieć piłki łudząco podobnej do cudzej marki. Propozycja: kolory ESCO (kobalt `#2442D6` + żółć `#FFD12A` + biel) i inny układ paneli albo logo ESCO na panelu (D4).

## 6. Formularz kontaktowy

- **Pola:** e-mail (wymagany), liczba osób w grupie (opcjonalnie: do 15 / 16–30 / powyżej 30 / trudno powiedzieć), wiadomość (opcjonalnie, maks. 1000 znaków, „Nie podawaj danych zawodników ani uczniów”). Opcjonalnie imię. Bez telefonu i wyboru pakietu.
- **Antyspam:** ukryte pole-pułapka (wzorzec w `app/api/auth/rejestracja/route.ts`) + limit 5 prób z IP na 15 min (`lib/limit-prob.ts`, `lib/ip-klienta.ts`). Bez CAPTCHY.
- **Zaplecze:** `POST /api/kontakt` → mail do jednej skrzynki przez usługę poczty transakcyjnej. **To nowa paczka albo konto → wymaga Twojej zgody (D2).** Alternatywa bez nowych paczek: zapis do nowej tabeli w bazie (migracja w `supabase/`) i podgląd zgłoszeń w panelu admina.
- **🛑 Blokada publikacji:** `/polityka-prywatnosci`, `/rodo`, `/regulamin` pokazują dziś „Dokument jest w przygotowaniu”. Formularza zbierającego e-maile nie publikujemy bez prawdziwej klauzuli informacyjnej (kto jest administratorem danych, cel, okres przechowywania). Bez wymuszonego checkboxa „zgadzam się na RODO” — podstawą jest odpowiedź na zapytanie.
- **Szkoły:** gdy grupą są uczniowie, appka przetwarza dane osób niepełnoletnich. Przed sprzedażą szkołom trzeba to ogarnąć prawnie (umowa powierzenia, zgody). Na stronie nie obiecujemy szkołom niczego, czego nie jesteśmy w stanie podpisać.

## 7. Technika

- **Adres:** `/o-aplikacji` (statyczna, bez sesji i bazy) + link „Prowadzisz grupę? Poznaj VolleyManager” na `/logowanie`. Nie ruszamy `/`, bo manifest PWA startuje z `/` i powracający gracz trafiłby na reklamę (D5).
- Komponenty klienckie tylko dla: pokazu rezerwy, powiększania zrzutów, formularza, piłki 3D. Reszta to Server Component.
- Style w `app/nowy-wyglad.css` pod klasą strony (np. `.vm-oferta`), przed blokiem `prefers-reduced-motion`.
- `images.unoptimized: true` → zrzuty przygotowujemy ręcznie w kilku szerokościach (`srcset` 480/800/1280).
- **Zrzuty ekranu:** baza jest wspólna z prawdziwą grupą. Dane testowe (fikcyjni gracze i mecze) muszą być niewidoczne dla prawdziwych graczy albo posprzątane od razu po zrobieniu zrzutów — zaplanujemy to przy realizacji.
- **Odbiór:** Lighthouse mobile ≥90 wydajność / 100 dostępność; LCP ≤2,5 s, CLS ≤0,1; test 320/390/768/1024/1440 px, klawiatura, wyłączony ruch, brak WebGL.

## 8. Decyzje dla Mateusza

- **D1. H1:** „Skład na piątek zbiera się sam.” (rekomendacja) czy „Kto gra w piątek? Kto już zapłacił?”
- **D2. Gdzie trafiają zgłoszenia z formularza:** mail przez zewnętrzną usługę (nowa paczka/konto) czy tabela w bazie + podgląd w panelu admina (migracja)?
- **D3. Wersje na zamówienie:** czy naprawdę robicie wersje z logo i kolorami / dla innych grup? Jeśli tak — jeden blok „Dopasujemy do Was”. Jeśli nie — wycinamy.
- **D4. Piłka:** zmieniamy wygląd na kolory i układ ESCO (rekomendacja), czy zostaje obecna?
- **D5. Adres:** `/o-aplikacji` (rekomendacja) czy strona pod `/` dla niezalogowanych?
- **D6. Kto jest administratorem danych** (nazwa podmiotu do stopki i klauzuli) i kto napisze politykę prywatności?

### Decyzje podjęte 2026-12-16
- **Zakres:** na razie tylko podgląd na Vercelu, nie publikacja. Strona sprzedażowa tylko dla ESCO (bez wersji z logo klienta).
- **D1:** H1 „Skład na piątek zbiera się sam.”, dwa pytania jako nadtytuł.
- **D2:** formularz wyszarzony z napisem „Już wkrótce”, bez zaplecza. Sprawy prawne (D6) później — administratorem będzie firma.
- **D3:** wycinamy blok „Dopasujemy do Was”.
- **D4:** zostaje klasyczny układ 18 paneli (jest ogólny, nie Mikasy), ale kolory zmieniamy na kobalt `#2442D6` + żółć `#FFD12A` + biel i dodajemy logo ESCO na jednym panelu.
- **D5:** `/o-aplikacji`; `/` → zalogowany do `/pulpit`, niezalogowany do `/o-aplikacji`; stare linki `/?match=` nadal mają pierwszeństwo. Wymaga zmiany `start_url` w manifeście na `/pulpit`, żeby zainstalowana appka po wygaśnięciu sesji pokazywała logowanie, a nie reklamę.
- **Piłka — choreografia „przystanków” (wzór: filmik z pszczołą, 2026-12-16).** Zastępuje §5 „Zachowanie na stronie”:
  - Jedna piłka przez całą stronę: stała, przezroczysta warstwa WebGL nad treścią (`pointer-events:none` poza otwarciem).
  - Każda sekcja ma swój **przystanek**: miejsce i obrót piłki zaplanowane razem z układem sekcji (np. otwarcie: duża, po prawej obok biletu; rezerwa: mała, przy boisku; rozliczenia: po lewej; finał: nad przyciskiem). Między przystankami piłka leci łukiem i kręci się zgodnie z przewijaniem (płynne dociąganie, ok. 0,1 na klatkę), przewijanie w górę cofa lot.
  - Finał: sekcja „Gotowi na pierwszy mecz?”, piłka spada i odbija się od przycisku „Zapytaj o cenę”; przycisk ugina się (ok. 4 px, 180 ms). W podglądzie formularz jest wyszarzony z napisem „Już wkrótce”.
  - Otwarcie: piłkę da się obracać myszą (z bezwładnością), tylko tam.
  - **„Globus-nawigacja” odłożona na v2.** Menu w obracającej się kuli jest trudne do odkrycia, połowa pozycji jest zawsze z tyłu, na telefonie przeciąganie koliduje z przewijaniem. Zwykły pasek u góry zostaje.
  - Telefon (<960 px), `prefers-reduced-motion`, brak WebGL: bez lotu; statyczny obraz piłki w otwarciu i przy formularzu.
  - Bez nowych paczek: przystanki liczone własnym kodem (pozycja sekcji + interpolacja), Three.js już jest. GSAP tylko za zgodą, jeśli własny kod okaże się za słaby.
  - W filmiku realistyczna pszczoła to najpewniej sekwencja wyrenderowanych klatek przewijanych scrollem. Piłka to prosta bryła, więc renderujemy ją na żywo, co daje obracanie myszą i mniejszą wagę.

## 9. Kolejność prac

1. Decyzje D1–D6.
2. Optymalizacja piłki + obraz zastępczy.
3. Szkielet `/o-aplikacji`: sekcje 1–2 i 9–11, formularz z zapleczem.
4. Pokaz rezerwy (sekcja 3).
5. Zrzuty na danych testowych → sekcje 4–6.
6. Sekcje 7–8, test na telefonach, Lighthouse.
7. Piłka WebGL na koniec — strona musi działać i sprzedawać bez niej.
Każdy krok osobny PR.
