// Moduł funkcji formatujących daty i godziny dla interfejsu użytkownika.
export function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return 'Teraz';
  if (diffMin < 60) return `${diffMin} min temu`;

  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH} godz. temu`;

  const diffD = Math.floor(diffH / 24);
  if (diffD === 1) return 'Wczoraj';
  if (diffD < 7) return `${diffD} dni temu`;

  return date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
}

// Stałe z nazwami dni tygodnia w języku polskim.
const WEEKDAYS = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
// Stała z pełnymi nazwami miesięcy w języku polskim.
const MONTHS = [
  'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca',
  'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia',
];

export function formatMatchDate(dateStr: string): { weekday: string; day: number; month: string } {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) { return { weekday: '', day: 0, month: '' }; }
  return {
    weekday: WEEKDAYS[date.getDay()],
    day: date.getDate(),
    month: MONTHS[date.getMonth()],
  };
}

export function formatTime(timeStr: string): string {
  return timeStr?.slice(0, 5) ?? '';
}

// Stała ze skróconymi nazwami miesięcy dla widżetów.
// Nazwy zastępcze, gdy w bazie brakuje autora albo zawodnika.
export const FALLBACK_AUTHOR = 'Administrator';
export const FALLBACK_PLAYER = 'Zawodnik';

export const MONTH_ABBR = ['STY', 'LUT', 'MAR', 'KWI', 'MAJ', 'CZE', 'LIP', 'SIE', 'WRZ', 'PAŹ', 'LIS', 'GRU'];

export function formatDateChip(dateStr: string): { day: number; monthAbbr: string } {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return { day: 0, monthAbbr: '' };
  return { day: date.getDate(), monthAbbr: MONTH_ABBR[date.getMonth()] };
}

export function formatShortDate(dateStr: string): string {
  const [, month, day] = dateStr.split('-').map(Number);
  return `${day}.${String(month).padStart(2, '0')}`;
}

export function formatDateDots(dateStr: string): string {
  return dateStr.split('-').reverse().join('.');
}
