/**
 * Polityka prywatności (/polityka-prywatnosci) — strona dokumentu, dostępna bez logowania (link ze stopki).
 * Używa: components/vm/strona-dokumentu.tsx.
 * Uwagi: gotowa jest tylko część o zgłoszeniach grup z /wyprobuj, reszta w przygotowaniu.
 */
import type { Metadata } from "next"
import { StronaDokumentu } from "@/components/vm/strona-dokumentu"

export const metadata: Metadata = { title: "Polityka prywatności · ESCO VolleyManager" }

// Decyzja Mateusza z 2026-12-22. Po zmianie popraw też komentarz w supabase/zgloszenia-grup.sql.
const OKRES_ZGLOSZEN = "6 miesięcy"

export default function PolitykaPrywatnosci() {
  return (
    <StronaDokumentu tytul="Polityka prywatności">
      <section aria-labelledby="pp-zgl" style={{ display: "grid", gap: 10, fontSize: 15 }}>
        <h2 id="pp-zgl" className="h3" style={{ margin: 0 }}>Zgłoszenie grupy na darmowy miesiąc</h2>
        <p style={{ margin: 0 }}><b>Jakie dane:</b> imię, adres e-mail, liczba zawodników i nazwa grupy, jeśli ją podasz, z formularza „Wypróbuj za darmo”.</p>
        <p style={{ margin: 0 }}><b>Po co:</b> żeby odpowiedzieć na zgłoszenie i uruchomić appkę dla Twojej grupy.</p>
        <p style={{ margin: 0 }}><b>Jak długo:</b> do {OKRES_ZGLOSZEN} od wysłania zgłoszenia.</p>
      </section>
      <p className="mut" style={{ margin: 0, fontSize: 15 }}>Pozostała część dokumentu jest w przygotowaniu.</p>
    </StronaDokumentu>
  )
}
