/**
 * Dane ekranów strony /o-aplikacji: zrzuty panelu i aplikacji ze strefami kliknięcia oraz pytania.
 *
 * Co to jest: listy dla PokazEkranow (PANEL + NAW_PANEL dla laptopa, APLIKACJA + NAW_TEL dla telefonu)
 *   i pytania z odpowiedziami. Wydzielone z page.tsx, żeby strona była krótsza i czytelniejsza.
 * Eksportuje: NAW_PANEL, PANEL, NAW_TEL, APLIKACJA, PYTANIA.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi: strefy to procenty zrzutu (public/img/oferta/*.webp) — po nowych zrzutach sprawdzić je od nowa.
 */
import type { EkranPokazu, Strefa } from "@/components/vm/oferta/pokaz-ekranow"

// Strefy kliknięcia w procentach zrzutu (patrz pokaz-ekranow.tsx). Nawigacja panelu: górny pasek.
export const NAW_PANEL: Strefa[] = [
  { do: "panel-pulpit", l: 31, t: 3, w: 4.6, h: 4.6, etykieta: "Pulpit" },
  { do: "panel-mecze", l: 36, t: 3, w: 5.2, h: 4.6, etykieta: "Mecze" },
  { do: "panel-zawodnicy", l: 41.6, t: 3, w: 7.8, h: 4.6, etykieta: "Zawodnicy", podpowiedz: true },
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
    plik: "panel-kreator", tytul: "Kreator meczów", opis: "Szablon, termin, składka i hala. Kilka meczów naraz.", bezNawigacji: true,
    strefy: [
      { do: "panel-mecze", l: 80.6, t: 9.6, w: 3, h: 4.8, etykieta: "Zamknij kreator" },
      { do: "panel-mecze", l: 17.4, t: 84.3, w: 5.8, h: 5.4, etykieta: "Anuluj" },
    ],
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

// Dolny pasek appki w telefonie: pięć równych pól.
export const NAW_TEL: Strefa[] = ["tel-mecze", "tel-zawodnicy", "tel-ogloszenia", "tel-finanse", "tel-statystyki"].map((plik, i) => ({
  do: plik, l: i * 20, t: 91.4, w: 20, h: 8.6,
  etykieta: ["Mecze", "Zawodnicy", "Ogłoszenia", "Finanse", "Statystyki"][i],
  podpowiedz: i === 4,
}))

export const APLIKACJA: EkranPokazu[] = [
  { plik: "tel-mecze", tytul: "Mecze", opis: "Najbliższy mecz, wolne miejsca i zapis jednym kliknięciem." },
  { plik: "tel-zawodnicy", tytul: "Zawodnicy", opis: "Cała grupa z frekwencją i miejscem w rankingu." },
  { plik: "tel-ogloszenia", tytul: "Ogłoszenia", opis: "Odwołany mecz albo zmiana hali? Każdy dowie się od razu." },
  { plik: "tel-finanse", tytul: "Finanse", opis: "Każdy widzi, ile ma do zapłaty i ile w depozycie." },
  { plik: "tel-statystyki", tytul: "Statystyki", opis: "Ranking, MVP i podium sezonu. Jest o co grać." },
]

export const PYTANIA = [
  ["Czy każdy musi instalować aplikację?", "Nie. Wystarczy przeglądarka. Na Androidzie można zainstalować aplikację, a na iPhonie dodać ją do ekranu początkowego. Powiadomienia działają po włączeniu ich na telefonie."],
  ["Jak zapewnić miejsce stałym graczom?", "Dodaj ich do stałego składu. Przy tworzeniu kolejnych meczów wstawisz całą listę jednym kliknięciem. O pozostałych miejscach decyduje kolejność zapisów."],
  ["Co jeśli ktoś zrezygnuje?", "Ze składu można się wypisać do 3 godzin przed meczem. Miejsce zajmuje wtedy pierwsza osoba z rezerwy i dostaje powiadomienie."],
  ["Czy aplikacja pobiera pieniądze z karty?", "Nie. Sposób płatności ustalacie w grupie, a organizator odnotowuje wpłaty w panelu. Można też korzystać z depozytu, czyli pieniędzy wpłaconych z góry na kolejne mecze."],
  ["Ile kosztuje dostęp dla grupy?", "Wycena jest indywidualna. Wybierz wielkość grupy i to, jak często gracie, a przygotujemy ofertę."],
]
