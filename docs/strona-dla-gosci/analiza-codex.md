# ESCO VolleyManager — strona dla organizatorów amatorskiej siatkówki

**Decyzja projektowa.** Wybrać narrację B, wygląd aplikacji z A i pokazać dwa konkretne rezultaty. Po wypisie pierwsza osoba z rezerwy wchodzi do składu. Po meczu organizator wie, komu zostało coś do zapłaty. Obie rzeczy da się udowodnić na ekranie. Do formularza prowadzi jedno wezwanie **„Zapytaj o cenę”**. Logowanie pozostaje dostępne dla obecnych graczy.

**Zakres i pewność.** Porównałem oryginalne eksporty HTML z szablonami A i B, przeczytałem konspekty, HTML, CSS i logikę JS, obejrzałem osadzone podglądy mobilne A i tekstury GLB. Wybrane zachowania sprawdziłem w kodzie lokalnej aplikacji. To przegląd źródeł i zasobów, bez uruchamiania prototypów w przeglądarce ani testów na urządzeniach. Oceny czytelności i konwersji są hipotezami projektowymi. Wymiary z prototypów podaję według ich deklaracji, a budżety w dalszej części są celami do pomiaru.

## 1. Analiza obu projektów

### A — „Wizualizacja strony VolleyManager (Copy) - Strona główna”

**Kierunek wizualny.** Strona zaczyna się jak pulpit lokalnej grupy. Jasne tło `#F2F4FB`, białe powierzchnie, atrament `#0E1433`, kobalt `#2442D6`, żółć `#FFD12A`. Instrument Sans 600 w nagłówkach, Inter w treści, cyfry tabelaryczne. Ta paleta i oba kroje rzeczywiście występują w `app/nowy-wyglad.css`. Biały nagłówek ma 85 px na komputerze. Bilet ma do 86 rem szerokości, lewa część zajmuje ok. 42%. Środek strony przechodzi od trzech kolumn do gęstej galerii i makiet urządzeń. Na obsługiwanych desktopach od 900 × 700 px większość sekcji wypełnia co najmniej 100 svh. Dużo wolnego miejsca wokół bardzo drobnych elementów wewnątrz kart.

| Kolejność | Co zawiera projekt | Ocena i decyzja |
|---|---|---|
| 1. Pasek i bilet | Logo, logowanie, trening w ESCO Jaworze, data, licznik, mapa, 25 zł, 9/12, lista → boisko → ogłoszenia. Pod spodem przesuwający się pasek partnerów i przejście do opisu. | Dobra hierarchia dla kogoś, kto chce dziś zagrać. Widoczny tytuł „Trening Siatkówki” i „Zaloguj się i zapisz” sugerują nabór. H1 jest dostępny dla czytników, wizualnie ukryty. Brakuje powodu, by kupić produkt dla własnej grupy. |
| 2. Wprowadzenie | Trzy korzyści dotyczące zapisów, zmian i ogłoszeń z komentarzami. | „Koniec z listami na czacie” trafia w sedno. Powtórzenie tytułu z przycisku zużywa miejsce. „Wszyscy wiedzą od razu” pomija ustawienia powiadomień. Brakuje pieniędzy. |
| 3. Galeria | 6 widoków organizatora, 6 dla gracza w WWW i 5 w telefonie. Lista, zrzut, ciemny opis, strzałki i powiększenie w dialogu. | Najcenniejszy materiał A. Rozdziela role i pozwala obejrzeć szczegóły. Siedemnaście wyborów przerzuca na gościa zadanie znalezienia najważniejszej funkcji. Pokazać trzy konkretne sytuacje. |
| 4. Pokaz | Symulowany laptop, kursor, wpisywanie, zbliżenia, utworzenie serii, telefon z powiadomieniem, próbny zapis, tryb swobodny i powtórka. | Warto zachować związek między działaniem organizatora a efektem u gracza. Deklaracja „wszystko działa” jest za szeroka dla makiety z wybranymi aktywnymi obszarami. Drugi rozbudowany pokaz po galerii opóźnia kontakt. |
| 5. Odbiorcy i dostosowanie | Znajomi, kluby, firmy, szkoły i uczelnie. Dalej własny wygląd, nowe funkcje i inne sporty, odsyłacz do kontaktu. | Konkretny motyw cotygodniowego grania warto przenieść wyżej. Równorzędne kafle rozmywają głównego odbiorcę. Zakres przeróbek i obsługi innych sportów wymaga potwierdzenia handlowego. |
| 6. Urządzenia | Trzy karty Android, iOS i WWW. | Zachować informację o przeglądarce. React nie odpowiada na pytanie organizatora, czy każdy musi coś instalować. |
| 7. Bezpieczeństwo | Ciemna sekcja o hasłach, próbach logowania, akceptacji kont, botach i wsparciu. | Zostawić akceptację kont w FAQ. Nagłówek „Hasła są zaszyfrowane” myli szyfrowanie ze skrótem opisanym pod nim. Bez deklaracji o gwarantowanym wsparciu. |
| 8. Pytania | Siedem otwartych kart z ikoną pytajnika, głównie instrukcje dla zawodnika. | Łatwo przeszukać wzrokiem na szerokim ekranie, długo przewijać na telefonie. Wątpliwości kupującego giną w instrukcji obsługi. |
| 9. Kontakt i stopka | Żółte pole „Zapytaj o cenę”, lista danych do wysłania, zastępczy e-mail i telefon, ciemna stopka, sponsorzy, linki prawne. | Dobry kolor zakończenia. Brak formularza, linki do `#`, logowanie do `Login.dc.html`. Nazwy partnerów i zastępcze logo nie są dowodem współpracy. Usunąć. |

**Ruch i dostępność.** Zostawić link pomijający nawigację, widoczny fokus, możliwość powiększenia i krótkie przenikanie zrzutów. A ma wejścia słów spod maski, chowany nagłówek, pasek partnerów w pętli 36 s oraz nawigację między sekcjami. W `A.js` funkcje `fpOn`, `onWheel`, `onKey` i `fpTo` przejmują na części komputerów kółko, strzałki i klawisze stronicowania. Ruch trwa 650–1150 ms, potem kolejne 380 ms blokady dla kółka. Nad listą ten sam gest zmienia zrzut, nad laptopem przewija makietę. Ograniczenie ruchu skraca przejścia, lecz pozostawia zmianę znaczenia gestu. To szczególnie kosztowne w drodze do kontaktu.

