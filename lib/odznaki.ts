/**
 * Co to jest: wspólne wyniki sportowe i progi odznak karty zawodnika.
 * Eksportuje: WynikiKarty, podsumujObecnosc, poziomMvp, odznaki i statystykiKarty.
 * Używany przez: lib/statystyki.ts, lib/zawodnicy.ts, kartę i eksport PNG.
 * Uwagi: kolejność odznak określa pierwszeństwo na awersie. Liczy się cały
 * wybrany okres, bez zaokrąglania procentu przy przyznawaniu odznaki. Wyjątek: gwiazda MVP liczy tytuły
 * ze wszystkich sezonów, bo inaczej do wyższych poziomów prawie nikt by nie doszedł.
 */
export type WynikiKarty = {
  mecze: number
  mvp: number // w wybranym okresie
  mvpRazem: number // we wszystkich sezonach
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

const POZIOMY_MVP = [
  { od: 1, nazwa: "Brązowa gwiazda", doNiej: "brązowej", kolor: "#E09A62" },
  { od: 5, nazwa: "Srebrna gwiazda", doNiej: "srebrnej", kolor: "#D5DCEB" },
  { od: 10, nazwa: "Złota gwiazda", doNiej: "złotej", kolor: "#FFD12A" },
  { od: 20, nazwa: "Legenda", doNiej: "Legendy", kolor: "#FFD12A" },
]

/** Poziom gwiazdy MVP; null, dopóki nie ma żadnego tytułu. `brakuje` = tytuły do następnego poziomu. */
export function poziomMvp(razy: number) {
  const i = POZIOMY_MVP.findLastIndex((p) => razy >= p.od)
  if (i < 0) return null
  const { nazwa, kolor, od } = POZIOMY_MVP[i], nast = POZIOMY_MVP[i + 1]
  return { nazwa, kolor, nowy: razy === od, nastepny: nast ? { doNiej: nast.doNiej, brakuje: nast.od - razy } : null }
}

export function odznaki({ mecze, mvpRazem, rekord }: WynikiKarty, rozegrane: number, zMvp = true) {
  const gwiazda = poziomMvp(mvpRazem)
  const wszystkie = [
    { znak: "gwiazda", nazwa: "MVP", wynik: mvpRazem ? " ×" + mvpRazem : "", zdobyta: mvpRazem > 0, kolor: gwiazda?.kolor,
      opis: !gwiazda ? "Najwięcej głosów w meczu, także przy remisie."
        : gwiazda.nastepny ? `${gwiazda.nazwa}. Do ${gwiazda.nastepny.doNiej} brakuje ${gwiazda.nastepny.brakuje}.` : `${gwiazda.nazwa}! Najwyższy poziom.` },
    { znak: "tarcza", nazwa: "Żelazna obecność", wynik: "", zdobyta: mecze >= 5 && 10 * mecze >= 9 * rozegrane, kolor: undefined,
      opis: "Minimum 5 występów i 90% frekwencji." },
    { znak: "piorun", nazwa: "Seria", wynik: rekord >= 3 ? " ×" + rekord : "", zdobyta: rekord >= 3, kolor: undefined,
      opis: "Co najmniej 3 mecze z rzędu." },
    { znak: "medal", nazwa: "Dziesiątka", wynik: "", zdobyta: mecze >= 10, kolor: undefined,
      opis: "Co najmniej 10 rozegranych meczów." },
    { znak: "boisko", nazwa: "Na parkiecie", wynik: "", zdobyta: mecze >= 1, kolor: undefined,
      opis: "Pierwszy mecz w głównym składzie." },
  ] as const
  return zMvp ? wszystkie : wszystkie.filter((o) => o.nazwa !== "MVP")
}

export function statystykiKarty({ mecze, mvp }: WynikiKarty, rozegrane: number, zMvp = true) {
  return [
    { nazwa: "Mecze", wartosc: String(mecze) },
    { nazwa: "Frekwencja", wartosc: rozegrane ? Math.round(mecze / rozegrane * 100) + "%" : "—" },
    ...(zMvp ? [{ nazwa: "MVP", wartosc: String(mvp) }] : []),
  ]
}
