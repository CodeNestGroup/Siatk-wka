/**
 * Funkcje do generowania podpisu pod koszulką na boisku oraz etykiety dostępności.
 */

/** Pierwszy znak tak, jak go widzi użytkownik (emoji złożone z kilku kodów w całości). */
function firstGrapheme(text: string): string {
  const Seg = (Intl as any).Segmenter;
  if (typeof Seg === 'function') {
    const first = new Seg('pl', { granularity: 'grapheme' }).segment(text)[Symbol.iterator]().next();
    if (!first.done) return first.value.segment;
  }
  return Array.from(text)[0] ?? '';
}

/**
 * Generuje podpis pod koszulkę (Nazwisko I.) z pełnej nazwy.
 * @param fullName - Pełne imię i nazwisko.
 * @returns Podpis w formacie "Nazwisko I." lub pusty string.
 */
export function courtCaption(fullName: string | null | undefined): string {
  // Obsługa null, undefined oraz samych spacji
  if (fullName == null || fullName.trim() === '') {
    return '';
  }

  // Normalizacja i podział na człony
  const normalized = fullName.normalize('NFC').trim();
  const parts = normalized.split(/\s+/);

  // Jeśli tylko jeden człon, zwracamy go bez zmian
  if (parts.length === 1) {
    return parts[0];
  }

  // Dla dwóch lub więcej członów:
  // Nazwisko to ostatni człon
  const lastName = parts[parts.length - 1];

  // Inicjał to pierwszy znak pierwszego członu
  // Używamy Array.from, aby poprawnie obsługiwać znaki spoza BMP (np. emoji, niektóre znaki diakrytyczne)
  const firstChar = firstGrapheme(parts[0]);

  // Generujemy inicjał w języku polskim
  const initial = firstChar ? firstChar.toLocaleUpperCase('pl') : '';

  // Zwracamy wynik w formacie "Nazwisko I."
  return `${lastName} ${initial}.`;
}

/**
 * Generuje etykietę dostępności (a11y) dla numeru zawodnika.
 * @param fullName - Pełne imię i nazwisko.
 * @param numer - Numer zawodnika.
 * @returns Etykieta w formacie "Numer X: Imię Nazwisko" lub "Numer X: wolne miejsce".
 */
export function courtA11yLabel(fullName: string | null | undefined, numer: number | string): string {
  // Jeśli nazwa jest pusta lub null/undefined, zwracamy "wolne miejsce"
  if (fullName == null || fullName.trim() === '') {
    return `Numer ${numer}: wolne miejsce`;
  }

  // W przeciwnym razie zwracamy pełną nazwę po usunięciu białych znaków z brzegów
  return `Numer ${numer}: ${fullName.trim()}`;
}