**Telefon i wiarygodność.** Poniżej 760 px bilet łączy jednostki `cqw` z `zoom:2.3`. Podgląd galerii przy szerokości do 960 px dostaje 60 vh, a obraz można przewijać wewnątrz. Grozi to drobnym tekstem i trudnym wyjściem z podglądu. Statyczna data „4 stycznia” zostaje, choć `countdown()` po terminie przesuwa cel o tydzień. W oryginale są m.in. mobilne WebP 720 × 1463. Osobno `GAL` buduje ścieżki `/_blob/…` dla galerii, więc komplet samodzielnych podglądów WWW wymaga weryfikacji. Zrzuty wykonać ponownie. Nie przenosić wielokrotnie nadpisywanych reguł kolejnych „rund” CSS.

### B — „VolleyManager – strona dla gości 1”

**Kierunek wizualny.** B od razu przypomina ofertę. Tło `#F4F5F8`, tekst `#0B1020` i `#3B4258`, ciemne pasy `#090D1F` z narożnikami 28 px, żółć `#FFD12A`, kobalt w pokazach. Bricolage Grotesque 750, H1 44–74 px, interlinia 0,96, światło −0,035 em. Inter 17 px, wstęp 19 px. Kontener 1248 px z 24 px po bokach, dwie kolumny otwarcia w odstępie 72 px, pionowe odstępy często 112–128 px. Więcej hierarchii niż w A, choć prawie każda kolejna funkcja dostaje rozmiar osobnej kampanii.

| Kolejność | Co zawiera projekt | Ocena i decyzja |
|---|---|---|
| 1. Nawigacja | Przyklejona biała kapsuła 1180 × 62 px, kotwice, miniaturowy bilet po przewinięciu, logowanie i cena. | Dobra stała droga do kontaktu. Miniaturowy bilet podtrzymuje konkurencyjny cel. Poniżej progu 1120 px znikają kotwice, przy ≤560 px także logowanie z paska. |
| 2. Otwarcie | „Skład na piątek zbiera się sam.”, opis organizatora, cena i pokaz, trzy dopiski, obok przechylony bilet z żółtym kuponem, licznikiem i plikiem kalendarza. | Najlepszy początek obu wersji. Piątek przywołuje konkretną sytuację. „Sam” sugeruje gwarancję frekwencji. Najjaskrawszy obiekt zachęca do „Zapisz się”, po oderwaniu pokazuje logowanie. Sprzedajemy organizację grupy, więc kupon powinien pokazywać efekt. |
| 3. „Od zapisu do ścięcia” | Ciemne boisko izometryczne, trzy etapy, koszulki wpadają na miejsca, wypada gracz, wchodzi R1, następuje atak. | Awans z rezerwy tłumaczy produkt jednym ruchem. Ścięcie daje charakter, ale domyślne zakończenie „skład jest pełny” wymaga chętnej osoby na rezerwie. |
| 4. Widok gracza | Kolejna karta meczu, klikalne koszulki, zapis i wypis, rezerwa, legenda, komunikat oraz reset. | Użyteczna możliwość eksperymentu. Kliknięcie cudzej koszulki pozwala ją usunąć, a wolnej wybrać konkretne miejsce. Makieta sugeruje graczowi uprawnienia i wybór pozycji, których nie oddaje kolejność zapisów w aplikacji. |
| 5. Organizator | Przyklejony laptop, sześć opisów kreatora i siódmy stan końcowy, seria czterech spotkań. | Jeden z najlepszych argumentów dla kupującego trafia dopiero za dwa pokazy zapisów. Zostawić rezultat i autentyczne kadry. |
| 6. Telefon | Ciemne tło, obrót telefonu do widza, jasny i ciemny motyw, ponowny zapis, kwota do zapłaty. | Dobrze pokazuje skalę mobilną. To już kolejny niezależny stan meczu. Przełącznik motywu zajmuje miejsce należne rozliczeniom organizatora. |
| 7. Dopasowanie | „Sprawdzi się, gdy” i „Nie sprawdzi się, gdy”, Jaworze, komunikator, hala, frekwencja, ograniczenia. | Najlepszy fragment kwalifikujący. Zachować sytuacje i granice możliwości. Zdanie o wystarczającej grupie na czacie niepotrzebnie odsyła część zainteresowanych. Historię powstania potwierdzić przed publikacją. |
| 8. Pakiety | Drużyna, Klub, Własna marka. Trzy takie same CTA wstępnie wybierają wariant formularza. | Układ sugeruje istniejący cennik, ale żadna karta nie zawiera ceny. Osobne kasy i terminarze wielu grup, domena, branding i migracja zawodników nie są potwierdzoną ofertą. Całą sekcję pominąć. |
| 9. Pytania | Siedem odpowiedzi, wyszukiwanie, sugestie, wyróżnienia, wynik pusty z linkiem do formularza. | Dobre pytania o instalację i wpłaty. Dla tej długości listy wystarczą rozwijane odpowiedzi. Usunąć sugestie o turniejach. |
| 10. Kontakt i stopka | Ciemna sekcja, sześć grup pól, żółty przycisk, sukces, ponowna wysyłka, linki prawne i informacja o fikcyjnych danych. | Właściwy cel. `submitForm()` sprawdza długość nazwy i wzorzec e-maila, potem ustawia `sent: true` lokalnie. Brakuje wysyłki, błędu sieci, działającej polityki. Dopisek o przykładach powinien być przy materiale. |

**Ruch i koszt uwagi.** B ma druk biletu (850 ms po 200 ms zwłoki), przechył za kursorem, odrywanie kuponu (750 ms), paraboliczny lot piłki SVG 36 px przez kolejne sekcje aż do przycisku formularza. Kod respektuje ograniczenie ruchu, stosuje pasywne przewijanie, `requestAnimationFrame`, przywraca fokus po oderwaniu i ma komunikaty statusu. Warto zachować te ostatnie rozwiązania. Scena boiska w trybie przypiętym dodaje 1500 px. Przy wysokości okna 900 px siedem pozycji kreatora ma dodatkowo co najmniej 7 × 450 = 3150 px łącznej wysokości. Tak długi pokaz opóźnia dotarcie do argumentów finansowych. Lot piłki wymaga szerokości ≥1180 px i pomiaru sześciu siatek. Zmiana treści FAQ lub stanu formularza komplikuje tę choreografię.

