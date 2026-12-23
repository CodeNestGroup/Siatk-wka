/**
 * Odmiana rzeczowników przez liczby: 1 mecz, 2 mecze, 5 meczów, 12 meczów, 22 mecze
 *
 * Co to jest: jedna funkcja bez zależności, więc działa i na serwerze, i w przeglądarce.
 * Eksportuje: odmiana(n, jeden, kilka, wiele).
 * Używany przez: powiadomienia (lib/admin-mecze.ts, lib/admin-finanse.ts) i ekrany zawodnika oraz admina.
 * Uwagi: wcześniej każdy ekran miał własną kopię, a powiadomienia nie miały żadnej i pisały „5 mecze”.
 */
export const odmiana = (n: number, jeden: string, kilka: string, wiele: string) =>
  n === 1 ? jeden : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? kilka : wiele
