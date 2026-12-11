/**
 * Strona dokumentu (Regulamin, Polityka prywatności, RODO)
 *
 * Co to jest: wspólny wygląd stron z dokumentami, dostępnych bez logowania (link ze stopki).
 * Eksportuje: StronaDokumentu.
 * Używany przez: app/regulamin, app/polityka-prywatnosci, app/rodo.
 * Uwagi: treść dokumentów jest jeszcze w przygotowaniu — gdy będzie gotowa, przekaż ją jako children.
 */
import type { ReactNode } from "react"
import { ArrowLeft } from "lucide-react"
import { RamaGoscia } from "@/components/vm/rama-goscia"
import { DOKUMENTY } from "@/components/vm/stopka"

export function StronaDokumentu({ tytul, children }: { tytul: string; children?: ReactNode }) {
  return (
    <RamaGoscia bezPaskow>
      <main className="gmain">
        <article className="card gkarta vdok" aria-labelledby="dok-tytul">
          <span className="lbl">Dokumenty</span>
          <h1 id="dok-tytul" className="gh1">{tytul}</h1>
          {children ?? <p className="mut" style={{ margin: 0, fontSize: 15 }}>Dokument jest w przygotowaniu. Wkrótce pojawi się tutaj pełna treść.</p>}
          <nav aria-label="Inne dokumenty" style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 15 }}>
            {DOKUMENTY.filter((d) => d.l !== tytul).map((d) => <a key={d.href} href={d.href} className="lk">{d.l}</a>)}
          </nav>
          <a className="lk" href="/pulpit" style={{ fontSize: 15 }}><ArrowLeft className="i" aria-hidden="true" />Wróć do appki</a>
        </article>
      </main>
    </RamaGoscia>
  )
}
