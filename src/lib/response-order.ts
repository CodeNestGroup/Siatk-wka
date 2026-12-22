// Kolejność odpowiedzi: wynik starszego wczytania, który przyszedł po nowszym, jest pomijany.
// Starszy wynik, który przyszedł wcześniej, nadal się pokazuje (dane widać od razu, nowszy je potem zastąpi).
export type ResponseOrder = {
  // Numer nowego wczytania; brać przed wysłaniem zapytania.
  start(): number;
  // Czy wynik wczytania nr n można pokazać: false, gdy pokazano już wynik nowszego.
  accept(n: number): boolean;
};

export function createResponseOrder(): ResponseOrder {
  let started = 0;
  let applied = 0;
  return {
    start: () => ++started,
    accept: (n) => {
      if (n < applied) return false;
      applied = n;
      return true;
    },
  };
}

// Zmiana danych na ekranie po akcji gracza; ten sam wynik przy wielokrotnym użyciu (np. „dodaj, jeśli nie ma”).
export type Change<T> = (value: T) => T;

// Udane akcje (zapis, wypis), których nie potwierdziło jeszcze udane wczytanie z serwera.
// Gdy odświeżenie po akcji się nie uda, ekran pokazuje jej wynik zamiast danych sprzed niej
// (np. po zapisie nie wraca „Zapisz się”, co groziło drugim zapisem na ten sam mecz).
export type PendingChanges<T> = {
  add(change: Change<T>): void;
  // Zmiany w chwili wysłania zapytania; brać przed wysłaniem.
  mark(): readonly Change<T>[];
  // Udane wczytanie wysłane w chwili `mark`: zmiany sprzed niego są już w danych z serwera.
  confirm(mark: readonly Change<T>[]): void;
  // Nieudane wczytanie: dane na ekranie z niepotwierdzonymi zmianami.
  apply(value: T): T;
  // Ekran pokazuje inne dane (np. inny mecz): dawne zmiany ich nie dotyczą.
  clear(): void;
};

export function createPendingChanges<T>(): PendingChanges<T> {
  let changes: readonly Change<T>[] = [];
  return {
    add: (change) => {
      changes = [...changes, change];
    },
    mark: () => changes,
    confirm: (mark) => {
      changes = changes.filter((c) => !mark.includes(c));
    },
    apply: (value) => changes.reduce((v, c) => c(v), value),
    clear: () => {
      changes = [];
    },
  };
}
