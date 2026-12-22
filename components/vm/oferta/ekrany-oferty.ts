/**
 * Co to jest: dane strony /o-aplikacji.
 * Eksportuje: NAW_PANEL, PANEL, APLIKACJA, CENA_OD, CZAS_ODPOWIEDZI i PYTANIA.
 * Robi: przypisuje strefom kliknięcia nazwę ekranu lub odnośnik do kreatora.
 * Używany przez: app/o-aplikacji/page.tsx i pokaz-przewijany.tsx.
 * Uwagi: strefy to procenty zrzutu (public/img/oferta/*.webp) — po nowych zrzutach sprawdzić je od nowa.
 */
import { GODZ_WYPISU } from "@/lib/wypisy"
import type { EkranPokazu, Strefa } from "@/components/vm/oferta/pokaz-ekranow"

// Górny pasek nawigacji panelu.
export const NAW_PANEL: Strefa[] = [
  { do: "panel-pulpit", l: 30.4, t: 1.6, w: 5.4, h: 7.4, etykieta: "Pulpit" },
  { do: "panel-mecze", l: 35.8, t: 1.6, w: 5.6, h: 7.4, etykieta: "Mecze" },
  { do: "panel-zawodnicy", l: 41.4, t: 1.6, w: 8.15, h: 7.4, etykieta: "Zawodnicy" },
  { do: "panel-ogloszenia", l: 49.55, t: 1.6, w: 8.2, h: 7.4, etykieta: "Ogłoszenia" },
  { do: "panel-finanse", l: 57.75, t: 1.6, w: 6, h: 7.4, etykieta: "Finanse" },
  { do: "panel-sezon", l: 63.75, t: 1.6, w: 5.95, h: 7.4, etykieta: "Sezon" },
]

// Tylko ekrany z opisem mają przycisk na liście funkcji.
export const PANEL: EkranPokazu[] = [
  {
    plik: "panel-mecze", tytul: "Skład i rezerwa", opis: "Wiesz, **kto zagra**, zanim zapytasz.",
    strefy: [{ do: "#kreator", l: 84.5, t: 13.3, w: 13, h: 7.1, etykieta: "Nowy mecz" }],
  },
  {
    plik: "panel-zawodnicy", tytul: "Zawodnicy", opis: "Ty decydujesz, **kto dołącza**.",
  },
  {
    plik: "panel-ogloszenia", tytul: "Ogłoszenia", opis: "Jedna wiadomość **do wszystkich**.",
  },
  {
    plik: "panel-finanse", tytul: "Finanse", opis: "Widzisz, **kto już zapłacił**.",
  },
  {
    plik: "panel-pulpit", tytul: "Pulpit", opis: "",
    strefy: [
      { do: "panel-mecze", l: 5.4, t: 65.1, w: 13.3, h: 7, etykieta: "Edytuj mecz" },
      { do: "panel-ogloszenia", l: 3.2, t: 82.5, w: 21.9, h: 17.5, etykieta: "Najnowsze ogłoszenie" },
      { do: "panel-finanse", l: 51, t: 82.5, w: 21.9, h: 17.5, etykieta: "Stan kasy" },
      { do: "panel-sezon", l: 74.9, t: 82.5, w: 21.9, h: 17.5, etykieta: "Karta sezonu" },
    ],
  },
  {
    plik: "panel-sezon", tytul: "Sezon", opis: "",
  },
]

export const APLIKACJA: EkranPokazu[] = [
  { plik: "tel-mecze", tytul: "Mecze", opis: "**Zapis na mecz** jednym kliknięciem." },
  { plik: "tel-zawodnicy", tytul: "Zawodnicy", opis: "Cała grupa i **frekwencja** każdego." },
  { plik: "tel-ogloszenia", tytul: "Ogłoszenia", opis: "Zmiana hali? **Każdy wie od razu.**" },
  { plik: "tel-finanse", tytul: "Finanse", opis: "Każdy widzi, **ile ma zapłacić**." },
  { plik: "tel-statystyki", tytul: "Statystyki", opis: "Ranking i **MVP sezonu**. Jest o co grać." },
]

// Kwota w złotych za grupę miesięcznie. Do ustalenia cennika ukrywamy ten wiersz.
export const CENA_OD: number | null = null
// Mateusz potwierdzi termin przed publikacją.
export const CZAS_ODPOWIEDZI = "Odpowiadamy w ciągu 24 godzin"

export const PYTANIA = [
  ["Ile kosztuje dostęp dla grupy?", "Pierwszy miesiąc jest za darmo. Potem cenę ustalamy indywidualnie dla każdej grupy."],
  ["Czy trzeba instalować aplikację?", "Wystarczy przeglądarka, ale na Androidzie możesz zainstalować aplikację z pliku APK, a na iPhonie dodać ją jako PWA do ekranu początkowego przez Safari."],
  ["Kto widzi dane zawodników?", "Zalogowani widzą nazwiska i statystyki, administratorzy także dane kontaktowe, a publicznie pokazujemy tylko inicjały."],
  ["Czy można płacić kartą?", "Nie. Składki rozliczacie gotówką, a jeśli zawodnik ma wystarczający depozyt, składka schodzi z niego automatycznie."],
  ["Do kiedy mogę zrezygnować z gry?", `Ze składu możesz się wypisać najpóźniej ${GODZ_WYPISU} h przed meczem, a pierwsza osoba z rezerwy zajmie Twoje miejsce i dostanie wiadomość o awansie, jeśli ma włączone powiadomienia.`],
  ["Kiedy możemy zacząć?", "Termin uruchomienia aplikacji ustalimy z Wami indywidualnie."],
  ["Czy grupa może mieć kilku administratorów?", "Tak, kilku administratorów może wspólnie zarządzać meczami, zawodnikami i rozliczeniami."],
  ["Czy przy rezygnacji z aplikacji możemy pobrać dane?", "Przed odejściem administrator może wyeksportować listę zawodników i operacje finansowe do plików CSV."],
]
