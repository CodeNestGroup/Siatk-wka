/**
 * Co to jest: dane strony /o-aplikacji.
 * Eksportuje: NAW_PANEL, PANEL, APLIKACJA, CENA_OD, CZAS_ODPOWIEDZI i PYTANIA.
 * Robi: przypisuje strefom kliknięcia nazwę ekranu lub odnośnik do kreatora.
 * Używany przez: app/o-aplikacji/page.tsx i pokaz-przewijany.tsx.
 * Uwagi: strefy to procenty zrzutu (public/img/oferta/*.webp) — po nowych zrzutach sprawdzić je od nowa.
 */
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
  ["Ile kosztuje dostęp dla grupy?", `Każdą grupę wyceniamy indywidualnie. Napisz, ile osób gra i jak często się spotykacie. ${CZAS_ODPOWIEDZI}.`],
  ["Czy każdy musi instalować aplikację?", "Nie. Wystarczy przeglądarka. Na Androidzie można zainstalować aplikację, a na iPhonie dodać ją do ekranu początkowego. Powiadomienia działają po włączeniu ich na telefonie."],
  ["Jak zapewnić miejsce stałym graczom?", "Dodaj ich do stałego składu. Przy tworzeniu kolejnych meczów wstawisz całą listę jednym kliknięciem. O pozostałych miejscach decyduje kolejność zapisów."],
  ["Co jeśli ktoś zrezygnuje?", "Ze składu można się wypisać do 3 godzin przed meczem. Miejsce zajmuje wtedy pierwsza osoba z rezerwy i dostaje powiadomienie."],
  ["Czy aplikacja pobiera pieniądze z karty?", "Nie. Sposób płatności ustalacie w grupie, a organizator odnotowuje wpłaty w panelu. Można też korzystać z depozytu, czyli pieniędzy wpłaconych z góry na kolejne mecze."],
]
