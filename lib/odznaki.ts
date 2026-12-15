/**
 * Co to jest: wspólne wyniki sportowe i progi odznak karty zawodnika.
 * Eksportuje: WynikiKarty, podsumujObecnosc, odznaki i statystykiKarty.
 * Używany przez: lib/statystyki.ts, lib/zawodnicy.ts, kartę i eksport PNG.
 * Uwagi: kolejność odznak określa pierwszeństwo na awersie. Liczy się cały
 * wybrany okres, bez zaokrąglania procentu przy przyznawaniu odznaki.
 */
export type WynikiKarty = {
  mecze: number
  mvp: number
  rekord: number
  ostatnie: boolean[]
}

// Tylko zakończone, nieodwołane mecze, od najstarszego. Rezerwa to brak obecności.
export function podsumujObecnosc(obecnosc: boolean[]) {
  let seria = 0, rekord = 0
  for (const gra of obecnosc) {
    seria = gra ? seria + 1 : 0
    rekord = Math.max(rekord, seria)
  }
  return { rekord, ostatnie: obecnosc.slice(-10) }
}

export function odznaki({ mecze, mvp, rekord }: WynikiKarty, rozegrane: number) {
  return [
    { znak: "gwiazda", nazwa: "MVP", wynik: mvp ? " ×" + mvp : "", zdobyta: mvp > 0,
      opis: "Najwięcej głosów w meczu, także przy remisie." },
    { znak: "tarcza", nazwa: "Żelazna obecność", wynik: "", zdobyta: mecze >= 5 && 10 * mecze >= 9 * rozegrane,
      opis: "Minimum 5 występów i 90% frekwencji." },
    { znak: "piorun", nazwa: "Seria", wynik: rekord >= 3 ? " ×" + rekord : "", zdobyta: rekord >= 3,
      opis: "Co najmniej 3 mecze z rzędu." },
    { znak: "medal", nazwa: "Dziesiątka", wynik: "", zdobyta: mecze >= 10,
      opis: "Co najmniej 10 rozegranych meczów." },
    { znak: "boisko", nazwa: "Na parkiecie", wynik: "", zdobyta: mecze >= 1,
      opis: "Pierwszy mecz w głównym składzie." },
  ] as const
}

export function statystykiKarty({ mecze, mvp }: WynikiKarty, rozegrane: number) {
  return [
    { nazwa: "Mecze", wartosc: String(mecze) },
    { nazwa: "Frekwencja", wartosc: rozegrane ? Math.round(mecze / rozegrane * 100) + "%" : "—" },
    { nazwa: "MVP", wartosc: String(mvp) },
  ]
}
