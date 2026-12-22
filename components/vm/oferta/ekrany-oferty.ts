/**
 * Co to jest: dane strony /o-aplikacji.
 * Eksportuje: NAW_PANEL, PANEL, APLIKACJA, PYTANIA i WERSJA_ZRZUTOW.
 * Robi: przypisuje strefom kliknięcia nazwę ekranu lub odnośnik do kreatora.
 * Używany przez: app/o-aplikacji/page.tsx, pokaz-przewijany.tsx, kreator-pokaz.tsx i telefon-3d.tsx.
 * Uwagi: strefy to procenty zrzutu (public/img/oferta/*.webp) — po nowych zrzutach sprawdzić je od nowa.
 *   Zrzuty pokazują zmyślone osoby i kwoty, spójne między ekranami (22.12.2026).
 */
import { GODZ_WYPISU } from "@/lib/wypisy"
import type { EkranPokazu, Strefa } from "@/components/vm/oferta/pokaz-ekranow"

// Podbij po każdej podmianie zrzutów: public/sw.js trzyma obrazy w pamięci i pod starym adresem pokazywałby stare.
export const WERSJA_ZRZUTOW = "?v=3"

// Górny pasek nawigacji panelu.
export const NAW_PANEL: Strefa[] = [
  { do: "panel-pulpit", l: 30.65, t: 1.6, w: 4.4, h: 7.4, etykieta: "Pulpit" },
  { do: "panel-mecze", l: 35.05, t: 1.6, w: 7, h: 7.4, etykieta: "Mecze" },
  { do: "panel-zawodnicy", l: 42.05, t: 1.6, w: 9.45, h: 7.4, etykieta: "Zawodnicy" },
  { do: "panel-ogloszenia", l: 51.5, t: 1.6, w: 7.5, h: 7.4, etykieta: "Ogłoszenia" },
  { do: "panel-finanse", l: 59, t: 1.6, w: 5.6, h: 7.4, etykieta: "Finanse" },
  { do: "panel-sezon", l: 64.6, t: 1.6, w: 4.75, h: 7.4, etykieta: "Sezon" },
]

// Tylko ekrany z opisem mają przycisk na liście funkcji.
export const PANEL: EkranPokazu[] = [
  {
    plik: "panel-mecze", tytul: "Skład i rezerwa", opis: "Wiesz, **kto zagra**, zanim zapytasz.",
    strefy: [{ do: "#kreator", l: 84.5, t: 13.4, w: 13, h: 7, etykieta: "Nowy mecz" }],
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
      { do: "panel-finanse", l: 4.4, t: 33.2, w: 46.5, h: 10, etykieta: "Potwierdź zgłoszoną wpłatę" },
      { do: "panel-mecze", l: 56.1, t: 59.2, w: 26.6, h: 7, etykieta: "Zarządzaj składem" },
      { do: "panel-mecze", l: 3.1, t: 72, w: 22.5, h: 22.8, etykieta: "Kolejne mecze" },
      { do: "panel-finanse", l: 26.9, t: 72, w: 22.5, h: 22.8, etykieta: "Stan kasy" },
      { do: "panel-ogloszenia", l: 50.6, t: 72, w: 22.5, h: 22.8, etykieta: "Najnowsze ogłoszenie" },
      { do: "panel-sezon", l: 74.4, t: 72, w: 22.5, h: 22.8, etykieta: "Karta sezonu" },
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