**Czytelność i prawda danych.** Przy boisku szerokim na 300 px koszulka o szerokości 8,2% ma ok. 25 px, a numer 2,3 cqw ok. 7 px. Skalowanie laptopa z 1180 do 320 px daje ok. 4,3 px z tekstu 16 px. Nieaktywne opisy kroków (`.wst`, opacity 0,42) mają obliczeniowo ok. 2,13:1 na tle strony. Pozostają ważną treścią. Oba szablony nie deklarują własnego meta viewport, więc zachowanie samych eksportów trzeba odróżnić od projektu mobilnego. W B napis „Dane z aplikacji, odświeżane co minutę” przeczy `ticketVals()` — sześć scenariuszy, z góry przypisane liczby i wyliczony termin. Odliczanie aktualizuje stan głównego komponentu co sekundę. Zlikwidować pozór transmisji, eksport fikcyjnej daty do kalendarza i ciągłe aktualizacje.

### Co rozstrzyga kod aplikacji

| Obietnica makiety | Stan w lokalnym kodzie i właściwy przekaz |
|---|---|
| „6 kroków” w obu pokazach | `app/admin/mecze/kreator-meczu.tsx` ma pięć kroków. Powtarzanie jest w „Terminie”. A liczy także kliknięcie „Nowy mecz”, B rozdziela termin i powtarzanie. Szablony pochodzą z wcześniejszych spotkań. Mówić „Dodaj kilka piątków naraz”. |
| Swobodny wypis do startu w B | `lib/wypisy.ts` i `wypiszWTransakcji` w `lib/mecze.ts` zamykają wypis ze składu 3 godziny przed grą. Z rezerwy można zejść do startu. Pozycję ustala kolejność zapisów względem limitu. |
| W telefonie B po zapisie natychmiast pojawia się 25 zł do zapłaty | `lib/finanse.ts` uwzględnia rozpoczęte, nieodwołane mecze i główny skład. Z kolei `lib/mecze.ts` może pokryć składkę z wystarczającego depozytu przy wejściu do składu, także z rezerwy. Samo czekanie go nie zużywa. Oddzielić przykład przyszłego meczu od zaległości za poprzedni. |
| Każdy dostaje push i ma tę samą aplikację | Pokazać powiadomienie warunkowo, po włączeniu na urządzeniu. `components/vm/instalacja-appki.tsx` podaje APK na Androida i instrukcję dodania strony do ekranu głównego przez Safari na iPhonie. Bez odznak sklepów. |
| Dowód popularności | Brak potwierdzonych opinii, liczb klientów i referencji. Zamiast paska logotypów pokazać działanie funkcji. Liczby zawodników, terminy i kwoty tylko lokalnie oznaczone jako przykład. |

## 2. Co przejąć z każdej wersji

| Element | Wybór | Dlaczego i w jakiej postaci |
|---|---|---|
| Odbiorca, piątek, język rozmowy | B | Osoba organizująca grę rozpoznaje swój tydzień. Zmienić gwarancję pełnego składu w pytanie. |
| Nazwa, fonty, kolory, wygląd interfejsu | A | Ciągłość z aplikacją i brak dodatkowej rodziny fontów. Zachować skalę tytułów B. |
| Stałe CTA i drugorzędny pokaz | B | „Zapytaj o cenę” prowadzi zawsze do tego samego formularza. |
| Przejście do logowania na małym ekranie | A | Stały link dla graczy. Docelowy adres to `/logowanie`. |
| Bilet | B | Charakterystyczne wycięcia i perforacja. Usunąć odrywanie, logowanie i licznik, pozostawić przykład. |
| Boisko i awans R1 | B | Jedno zdarzenie wyjaśnia regułę. Steruje nim czytelny przycisk. |
| Panel organizatora obok perspektywy gracza | A | Związek przyczyny ze skutkiem. Zrzuty z testów, krótkie podpisy i powiększenie. |
| Tworzenie serii | B | Sprzedaje wynik w postaci kilku terminów. Wystarczą podsumowanie i terminarz. |
| Finanse jako główny argument | Żaden | A chowa finanse w galerii, B eksponuje kwotę gracza. Pokazać pracę osoby zbierającej gotówkę. |
| Kwalifikacja i FAQ | B | Pytania o realne ograniczenia zamiast katalogu branż. Od A dodać sekcje szkolne i uczelniane. |
| Partnerzy, pakiety, usługi na zamówienie | Żaden | Bez potwierdzenia nie stanowią wiarygodnej oferty. |
| Formularz | B | Dobry punkt wyjścia dla etykiet, potwierdzenia i kolejnego zapytania. Skrócić i połączyć z serwerem. |
| Pełnoekranowe przewijanie, globalny lot piłki | Żaden | Zachować zwykłe przewijanie i jeden lokalny ruch w miejscu, w którym zmieniają się dane. |

## 3. Proponowana strona, od góry do dołu

**Zasada kompozycji.** Piątkowy mecz spina całą opowieść. W nagłówku widać pytanie z czatu, na bilecie odpowiedź, obok boiska zmianę składu, a dalej rozliczenie poprzedniego piątku. Na stronie wystarczy jeden motyw graficzny, czyli perforowana krawędź biletu. Cienkie linie boiska wykorzystać wyłącznie w pokazie. Unikać jednakowych siatek kart z ikoną, tytułem i ogólnikiem oraz dekoracyjnych etykiet nad każdym H2.

**Siatka i hierarchia.** Maks. 1200 px treści, 12 kolumn, odstępy 24 px, margines co najmniej 32 px na komputerze. Poniżej 960 px jedna kolumna z miejscem na naturalne zawijanie. Na telefonie margines 20 px, przy 320 px szerokości 16 px. Odstępy pionowe między blokami 88–104 px na komputerze i 48–64 px na telefonie. Bez wymuszania pełnego ekranu.

- Instrument Sans 700 w H1, 68/71 px na szerokim ekranie, 40/43 px na telefonie, od 34 px przy 320 px. H2 46/50 i 30/34 px. Inter 400–500, wstęp 19/29, treść 17/26, na telefonie min. 16/24, podpisy 14/20 px. Wielkości wdrożyć w rem i `clamp()`. Tekst do 60–65 znaków w wierszu.
- Jasne tło `#F2F4FB`, zwykły tekst `#0E1433`, opisy `#4A5276`. Biały napis na kobaltowym przycisku `#2442D6` ma ok. 7,43:1 kontrastu. Na granatowym tle formularza odwrócić akcent — przycisk `#FFD12A` z napisem `#0E1433` ma ok. 12,35:1. Biel na tej żółci osiąga zaledwie 1,46:1. Wartości obliczone dla pełnych kolorów.
- Przyciski wysokości 48–52 px, promień 12 px. Karta produktu 20 px. Wystarczy jeden miękki cień pod biletem. Ruch interfejsu 160–240 ms, `cubic-bezier(.2,.8,.2,1)`. Tekst i CTA od pierwszego malowania widoczne w całości.

