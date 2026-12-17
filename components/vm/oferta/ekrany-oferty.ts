/**
 * Co to jest: dane strony /o-aplikacji.
 * Eksportuje: NAW_PANEL, PANEL, KROKI_PANEL, APLIKACJA i PYTANIA.
 * Robi: przypisuje strefom kliknięcia numer ekranu lub odnośnik do kreatora.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi: strefy to procenty zrzutu (public/img/oferta/*.webp) — po nowych zrzutach sprawdzić je od nowa.
 */
import type { EkranPokazu, Strefa } from "@/components/vm/oferta/pokaz-ekranow"
import type { Krok } from "@/components/vm/oferta/pokaz-przewijany"

// Górny pasek nawigacji panelu.
export const NAW_PANEL: Strefa[] = [
  { do: "panel-pulpit", l: 31, t: 3, w: 4.6, h: 4.6, etykieta: "Pulpit" },
  { do: "panel-mecze", l: 36, t: 3, w: 5.2, h: 4.6, etykieta: "Mecze" },
  { do: "panel-zawodnicy", l: 41.6, t: 3, w: 7.8, h: 4.6, etykieta: "Zawodnicy" },
  { do: "panel-ogloszenia", l: 49.7, t: 3, w: 7.8, h: 4.6, etykieta: "Ogłoszenia" },
  { do: "panel-finanse", l: 57.8, t: 3, w: 5.8, h: 4.6, etykieta: "Finanse" },
  { do: "panel-sezon", l: 63.9, t: 3, w: 5.2, h: 4.6, etykieta: "Sezon" },
]

export const PANEL: EkranPokazu[] = [
  {
    plik: "panel-pulpit", tytul: "Pulpit", opis: "Najbliższy mecz, skład, kasa i sezon na jednym ekranie.",
    strefy: [
      { do: "panel-mecze", l: 6, t: 65.9, w: 12.1, h: 5.4, etykieta: "Edytuj mecz" },
      { do: "panel-ogloszenia", l: 3.2, t: 82.5, w: 21.9, h: 17.5, etykieta: "Najnowsze ogłoszenie" },
      { do: "panel-finanse", l: 51, t: 82.5, w: 21.9, h: 17.5, etykieta: "Stan kasy" },
      { do: "panel-sezon", l: 74.9, t: 82.5, w: 21.9, h: 17.5, etykieta: "Karta sezonu" },
    ],
  },
  {
    plik: "panel-mecze", tytul: "Mecze, skład i rezerwa", opis: "Kto gra, kto czeka na rezerwie i ile zostało miejsc.",
    strefy: [{ do: "panel-kreator", l: 85.1, t: 14.1, w: 11.8, h: 5.5, etykieta: "Nowy mecz" }],
  },
  {
    plik: "panel-zawodnicy", tytul: "Zawodnicy", opis: "Stały skład, kolejka rezerwy i akceptacja nowych kont.",
  },
  {
    plik: "panel-ogloszenia", tytul: "Ogłoszenia", opis: "Jedna wiadomość do całej grupy, z powiadomieniem na telefon.",
  },
  {
    plik: "panel-finanse", tytul: "Finanse", opis: "Wpłaty, depozyty i stan kasy. Bez arkusza w Excelu.",
  },
  {
    plik: "panel-sezon", tytul: "Sezon", opis: "Mecze, frekwencja i MVP w całym sezonie.",
  },
]

// „Nowy mecz” prowadzi do osobnej sekcji #kreator.
export const KROKI_PANEL: Krok[] = PANEL.map((e) => ({
  plik: e.plik,
  tytul: e.tytul,
  opis: e.opis,
  strefy: [...NAW_PANEL, ...(e.strefy ?? [])].map((s) => {
    const k = PANEL.findIndex((x) => x.plik === s.do)
    return { r: [s.l, s.t, s.w, s.h], etykieta: s.etykieta, do: k >= 0 ? k : s.do === "panel-kreator" ? "kreator" : 0 }
  }),
}))

export const APLIKACJA: EkranPokazu[] = [
  { plik: "tel-mecze", tytul: "Mecze", opis: "**Zapis na mecz** jednym kliknięciem." },
  { plik: "tel-zawodnicy", tytul: "Zawodnicy", opis: "Cała grupa i **frekwencja** każdego." },
  { plik: "tel-ogloszenia", tytul: "Ogłoszenia", opis: "Zmiana hali? **Każdy wie od razu.**" },
  { plik: "tel-finanse", tytul: "Finanse", opis: "Każdy widzi, **ile ma zapłacić**." },
  { plik: "tel-statystyki", tytul: "Statystyki", opis: "Ranking i **MVP sezonu**. Jest o co grać." },
]

export const PYTANIA = [
  ["Czy każdy musi instalować aplikację?", "Nie. Wystarczy przeglądarka. Na Androidzie można zainstalować aplikację, a na iPhonie dodać ją do ekranu początkowego. Powiadomienia działają po włączeniu ich na telefonie."],
  ["Jak zapewnić miejsce stałym graczom?", "Dodaj ich do stałego składu. Przy tworzeniu kolejnych meczów wstawisz całą listę jednym kliknięciem. O pozostałych miejscach decyduje kolejność zapisów."],
  ["Co jeśli ktoś zrezygnuje?", "Ze składu można się wypisać do 3 godzin przed meczem. Miejsce zajmuje wtedy pierwsza osoba z rezerwy i dostaje powiadomienie."],
  ["Czy aplikacja pobiera pieniądze z karty?", "Nie. Sposób płatności ustalacie w grupie, a organizator odnotowuje wpłaty w panelu. Można też korzystać z depozytu, czyli pieniędzy wpłaconych z góry na kolejne mecze."],
  ["Ile kosztuje dostęp dla grupy?", "Wycena jest indywidualna. Wybierz wielkość grupy i to, jak często gracie, a przygotujemy ofertę."],
]
