// Świeżość danych ekranów: kiedy ekran pobiera dane ponownie przy wejściu i po powrocie aplikacji z tła.
// Klucze: 'start', 'match:<id>', 'schedule', 'past-schedule', 'announcements', 'announcement:<id>',
// 'my-registrations', 'finance', 'stats', 'profile'.

// Listy, które zmieniają inni gracze (skład, zapisy, ogłoszenia).
export const LIST_TTL_MS = 60 * 1000;
// Dane zmieniane rzadko albo tylko przez administratora (salda, statystyki, profil).
export const SLOW_TTL_MS = 5 * 60 * 1000;

const fetchedAt = new Map<string, number>();
// Unieważnienia z ostatnich minut: pobranie rozpoczęte przed unieważnieniem nie oznacza danych jako świeżych.
let invalidations: { prefix: string; at: number }[] = [];
let sessionPlayerId: string | null = null;

// Czy dane ekranu trzeba pobrać (nigdy nie pobrane, unieważnione albo starsze niż ttlMs).
export function isStale(key: string, ttlMs: number): boolean {
  const at = fetchedAt.get(key);
  return at === undefined || performance.now() - at >= ttlMs;
}

// Zapisuje udane pobranie; startedAt to performance.now() sprzed wysłania zapytania.
export function markFresh(key: string, startedAt: number): void {
  if (invalidations.some((i) => i.at >= startedAt && key.startsWith(i.prefix))) return;
  fetchedAt.set(key, performance.now());
}

// Unieważnia dane ekranów, których klucz zaczyna się od któregoś prefiksu ('' oznacza wszystkie).
export function invalidate(...prefixes: string[]): void {
  const at = performance.now();
  for (const key of Array.from(fetchedAt.keys())) {
    if (prefixes.some((p) => key.startsWith(p))) fetchedAt.delete(key);
  }
  invalidations = invalidations
    .filter((i) => at - i.at < SLOW_TTL_MS)
    .concat(prefixes.map((prefix) => ({ prefix, at })));
}

// Zmiana gracza (logowanie, wylogowanie): żadne dane poprzedniego nie są świeże.
export function setFreshnessSession(playerId: string | null): void {
  if (playerId === sessionPlayerId) return;
  sessionPlayerId = playerId;
  invalidate('');
}