| Kolejność i cel | Treść do pokazania | Komputer | Telefon | Ruch i działanie |
|---|---|---|---|---|
| 1. Pasek — rozdzielić gości i graczy | ESCO VolleyManager, „Jak to działa”, „Składki”, „Pytania”, „Zaloguj się”, „Zapytaj o cenę”. | Przyklejony biały pasek 72 px, logo po lewej, odsyłacze po prawej. | 60 px, kompaktowy znak z dostępną nazwą, logowanie i cena. Przy powiększeniu dopuścić drugi wiersz lub przenieść CTA pod pasek. | Bez chowania podczas przewijania. Kotwice do treści, `/logowanie` i `#kontakt`. |
| 2. Otwarcie — nazwać dwa kłopoty | Nadtytuł „Aplikacja dla organizatorów amatorskiej siatkówki”. H1 i tekst poniżej tabeli. Bilet „Przykładowy mecz · Piątek 19:00 · Skład 12/12 · Rezerwa 2 · Składka 25 zł”. | Kolumny 6+6. Tekst do 555 px. Bilet ok. 510 × 300 px, perforacja i żółty fragment z liczbą rezerwowych. Piłka nad zewnętrznym rogiem. | Najpierw tekst, pełnej szerokości CTA, potem link i kompaktowy bilet. Brak stopki kuponu udającej przycisk. | „Zapytaj o cenę” → `#kontakt`. Link „Zobacz, jak działa rezerwa” → `#rezerwa`. Tylko opcjonalny obrót piłki. |
| 3. Rezerwa — pokazać jedną zmianę | „Ktoś się wypisuje. Kto wchodzi do gry?” Boisko, kolejka i dwie linie wyjaśnienia. Scenariusz poniżej. | Jeden ciemny pas `#0A0F24`, 5 kolumn opisu, 7 ilustracji SVG. | Stan liczbowy i przycisk nad boiskiem. Koszulki są ilustracją. Tekst o kolejce czytelny niezależnie od obrazu. | „Pokaż wypis ze składu” i „Powtórz przykład”. Lokalny pokaz 520 ms, bez przechwytywania przewijania. |
| 4. Rozliczenia — pokazać, po co zrezygnować z notatnika | H2 „Kto już zapłacił za halę?” Wpłata w gotówce, zaległość, depozyt. Przykład z poprzedniego meczu. | Na bieli duży wycinek „Do załatwienia” z panelu finansów, obok tekst i węższy wycinek „Mój depozyt” gracza. | Najpierw zdanie o potwierdzaniu gotówki i jeden czytelny wiersz. Dalej zrzut gracza z podpisem. | Powiększenie na żądanie, 160 ms. Pierwsze powtórzenie CTA w treści „Zapytaj o cenę”. |
| 5. Organizacja — udowodnić, że warto wrócić za tydzień | „Dodaj kilka piątków naraz”. Ustaw powtarzanie, sprawdź terminy, opublikuj ogłoszenie. Oddzielny podpis o powiadomieniach po ich włączeniu. | Szeroki kadr podsumowania serii i wąski kadr terminarza gracza. Pod nimi jeden wiersz o ogłoszeniach, frekwencji w sezonie i głosowaniu na MVP. | Kadr z listą dat, pod nim fragment terminarza w tej samej kolejności. Bez ramki laptopa. | „Powiększ podsumowanie” otwiera pełny zrzut. Bez automatycznego odtwarzania i bez dodatkowego CTA sprzedażowego. |
| 6. Dopasowanie — odpowiedzieć także szkołom i drużynom | „Gracie regularnie i ktoś prowadzi listę?” Jedno zdanie o znajomych, drużynie amatorskiej, szkolnej lub uczelnianej sekcji. Opisać terminarz, miejsca i wspólne rozliczenia. | Dwie kolumny tekstu z cienką linią u góry. Przykład cotygodniowej hali po lewej, zastosowanie w sekcji po prawej. | Dwa krótkie akapity. Bez zestawu identycznych kart. | Bez animacji. Link „Zapytaj o cenę dla swojej grupy” → `#kontakt`. |
| 7. FAQ — usunąć ostatnie wątpliwości | „Co warto wiedzieć przed pierwszym meczem?” Pięć odpowiedzi poniżej. | Tytuł 4 kolumny, lista 8. | Natywne `details/summary`, całe wiersze min. 52 px, wielowierszowe etykiety. | Bez wyszukiwarki i automatycznego zamykania. Pod listą „Masz inne pytanie? Napisz do nas” → `#kontakt`. |
| 8. Kontakt — przyjąć zapytanie | „Zapytaj o cenę”. „Podaj e-mail. Jeśli chcesz, napisz, jak często gracie i co dziś zajmuje Ci najwięcej czasu. Odpowiemy na podany adres.” | Granatowy pas, opis 5 kolumn, formularz 7, szerokość pól do 560 px. | Nagłówek, krótki opis, pola w jednej kolumnie, pełna szerokość przycisku. | „Wyślij zapytanie”. Wyłącznie zmiany stanu wysyłki. Nic nie przelatuje nad polami ani przyciskiem. |
| 9. Stopka — umożliwić powrót i weryfikację | Nazwa podmiotu po ustaleniu, „Zaloguj się”, uzupełnione dokumenty prawne, potwierdzony kanał kontaktowy. | Jedna spokojna linia lub dwa wiersze. | Pionowe odsyłacze z wygodnym odstępem. | Zwykłe linki. Bez zastępczych adresów i sponsorów. |

### Gotowy tekst pierwszego ekranu

> **Kto gra w piątek?**  
> **Kto już zapłacił?**
>
> Zawodnicy sami zapisują się na siatkówkę. Gdy ktoś się wypisze, jego miejsce zajmuje pierwsza osoba z rezerwy. Ty widzisz skład i wpłaty bez przekopywania Messengera i notatek.
>
> **Zapytaj o cenę**　 Zobacz, jak działa rezerwa

**Hipoteza do sprawdzenia.** Dwa pytania lepiej niż zapewnienie o pełnym składzie pozwolą organizatorowi rozpoznać własną pracę. W krótkim teście pokazać samo otwarcie przez pięć sekund, potem zapytać, dla kogo jest strona i co zrobi główny przycisk. Odpowiedź „zapisałbym się na trening ESCO” oznacza, że bilet nadal dominuje nad ofertą.

