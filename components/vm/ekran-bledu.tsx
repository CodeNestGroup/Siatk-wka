/**
 * Ekran „coś poszło nie tak” i „nie ma takiej strony”
 *
 * Co to jest: karta z wyjaśnieniem i drogą powrotu. Bez niej gracz widział angielski ekran Next.js bez żadnego wyjścia.
 * Eksportuje: EkranBledu({ tytul, opis, onPonow? }).
 * Używany przez: app/error.tsx, app/global-error.tsx, app/not-found.tsx.
 * Uwagi: powrót to zwykły link (pełne wczytanie), żeby po błędzie zacząć od czystego stanu.
 */
import { RotateCw } from "lucide-react"
import { RamaGoscia } from "@/components/vm/rama-goscia"

export function EkranBledu({ tytul, opis, onPonow }: { tytul: string; opis: string; onPonow?: () => void }) {
  return (
    <RamaGoscia bezPaskow>
      <main className="gmain">
        <section className="card gkarta" aria-labelledby="blad-tytul" style={{ alignSelf: "center", margin: "0 auto" }}>
          <h1 id="blad-tytul" className="gh1">{tytul}</h1>
          <p className="mut" style={{ margin: 0, fontSize: 15 }}>{opis}</p>
          <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
            {onPonow ? (
              <button type="button" className="b1" onClick={onPonow}>Spróbuj ponownie<span className="bw"><RotateCw className="i i18" aria-hidden="true" /></span></button>
            ) : null}
            <a className="lk" href="/pulpit" style={{ fontSize: 15 }}>Wróć do meczów</a>
          </div>
        </section>
      </main>
    </RamaGoscia>
  )
}
