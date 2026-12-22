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