### Jeden pokaz i dwa dowody z aplikacji

1. **Rezerwa.** Oznaczenie „Symulacja · dane przykładowe” stale widoczne. Przed wypisem w składzie jest 12/12 graczy, w kolejce Ola (R1) i Kuba (R2). Po kliknięciu jedna koszulka znika w 120 ms, Ola przechodzi z ławki do składu przez 300 ms, Kuba przesuwa się na początek kolejki. Po 520 ms podpis „Ola wchodzi do składu. Kuba jest pierwszy na rezerwie. Skład 12/12, rezerwa 1”. Pokazać zmianę imienia, bo 12/12 samo w sobie wygląda jak brak reakcji. Jeden komunikat `aria-live="polite"`. Bez JS czytelne zdanie o stanie przed i po. Żadnego zapisu na serwerze.
2. **Pieniądze.** Tekst „Kiedy ktoś oddaje Ci gotówkę za halę, oznaczasz składkę jako zapłaconą. Pozostałe zaległości widzisz w panelu. Każdy zawodnik może sprawdzić swoje wpłaty i depozyt.” Na danych testowych przygotować zaległość za poprzedni mecz oraz drugą osobę z saldem 50 zł. Przy składce 25 zł jej wejście z rezerwy może obniżyć depozyt do 25 zł. Podpisać osobno oba przypadki, żeby wpłata gotówkowa nie wyglądała na drugie pobranie.
3. **Seria.** Na danych testowych utworzyć cztery kolejne piątki o 19:00. Uchwycić rzeczywiste podsumowanie przed dodaniem oraz te same daty po zapisie w terminarzu. Ogłoszenie pokazać jako osobną czynność organizatora. We wszystkich kadrach użyć spójnych godzin, kwot i nazw testowych. Bez rzeczywistych adresów, nazwisk, danych rachunku i powiadomień prywatnych. Oznaczenie „Widok aplikacji · dane testowe” umieścić przy każdym zestawie.

### Proponowane FAQ

- **Czy wszyscy muszą instalować aplikację?** Wystarczy przeglądarka. Na stronie logowania znajdziesz też wersję na Androida i instrukcję dla iPhone’a.
- **Kto decyduje, kto dołączy do grupy?** Organizator zatwierdza nowe konta.
- **Do kiedy można się wypisać?** Ze składu do 3 godzin przed meczem, z rezerwy do rozpoczęcia. Przy meczu o 19:00 termin dla składu to 16:00.
- **Czy aplikacja pobiera pieniądze z karty?** Wpłatę przekazujesz poza aplikacją. Organizator potwierdza ją w panelu. Jeżeli depozyt wystarcza na całą składkę, może ją pokryć przy wejściu do składu.
- **Ile kosztuje VolleyManager dla naszej grupy?** Wyślij zapytanie przez formularz. Odpowiedź dostaniesz e-mailem.

*Uwaga redakcyjna.* Jeśli właściciel potwierdzi publiczną stawkę i zakres, zastąpić ostatnią odpowiedź konkretną kwotą i jednostką rozliczenia.

## 4. Piłka 3D — jedno zastosowanie i budżet

**Rekomendacja.** Z modelu przygotować statyczny render do pierwszego ekranu. Wersję WebGL traktować jako opcjonalne ulepszenie na większych ekranach. Przy rozmiarze 36 px z B nie da się uzasadnić kosztu siatki, dekodera i faktury. W otwarciu przy średnicy 180–220 px można już zobaczyć panele i tłoczenie. Na telefonie wystarczy obraz 88–112 px. Przy 320 px można go pominąć, jeśli zabiera miejsce dacie i kwocie składki.

### Co rzeczywiście zawiera `esco-ball.glb`

Odczyt nagłówka GLB, JSON, buforów i nagłówków JPEG. Wymiary podaję w kolejności szerokość × wysokość.

| Parametr | Wynik inspekcji |
|---|---|
| Plik | glTF 2.0, **1 872 340 B** (1,87 MB, ok. 1,79 MiB). JSON 25 932 B, BIN 1 846 380 B, reszta to nagłówki. |
| Scena | Jeden korzeń „ESCO Ball”, 18 węzłów paneli, 18 siatek, 18 indeksowanych prymitywów typu TRIANGLES. 6 Blue, 11 Yellow, 1 Valve. Brak wbudowanych animacji. |
| Geometria | 13 242 wpisy POSITION, 74 592 indeksy, **24 864 trójkąty**. Niebieski panel ma 1584 trójkąty, pozostałe po 1280. Pozycje, normalne, styczne i UV, indeksy 16-bitowe. Rozpiętość ok. 0,210 jednostki w każdej osi. Dane geometrii 784 800 B, bez Draco i meshopt. |
| Materiały | Trzy PBR o metaliczności 0. Chropowatość Blue 0,45, Yellow i Valve 0,49. Każdy ma kolor bazowy i mapę normalnych. |
| Blue | 1536 × 640 px, kolor 26 419 B, normalne 384 383 B. |
| Yellow | 832 × 832 px, kolor 51 012 B, normalne 273 005 B. |
| Valve | 832 × 832 px, kolor 53 031 B, normalne 273 722 B. |
| Tekstury razem | 6 osadzonych JPEG, 1 061 572 B, czyli 56,7% pliku. Z tego mapy normalnych 931 110 B, czyli 49,7% całego GLB. Szacunek dla sześciu tekstur RGBA8 z pełnymi mipmapami to ok. 24,1 MiB (liczba pikseli × 4 B × ok. 4/3), bez buforów renderera. To nie jest pomiar pamięci urządzenia. |

**Co warto poprawić.** Model ma wystarczająco szczegółową sylwetkę do tego zastosowania. Największa rezerwa tkwi w teksturach. Po zdekodowaniu do RGB mapy Yellow i Valve różnią się tylko w obrębie 88 × 88 px. Identycznych jest 99,26% pikseli koloru i 99,15% pikseli map normalnych. Wentyl jest widoczny na teksturach, więc przy stałym ujęciu można obrócić go do tyłu i w wariancie internetowym współdzielić materiał Yellow. Jeśli będzie widoczny, zachować jego detal w niewielkim fragmencie atlasu. Na obejrzanych mapach koloru nie ma napisu ESCO. Nazwę marki musi nieść nagłówek strony.

