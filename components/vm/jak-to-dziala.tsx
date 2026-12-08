/**
 * Jak to działa — tekst obok formularza rejestracji
 *
 * Co to jest: biały tekst na filmie z hali (tło jak na logowaniu, components/vm/tlo-logowania.tsx)
 * z trzema krokami: załóż konto → zaczekaj na akceptację admina → ciesz się grą.
 * Eksportuje: JakToDziala({ gotowe }) — `gotowe` (konto założone) odhacza krok 1 i podświetla krok 2.
 * Używany przez: app/rejestracja/page.tsx.
 * Uwagi:
 * - Wcześniej była tu granatowa scena z kreskowym boiskiem i odbijaną piłką; od kiedy logowanie
 *   i rejestracja mają film z prawdziwej hali w tle, rysunek boiska był zbędny.
 * - Nowe konto czeka na akceptację admina — krok 2 mówi to wprost, żeby nikt nie był zaskoczony.
 * - Style: .jtd* i .glog-haslo w app/nowy-wyglad.css.
 */
import { Check } from "lucide-react"

const KROKI = ["Załóż konto", "Zaczekaj na akceptację admina", "Ciesz się grą"]

export function JakToDziala({ gotowe = false }: { gotowe?: boolean }) {
  const biezacy = gotowe ? 1 : 0
  return (
    <section className="glog-haslo jtd-film" aria-labelledby="jtd-tytul">
      <div className="jtd-tx">
        <span className="jtd-lbl">Jak to działa?</span>
        <h2 id="jtd-tytul" className="glog-h">Od rejestracji<br />do pierwszego meczu.</h2>
        <ol className="jtd-kroki">
          {KROKI.map((k, i) => {
            const stan = i < biezacy ? "ok" : i === biezacy ? "on" : ""
            return (
              <li key={k} className={stan} aria-current={i === biezacy ? "step" : undefined}>
                <span className="jtd-nr" aria-hidden="true">{stan === "ok" ? <Check className="i" /> : i + 1}</span>
                <b>{k}</b>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
