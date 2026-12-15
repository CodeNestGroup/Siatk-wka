"use client"

/**
 * Co to jest: sekcja drużyn w podglądzie zapisanego meczu admina.
 * Eksportuje: LosowanieDruzyn — wybór przypięć, losowanie i czyszczenie podziału.
 * Używany przez: mecze-admina-ekran.tsx.
 * Uwagi: przypięcia są szkicem do chwili losowania. Zawodnicy widzą tylko zapisany wynik.
 */
import { useState } from "react"
import { Pin, Shuffle } from "lucide-react"
import { PodzialDruzyn } from "@/components/vm/podzial-druzyn"
import { PrzyciskGlowny } from "@/components/vm/ui"
import type { MeczAdmina } from "@/lib/admin-mecze"
import { zaDuzoPrzypiec, type Druzyna, type WyborDruzyny } from "@/lib/druzyny"
import { OknoPotwierdzenia } from "./formularz-meczu"

type Props = {
  mecz: MeczAdmina
  zajety: boolean
  onZapisz: (akcja: "losuj" | "wyczysc", sklad: WyborDruzyny[], poZapisie: () => void) => void
}

export function LosowanieDruzyn({ mecz, zajety, onZapisz }: Props) {
  const sklad = mecz.osoby.slice(0, mecz.pojemnosc)
  const wynik = sklad.some((o) => o.druzyna)
  const [szkic, setSzkic] = useState<Record<string, Druzyna | null>>({})
  const [potwierdz, setPotwierdz] = useState(false)
  const [otwarte, setOtwarte] = useState(!wynik)
  if (mecz.status === "cancel" || (mecz.status === "done" && !wynik)) return null

  const wybory = sklad.map((o) => ({
    id: o.id,
    przypiecie: o.id in szkic ? szkic[o.id] : o.przypiety ? o.druzyna : null,
  }))
  const ile = wybory.filter((o) => o.przypiecie).length
  const zaDuzo = zaDuzoPrzypiec(wybory)

  function przelacz(id: string, przypiecie: Druzyna | null) {
    const kolejne = przypiecie === null ? 1 : przypiecie === 1 ? 2 : null
    setSzkic({ ...szkic, [id]: kolejne })
  }

  function zapisz(akcja: "losuj" | "wyczysc") {
    onZapisz(akcja, wybory, () => {
      setSzkic({})
      setPotwierdz(false)
      setOtwarte(akcja === "wyczysc")
    })
  }

  return (
    <section className="losowanie" aria-labelledby="druzyny-tytul">
      <h3 id="druzyny-tytul" className="h3">Drużyny</h3>
      {mecz.status !== "done" && (
        <>
          {sklad.length > 0 && (
            <button type="button" className="lk" aria-expanded={otwarte} aria-controls="przypiecia" onClick={() => setOtwarte(!otwarte)}>
              <Pin className="i" aria-hidden="true" />{otwarte ? "Zwiń przypięcia" : "Ustaw przypięcia"} ({ile})
            </button>
          )}
          <div id="przypiecia" hidden={!otwarte || !sklad.length}>
            <p className="mut">Kolejne dotknięcia nazwiska przypinają do żółtej, potem do niebieskiej, a na końcu odpinają. Losowanie zapisze przypięcia i dobierze resztę składu.</p>
            <div className="wybor-druzyn">
              {wybory.map(({ id, przypiecie }, i) => {
                const nazwa = sklad[i].nazwa
                const stan = przypiecie === 1 ? "Żółta" : przypiecie === 2 ? "Niebieska" : "Losowo"
                const akcja = przypiecie === 2 ? "Odepnij" : przypiecie === 1 ? "Przypnij do niebieskiej" : "Przypnij do żółtej"
                return (
                  <button type="button" key={id} disabled={zajety} onClick={() => przelacz(id, przypiecie)}
                    aria-label={`${nazwa}. ${przypiecie ? "Przypięcie" : "Bez przypięcia"}. ${stan}. ${akcja}`}>
                    <span>{nazwa}</span>
                    <span className="przypiecie" data-druzyna={przypiecie ?? 0}>
                      {przypiecie && <Pin className="i" aria-hidden="true" />}{stan}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          {sklad.length < 2 ? <p className="mut">Do losowania potrzeba co najmniej dwóch osób w składzie.</p>
            : zaDuzo ? <p role="alert">Zmień przypięcia, by wyrównać drużyny. Limit na drużynę wynosi {Math.ceil(sklad.length / 2)}.</p>
            : null}
          {wynik && sklad.some((o) => !o.druzyna) && (
            <p className="mut">W składzie są osoby bez drużyny. Ponowne losowanie obejmie wszystkich bez przypięcia.</p>
          )}
          <div className="losowanie-akcje">
            <PrzyciskGlowny ikona={Shuffle} disabled={zajety || zaDuzo || sklad.length < 2} onClick={() => zapisz("losuj")}>
              {wynik ? "Losuj ponownie" : "Losuj"}
            </PrzyciskGlowny>
            <button type="button" className="b2" disabled={zajety || (!wynik && !ile)}
              onClick={() => wynik ? setPotwierdz(true) : setSzkic({})}>Wyczyść</button>
          </div>
          <OknoPotwierdzenia zajety={zajety} onZamknij={() => setPotwierdz(false)} dane={potwierdz ? {
            kicker: "Drużyny", tytul: "Wyczyścić podział i przypięcia?",
            linie: ["Zawodnicy przestaną widzieć drużyny. Skład meczu pozostanie bez zmian."],
            tak: "Wyczyść", nie: "Anuluj", niebezpieczne: true, onTak: () => zapisz("wyczysc"),
          } : null} />
        </>
      )}
      <PodzialDruzyn sklad={sklad} />
    </section>
  )
}