**Próba w pamięci.** Przeskalowanie sześciu JPEG z zachowaniem proporcji do szerokości 512 px i ponowny zapis JPEG 4:4:4 przy jakości 82 dla koloru i 87 dla normalnych dały łącznie **220 751 B**. Przy 384 px wyszło **123 295 B**. To wyniki dla samych obrazów, bez geometrii. Nie oceniałem gotowej sceny WebGL. Przed wyborem sprawdzić, czy tłoczenie nie migocze podczas obrotu i czy na szwach nie pojawiają się artefakty JPEG. Przy zmianie rozdzielczości map normalnych zadbać o normalizację wektorów.

### Kadr i choreografia

- Piłka wychodzi ok. 24 px poza prawy górny narożnik biletu. Zachować wolną strefę nad danymi. Trzy czwarte powierzchni oświetlone od lewej z góry, miękkie wypełnienie od strony ciemnego panelu i osobny eliptyczny cień. Unikać odbić jak na lakierowanym plastiku. Najpierw ustawić kadr na żółto-granatowy układ paneli, potem wyrenderować identyczny obraz zastępczy.
- Opcjonalny ruch tylko w obrębie otwarcia. Pierwsze 280 px naturalnego przewinięcia mapować na obrót wokół osi Y o 32°, osi X o −8° i przesunięcie w dół o 12 px. Postęp ograniczony do 0–1, powrót zgodny z przewijaniem. Brak stałej pętli, łapania kursora, przypinania strony i lotu w stronę formularza. Piłka jest dekoracyjna, `alt=""`, płótno `aria-hidden="true"`, `pointer-events:none`.
- Podmiana dopiero po narysowaniu pierwszej zgodnej klatki, przenikanie 160 ms. Jeśli użytkownik opuścił otwarcie podczas ładowania, zrezygnować z uruchamiania sceny. Nie zmieniać wysokości kontenera.

### Progi do wdrożenia

| Zasób lub praca | Cel i sposób kontroli |
|---|---|
| Obraz startowy | AVIF lub WebP z przezroczystością, 2 rozmiary do ok. 240/480 px, maks. 25/55 kB. W HTML od razu z wymiarami. Pierwszy widok bez zależności od JS i GLB. |
| Model po optymalizacji | Cel **≤400 kB**, górna granica **550 kB**. Najpierw mniejsze mapy i współdzielenie materiałów, następnie łączenie geometrii według materiału do ok. 2–3 wywołań rysowania w przebiegu głównym zamiast potencjalnych 18. Zachować szwy UV. Samo zgrupowanie węzłów nie wystarczy. |
| Geometria i dekoder | Zmierzyć wariant z kwantyzacją i meshopt, porównać z Draco oraz wersją bez dekodera. Wybierać po sumie transferu i czasu do pierwszej klatki. Kompresja siatki nie zmniejszy JPEG. Uprościć do 12–16 tys. trójkątów tylko po porównaniu konturu. KTX2 rozważyć, gdy oszczędność pamięci przekroczy koszt transkodera. |
| JS i czas | Początkowo **0 B** silnika, dekodera i GLB. Dodatkowy JS + WASM po kompresji docelowo ≤250 kB. Całość opcjonalnego 3D do 800 kB transferu. Płótno do 360 × 360 pikseli fizycznych, DPR maks. 1,5, bez HDRI, cieni w czasie rzeczywistym i postprocessingu. Cel 60 kl./s podczas przewijania i 0 kl./s w bezruchu. |
| Uruchomienie i rezygnacja | Dopiero po załadowaniu głównej treści, przy widocznym otwarciu, wolnym czasie głównego wątku i szerokości ≥960 px. Przy `prefers-reduced-motion: reduce`, oszczędzaniu danych, braku WebGL2, ≤2 rdzeniach lub ≤2 GB RAM, jeśli te wskazówki są dostępne, pozostawić obraz bez pobierania GLB. Podobnie przy błędzie ładowania i utracie kontekstu. |

Poza ekranem lub w ukrytej karcie zatrzymać pracę. Przy opuszczaniu strony zwolnić geometrię, tekstury, materiały i renderer. Jeśli testy wykażą zauważalny spadek płynności albo problem z kliknięciem CTA, opublikować wersję statyczną. Oryginał zachować jako źródło wysokiej jakości.

## 5. Formularz kontaktowy

**Jedno zadanie formularza.** Dostarczyć zapytanie do osoby, która może odpowiedzieć. Do samego pytania o cenę wystarczy adres zwrotny. Reszta danych pomaga dopasować odpowiedź. To proponowane minimum do potwierdzenia z osobą wyceniającą usługę.

| Pole | Obowiązek i walidacja | Tekst i zachowanie |
|---|---|---|
| Adres e-mail | Wymagany. `type="email"`, `autocomplete="email"`, obcięcie spacji na końcach, pojedynczy adres do 254 znaków. | „Na ten adres wyślemy odpowiedź.” Błąd „Wpisz poprawny adres e-mail, np. ola@example.com.” |
| Ile osób zwykle gra w Waszej grupie? | Opcjonalne. Jedna wartość z listy albo brak. | Natywny `fieldset` z `legend` i radiami „Do 15”, „16–30”, „Powyżej 30”, „Trudno powiedzieć”. Progi z B służą orientacji, bez przypisywania pakietu. |
| Wiadomość | Opcjonalna, maks. 1000 znaków po usunięciu skrajnych spacji. Tekst bez HTML i załączników. | „Np. gramy w piątki, a składki zbieram gotówką. Czy mogę prowadzić depozyty?” Pod polem „Nie podawaj danych zawodników ani uczniów.” |

**Pominąć** nazwisko, obowiązkową nazwę organizacji, telefon i pakiet. Jeżeli imię jest potrzebne obsłudze, można je dodać jako opcjonalne, bez reguły minimum trzech znaków z B. Etykiety stale widoczne. Pola co najmniej 48 px, tekst 16 px, pole wiadomości ok. 120 px. Nie czyścić danych po błędzie.

**Obsługa wyniku.** Sprawdzać w przeglądarce przy opuszczeniu pola i po wysłaniu, zawsze powtórzyć walidację na serwerze. Błąd przypisać do pola przez `aria-describedby` i `aria-invalid`, fokus na pierwszym błędzie. Po kliknięciu „Wysyłamy…” z blokadą kolejnej wysyłki. Sukces dopiero po potwierdzonym przyjęciu przez dostawcę lub trwałym zapisie w kolejce. Komunikat `role="status"` „Dziękujemy. Przyjęliśmy zapytanie. Odpowiemy e-mailem.” Bez obietnicy odpowiedzi w 24 godziny. Przy przerwie w sieci „Nie udało się potwierdzić wysyłki. Twoja wiadomość jest nadal w formularzu.” Przycisk „Spróbuj ponownie”. Ponowienia tej samej próby z tym samym identyfikatorem, aby uniknąć duplikatów.

