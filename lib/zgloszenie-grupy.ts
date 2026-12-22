/**
 * Reguły zgłoszenia grupy na darmowy miesiąc — wspólne dla formularza i serwera
 *
 * Co to jest: czyszczenie i sprawdzanie pól formularza /wyprobuj. Bez importów serwerowych, więc może go
 * używać komponent klientowy.
 * Eksportuje: typy PolaZgloszenia i BledyZgloszenia, sprawdzZgloszenie(dane).
 * Używany przez: app/wyprobuj/formularz-proby.tsx, app/api/wyprobuj/route.ts.
 */
import { BLAD_MAILA, MAIL } from "@/lib/reguly-hasla"

export type PolaZgloszenia = { imie: string; email: string; grupa: string; ile: string }
export type BledyZgloszenia = Partial<Record<keyof PolaZgloszenia, string>>

const tekst = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "")

export function sprawdzZgloszenie(dane: Partial<Record<keyof PolaZgloszenia, unknown>> | null) {
  const imie = tekst(dane?.imie), email = tekst(dane?.email).toLowerCase(), grupa = tekst(dane?.grupa), ileTekst = tekst(dane?.ile)
  const ile = /^\d{1,3}$/.test(ileTekst) ? Number(ileTekst) : 0
  const bledy: BledyZgloszenia = {}
  if (imie.length < 2 || imie.length > 80) bledy.imie = "Wpisz swoje imię."
  if (!MAIL.test(email) || email.length > 254) bledy.email = BLAD_MAILA
  if (grupa.length < 2 || grupa.length > 80) bledy.grupa = "Wpisz nazwę grupy."
  if (ile < 2) bledy.ile = "Wpisz liczbę zawodników od 2 do 999."
  return { imie, email, grupa, ile, bledy }
}
