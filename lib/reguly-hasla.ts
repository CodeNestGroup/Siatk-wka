/**
 * Reguły hasła i walidacja e-maila — wspólne dla ekranu Ustawień i serwera
 *
 * Co to jest: lista wymagań hasła (8 znaków, wielka litera, znak specjalny, cyfra),
 * i wzorzec adresu e-mail. Bez importów serwerowych, więc może go używać komponent klientowy.
 * Eksportuje: REGULY_HASLA (`krotko` to podpis na rejestracji), MAIL, BLAD_MAILA, TELEFON, BLAD_TELEFONU.
 * Używany przez: lib/ustawienia.ts i app/api/auth/rejestracja (sprawdzenie na serwerze),
 * app/ustawienia/ustawienia-ekran.tsx, app/rejestracja/page.tsx.
 * Uwagi: wymóg 8 znaków dotyczy tylko nowych haseł — logowanie starym, krótszym hasłem działa dalej.
 */
export const REGULY_HASLA: { l: string; krotko: string; test: (h: string) => boolean }[] = [
  { l: "Co najmniej 8 znaków", krotko: "8 znaków", test: (h) => h.length >= 8 },
  { l: "Wielka litera", krotko: "wielka litera", test: (h) => /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(h) },
  { l: "Znak specjalny, np. ! @ # $", krotko: "znak, np. ! @ #", test: (h) => /[^A-Za-z0-9ĄĆĘŁŃÓŚŹŻąćęłńóśźż\s]/.test(h) },
  { l: "Cyfra", krotko: "cyfra", test: (h) => /\d/.test(h) },
]
export const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
export const BLAD_MAILA = "Adres e-mail musi zawierać znak @ i domenę, np. imie@firma.pl."
export const TELEFON = /^\+?[\d\s-]{7,20}$/
export const BLAD_TELEFONU = "Numer telefonu to 7–20 znaków: cyfry, spacje, „-” i „+” na początku."