**Ochrona przed spamem.** Ukryte pole-pułapka (honeypot) poza kolejnością Tab i drzewem dostępności, bez autouzupełniania. Wypełnione zgłoszenie odrzucić na serwerze bez przekazania wiadomości. Wzorzec istnieje w `app/api/auth/rejestracja/route.ts`. Wspólny limit między instancjami, początkowo 5 prób z IP na 15 minut oraz 3 na adres e-mail na godzinę. Oddzielne klucze kontaktu, serwerowy licznik z `lib/limit-prob.ts` i ustalanie IP w `lib/ip-klienta.ts`. Sprawdzić działanie licznika w bazie, awaryjna pamięć procesu nie zapewnia globalnego limitu. Dostosować próg po obserwacji wspólnych sieci szkół. Odpowiedź 429 z `Retry-After` i czytelnym czasem oczekiwania. Ograniczyć całe żądanie np. do 16 KiB, nie logować treści pól, nie wstawiać surowego wejścia do nagłówków poczty.

**Decyzja o zapleczu przed publikacją.** Proponuję publiczny `POST /api/kontakt` i wiadomość do jednej potwierdzonej skrzynki przez wybranego dostawcę poczty transakcyjnej. Stały nadawca z własnej domeny, zweryfikowany składniowo adres użytkownika tylko w `Reply-To`. Bez dodatkowej kopii treści w bazie na start. Alternatywą jest trwała kolejka lub CRM, jeśli zapytania obsługuje kilka osób. Trzeba wybrać odbiorcę, zasady ponowień, retencję i sposób wykrywania niedoręczeń. Sam zwrot 200 z makiety nie potwierdza dostarczenia. Test odbioru musi obejmować rzeczywistą skrzynkę testową.

**RODO i zgoda.** Przy przycisku zwięzła informacja o tym, kto odpowiada i w jakim celu użyje danych, oraz link do pełnej klauzuli. Wzór do uzupełnienia przed publikacją „Administratorem danych jest [pełna nazwa]. Użyjemy podanych informacji, żeby odpowiedzieć na zapytanie. Jak przetwarzamy dane?” Ostatnie zdanie powinno otwierać dokument obejmujący również ochronę przed nadużyciami.

