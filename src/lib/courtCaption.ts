// Moduł obsługujący formatowanie nazwisk i etykiet dostępności dla boiska.
function firstGrapheme(text: string): string {
  const Seg = (Intl as any).Segmenter;
  if (typeof Seg === 'function') {
    const first = new Seg('pl', { granularity: 'grapheme' }).segment(text)[Symbol.iterator]().next();
    if (!first.done) return first.value.segment;
  }
  return Array.from(text)[0] ?? '';
}

// Zwraca skrót nazwiska w formacie 'Nazwisko I.' lub pusty string przy braku danych.
export function courtCaption(fullName: string | null | undefined): string {
  if (fullName == null || fullName.trim() === '') {
    return '';
  }

  const normalized = fullName.normalize('NFC').trim();
  const parts = normalized.split(/\s+/);

  if (parts.length === 1) {
    return parts[0];
  }

  const lastName = parts[parts.length - 1];

  const firstChar = firstGrapheme(parts[0]);

  const initial = firstChar ? firstChar.toLocaleUpperCase('pl') : '';

  return `${lastName} ${initial}.`;
}

// Tworzy opis dla czytnika ekranowego z numerem miejsca i imieniem.
export function courtA11yLabel(fullName: string | null | undefined, numer: number | string): string {
  if (fullName == null || fullName.trim() === '') {
    return `Numer ${numer}: wolne miejsce`;
  }

  return `Numer ${numer}: ${fullName.trim()}`;
}
