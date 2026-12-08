/**
 * Reguły hasła i walidacja e-maila — wspólne dla ekranu Ustawień i serwera
 *
 * Co to jest: lista wymagań hasła (z prototypu: 6 znaków, wielka litera, znak specjalny, cyfra)
 * i wzorzec adresu e-mail. Bez importów serwerowych, więc może go używać komponent klientowy.
 * Eksportuje: REGULY_HASLA, MAIL, BLAD_MAILA.
 * Używany przez: lib/ustawienia.ts (sprawdzenie na serwerze), app/ustawienia/ustawienia-ekran.tsx.
 */
export const REGULY_HASLA: { l: string; test: (h: string) => boolean }[] = [
  { l: "Co najmniej 6 znaków", test: (h) => h.length >= 6 },
  { l: "Wielka litera", test: (h) => /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(h) },
  { l: "Znak specjalny, np. ! @ # $", test: (h) => /[^A-Za-z0-9ĄĆĘŁŃÓŚŹŻąćęłńóśźż\s]/.test(h) },
  { l: "Cyfra", test: (h) => /\d/.test(h) },
]
export const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
export const BLAD_MAILA = "Adres e-mail musi zawierać znak @ i domenę, np. imie@firma.pl."