- Nie dodawać automatycznie wymaganego „Wyrażam zgodę na RODO”. Administrator powinien dobrać i udokumentować podstawę. Dla niezbędnych działań przed umową na żądanie przyszłej strony umowy rozważyć art. 6 ust. 1 lit. b. Przy kontakcie przedstawiciela klubu lub szkoły osobno ocenić podstawę, np. lit. f po analizie interesów, jeśli ma zastosowanie. Oddzielna, dobrowolna i domyślnie odznaczona zgoda na marketing dopiero wtedy, gdy taki cel zostanie wprowadzony i oceniony. W proponowanym formularzu nie ma marketingu. [RODO w EUR-Lex, art. 5–7](https://eur-lex.europa.eu/eli/reg/2016/679/oj/pol).
- Klauzula dostępna przy zbieraniu danych powinna podawać administratora i kontakt, cele, podstawy, odbiorców, okres lub kryteria retencji, prawa i możliwość skargi do UODO, dobrowolność danych i skutki ich niepodania. Uwzględnić właściwe informacje o IOD, transferach poza EOG i innych okolicznościach, jeżeli dotyczą usługi. [RODO, art. 13](https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX%3A02016R0679-20160504).
- **Blokada publikacji formularza w obecnym stanie.** Trasy `/polityka-prywatnosci`, `/rodo` i `/regulamin` istnieją, ale używają `components/vm/strona-dokumentu.tsx` bez treści. Użytkownik dostaje „Dokument jest w przygotowaniu”. Przed zbieraniem zgłoszeń zapewnić pełną informację dla formularza. Linkować tylko gotowe dokumenty.

## 6. Wdrożenie w istniejącej aplikacji Next.js

### Trasa i renderowanie

1. **Pierwszy wybór to `/o-aplikacji`.** Osobna publiczna strona `app/o-aplikacji/page.tsx` i widoczny odsyłacz „Prowadzisz grupę? Poznaj VolleyManager” na logowaniu. Do tej trasy kierować materiały promocyjne. `app/page.tsx` dziś przekierowuje do `/pulpit` i tłumaczy stare `/?match=<id>` na `/pulpit?mecz=<id>`. Manifest w `app/manifest.ts` startuje z `/`. Zmiana korzenia na stronę promocyjną może przechwycić użytkownika wracającego do zainstalowanej aplikacji.
2. **Jeśli właściciel wybierze `/` dla gości**, zachować pierwszeństwo poprawnego linku do meczu i przekierowanie zalogowanych do pulpitu. Oddzielić rozpoznanie sesji od statycznej treści promocyjnej, sprawdzić start PWA po wygaśnięciu sesji oraz powrót po logowaniu. Wybrać jeden adres kanoniczny dla wyszukiwarek.
3. **Generowanie statyczne.** W wariancie `/o-aplikacji` treść, FAQ, opisy i zrzuty powinien zwracać Server Component bez odczytu sesji, cookies, bieżącej daty, zapytań do bazy ani `force-dynamic`. Sprawdzić wynik prerenderowania w raporcie kompilacji. Nie ustawiać globalnego eksportu statycznego, aplikacja potrzebuje tras serwerowych. Interaktywne komponenty klienckie ograniczyć do przykładu rezerwy, powiększenia, formularza i ewentualnego 3D. Żadnego publicznego pobierania list graczy, stanu kasy ani terminów grupy ESCO.
4. **Obsługa zapytań.** Oddzielny Route Handler `app/api/kontakt/route.ts`. Dane dostawcy i logika wysyłki tylko po stronie serwera. Zapytania do Postgresa wykonywać kolejno przez istniejące narzędzia. Nie łączyć kontaktu z rejestracją konta. Zachować brak buforowania API przez service workera.
5. **Metadane.** Tytuł „Zapisy i składki na siatkówkę | ESCO VolleyManager”. Opis „Ustal terminy, prowadź listę graczy z rezerwą i sprawdzaj wpłaty za halę. Zobacz, jak działa VolleyManager dla grup amatorskich.” Jedno widoczne H1, opisowy obraz udostępniania 1200 × 630 px z biletem na danych testowych. Zachować ustawienia iOS, manifest i `viewportFit` z głównego layoutu.

### Warstwa wizualna i zasoby

- `app/layout.tsx` ładuje już Inter i Instrument Sans przez `next/font`, z `latin-ext` i `display: swap`. Użyć `--font-vm-sans` i `--font-vm-display`. Nowe reguły zawęzić do strony, np. `.vm.vm-oferta`, w `app/nowy-wyglad.css` przed obsługą ograniczenia ruchu. Sprawdzić też `[data-motyw="dark"]`, ponieważ aplikacja zmienia wtedy m.in. kolor `--ink` na żółty. Osobno zagwarantować kontrast paska, przycisku i fokusu. Nie kopiować globalnych selektorów ani skryptów eksportów.
- **Obrazy.** W `next.config.mjs` ustawiono `images.unoptimized: true`. Przygotować gotowe pliki i warianty szerokości ręcznie, np. `picture` z `srcset` 480/800/1280 px i osobnym kadrem mobilnym. Dla UI z drobnymi cyframi ocenić bezstratny WebP. Wymiary zarezerwować w HTML. Obrazy poniżej pierwszego ekranu ładować leniwie, pełne dopiero na żądanie. Powiększenie zamyka Esc, fokus wraca do przycisku. Ukryte szczegóły w grafice powtórzyć w podpisie lub tekście alternatywnym.
- **Silnik.** `package.json` zawiera `three` w zakresie `^0.187.0`. Najprostszy start to obraz i SVG boiska. Jeśli pomiary uzasadnią 3D, użyć bezpośrednio Three.js i [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html) ze stosownym dekoderem. Dynamiczny `import()` w małym komponencie klienckim po spełnieniu warunków z §4. `components/vm/tlo-logowania.tsx` i `scena-logowania-3d.ts` pokazują już kwalifikację urządzenia i sprzątanie zasobów. Nie uruchamiać całej sceny logowania. React Three Fiber lub `<model-viewer>` wniosłyby nową zależność do wyświetlenia pojedynczego obiektu bez potrzeby sterowania kamerą.
- **Dostępność.** Link „Przejdź do treści”, regiony `header/main/footer`, kolejność Tab zgodna z czytaniem. Kotwice z zapasem wysokości paska np. `scroll-margin-top: 88px`. Fokus o obrysie 3 px i odsunięciu 3 px. Cele dotykowe projektować na co najmniej 44 × 44 px. Zwykły tekst ≥4,5:1, duży ≥3:1 według [WCAG 2.2, kryterium kontrastu](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Przy ograniczeniu ruchu pokazać wynik natychmiast, bez płynnego przewijania i automatycznych wejść. Stan kolejki oraz błędy przekazywać też słowami.

Podstawą techniczną są lokalne przewodniki Next.js z `node_modules/next/dist/docs/01-app/`, zwłaszcza `05-server-and-client-components`, `13-fonts`, `15-route-handlers`, `keeping-pages-static` i `lazy-loading`. Wnioski dotyczą planowanego wdrożenia. Nie uruchamiałem kompilacji w ramach tego przeglądu.

### Warunki odbioru i pomiar sprzedaży

| Obszar | Kryterium proponowane dla pierwszej wersji |
|---|---|
| Lighthouse | Mediana z 3 zimnych uruchomień na mobilnym profilu produkcyjnej strony. Wydajność ≥90, dostępność 100, SEO i dobre praktyki ≥95. Powtórzyć z dopuszczonym 3D na komputerze. |
| Rzeczywiste wizyty | Cele dla 75. percentyla osobno na telefonach i komputerach według [Core Web Vitals](https://web.dev/articles/vitals?hl=pl) to LCP ≤2,5 s, INP ≤200 ms, CLS ≤0,1. Przy niewystarczającym ruchu raportować tylko wyniki laboratoryjne. |
| Transfer | Przed opcjonalnym 3D do 500 kB po kompresji na pierwszy widok łącznie z frameworkiem i fontami. Własny JS strony do 35 kB po kompresji ponad koszt aplikacji. Sprawdzić, czy łącze do logowania nie wywołuje pobrania sceny 3D. |
| Test ręczny | 320, 390, 768, 1024 i 1440 px, powiększenie 200%, Safari i Chrome mobilnie, klawiatura i czytnik ekranu. Sprawdzić start z ikony, link do meczu i logowanie, brak WebGL, wyłączony ruch, powtórzenie przykładu, walidację, 429, błąd dostawcy, podwójne kliknięcie i odbiór jednego e-maila. |
| Konwersja | Główna miara po uruchomieniu to udział wizyt na stronie zakończonych przyjęciem zapytania przez serwer. Dodatkowo rozróżnić kliknięcie ceny według miejsca, rozpoczęcie formularza, błąd i przyjęcie. Odfiltrować testy, spam i ponowienia. Do analityki nie przekazywać pól formularza. Metodę pomiaru uzgodnić z administratorem danych. |

**Kolejność prac.** Najpierw potwierdzić ofertę i obsługę zapytań, przygotować kadry i działającą ścieżkę od H1 do skrzynki. Następnie dopracować pokaz rezerwy i sprawdzić stronę mobilnie. Dopiero na tej podstawie porównać render statyczny z WebGL. Obrót piłki nie powinien warunkować startu sprzedaży.

## 7. Pięć pytań do właściciela produktu

1. **Co dziś otrzyma druga, niezależna grupa po kontakcie?** Jak uruchamiacie dla niej dostęp, oddzielacie zawodników i rozliczenia od ESCO oraz kto wdraża pierwszego organizatora? Od tego zależy, co dokładnie można zaoferować także szkołom.
2. **Jak ustalacie cenę i co obejmuje oferta?** Czy można podać konkretną stawkę, a jeżeli nie, czy do wyceny naprawdę potrzebna jest liczba osób lub częstotliwość gry? To rozstrzyga treść CTA i obowiązkowe pola.
3. **Kto obsługuje zapytania i gdzie mają trafiać?** Potrzebne są skrzynka lub CRM, osoba odpowiedzialna, sposób dostarczania i ewentualny realny termin odpowiedzi.
4. **Kto formalnie administruje danymi kontaktowymi?** Kto zatwierdzi podstawy, dostawców, okres przechowywania i gotową klauzulę przed przyjęciem pierwszego zgłoszenia?
5. **Który adres promujemy i co ma zobaczyć wracający gracz?** Czy kierujemy ruch na `/o-aplikacji`, zachowując start PWA, czy strona ma otwierać się wszystkim gościom pod `/`? Przy drugim wariancie potrzebna jest decyzja o starcie z ikony po wygaśnięciu sesji.
