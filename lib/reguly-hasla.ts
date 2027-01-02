/**
 * Reguły hasła i walidacja e-maila — wspólne dla ekranu Ustawień i serwera
 *
 * Co to jest: lista wymagań hasła (8 znaków, wielka litera, znak specjalny, cyfra),
 * i wzorzec adresu e-mail. Bez importów serwerowych, więc może go używać komponent klientowy.
 * Eksportuje: REGULY_HASLA, brakiHasla (podpowiedź na rejestracji), MAIL, BLAD_MAILA, TELEFON, BLAD_TELEFONU.
 * Używany przez: lib/ustawienia.ts i app/api/auth/rejestracja (sprawdzenie na serwerze),
 * app/ustawienia/ustawienia-ekran.tsx, app/rejestracja/page.tsx.
 * Uwagi: wymóg 8 znaków dotyczy tylko nowych haseł — logowanie starym, krótszym hasłem działa dalej.
 */
export const REGULY_HASLA: { l: string; brak?: string; test: (h: string) => boolean }[] = [
  { l: "Co najmniej 8 znaków", test: (h) => h.length >= 8 },
  { l: "Wielka litera", brak: "wielkiej litery", test: (h) => /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(h) },
  { l: "Cyfra", brak: "cyfry", test: (h) => /\d/.test(h) },
  { l: "Znak specjalny, np. ! @ # $", brak: "znaku, np. !", test: (h) => /[^A-Za-z0-9ĄĆĘŁŃÓŚŹŻąćęłńóśźż\s]/.test(h) },
]
/** Czego brakuje w haśle, jednym zdaniem, albo null, gdy serwer je przyjmie. Długość na końcu, bo i tak rośnie przy pisaniu. */
export function brakiHasla(h: string): string | null {
  if (!h) return "Wpisz hasło."
  const braki = REGULY_HASLA.filter((r) => r.brak && !r.test(h)).map((r) => r.brak)
  if (braki.length) return `Brakuje: ${[braki.slice(0, -1).join(", "), braki.at(-1)].filter(Boolean).join(" i ")}`
  return REGULY_HASLA.every((r) => r.test(h)) ? null : "Za krótkie, minimum 8 znaków."
}
export const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
export const BLAD_MAILA = "Adres e-mail musi zawierać znak @ i domenę, np. imie@firma.pl."
export const TELEFON = /^\+?[\d\s-]{7,20}$/
export const BLAD_TELEFONU = "Numer telefonu to 7–20 znaków: cyfry, spacje, „-” i „+” na początku."
