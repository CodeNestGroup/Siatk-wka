/**
 * Reguły zgłoszenia grupy na darmowy miesiąc — wspólne dla formularza i serwera
 *
 * Co to jest: czyszczenie i sprawdzanie pól formularza /wyprobuj. Bez importów serwerowych, więc może go
 * używać komponent klientowy.
 * Eksportuje: typy PolaZgloszenia i BledyZgloszenia, sprawdzZgloszenie(dane).
 * Uwagi: wzorzec e-maila jest ostrzejszy niż MAIL z lib/reguly-hasla.ts, bo to jedyny kontakt do grupy.
 *   Czy domena istnieje, sprawdza dopiero serwer (app/api/wyprobuj).
 *   Nazwa grupy jest opcjonalna, brak zapisujemy jako pusty tekst (kolumna group_name jest not null).
 * Używany przez: app/wyprobuj/formularz-proby.tsx, app/api/wyprobuj/route.ts.
 */
export type PolaZgloszenia = { imie: string; email: string; grupa: string; ile: string }
export type BledyZgloszenia = Partial<Record<keyof PolaZgloszenia, string>>

// Bez kropki na początku, na końcu i dwóch obok siebie. Domena z końcówką z samych liter (albo xn--).
const EMAIL = /^[a-z0-9_%+'-]+(\.[a-z0-9_%+'-]+)*@([\p{L}\p{N}]([\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+(\p{L}{2,}|xn--[a-z0-9-]+)$/u

const tekst = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "")

export function sprawdzZgloszenie(dane: Partial<Record<keyof PolaZgloszenia, unknown>> | null) {
  const imie = tekst(dane?.imie), email = tekst(dane?.email).toLowerCase(), grupa = tekst(dane?.grupa), ileTekst = tekst(dane?.ile)
  const ile = /^\d{1,3}$/.test(ileTekst) ? Number(ileTekst) : 0
  const bledy: BledyZgloszenia = {}
  if (imie.length < 2 || imie.length > 80) bledy.imie = "Wpisz swoje imię."
  if (email.length > 254 || !EMAIL.test(email)) bledy.email = "Wpisz poprawny adres e-mail, np. imie@firma.pl."
  if (grupa.length > 80) bledy.grupa = "Nazwa grupy może mieć najwyżej 80 znaków."
  if (ile < 2) bledy.ile = "Wpisz liczbę zawodników od 2 do 999."
  return { imie, email, grupa, ile, bledy }
}
