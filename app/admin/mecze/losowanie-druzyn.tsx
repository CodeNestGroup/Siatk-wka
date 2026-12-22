"use client"

/**
 * Co to jest: sekcja drużyn w podglądzie zapisanego meczu admina.
 * Eksportuje: LosowanieDruzyn — wybór przypięć, podgląd, publikacja i czyszczenie podziału.
 * Używany przez: mecze-admina-ekran.tsx.
 * Uwagi: przypięcia są szkicem do chwili publikacji. Zawodnicy widzą tylko zapisany wynik.
 */
import { useState } from "react"
import { Pin, Shuffle } from "lucide-react"
import { PodzialDruzyn } from "@/components/vm/podzial-druzyn"
import { PrzyciskAkcji, type Faza } from "@/components/vm/przycisk-akcji"
import { PrzyciskGlowny } from "@/components/vm/ui"
import type { MeczAdmina } from "@/lib/admin-mecze"
import { losujZoltych, zaDuzoPrzypiec, type Druzyna, type WyborDruzyny } from "@/lib/druzyny"
import { OknoPotwierdzenia } from "./formularz-meczu"

type Props = {
  mecz: MeczAdmina
  faza: Faza
  onZapisz: (akcja: "opublikuj" | "wyczysc", sklad: WyborDruzyny[], zolci: string[] | null, poZapisie: () => void) => void
}

export function LosowanieDruzyn({ mecz, faza, onZapisz }: Props) {
  const zajety = faza !== ""
  const sklad = mecz.osoby.slice(0, mecz.pojemnosc)
  const wynik = sklad.some((o) => o.druzyna)
  const [szkic, setSzkic] = useState<Record<string, Druzyna | null>>({})
  const [potwierdz, setPotwierdz] = useState(false)
  const [otwarte, setOtwarte] = useState(false)
  const [podglad, setPodglad] = useState<string[] | null>(null)
  if (mecz.status === "cancel" || (mecz.status === "done" && !wynik)) return null

  const wybory = sklad.map((o) => ({
    id: o.id,
    przypiecie: o.id in szkic ? szkic[o.id] : o.przypiety ? o.druzyna : null,
  }))
  const ile = wybory.filter((o) => o.przypiecie).length
  const zaDuzo = zaDuzoPrzypiec(wybory)

  function przelacz(id: string, przypiecie: Druzyna | null) {
    const kolejne = przypiecie === null ? 1 : przypiecie === 1 ? 2 : null
    setPodglad(null)
    setSzkic({ ...szkic, [id]: kolejne })
  }

  function zapisz(akcja: "opublikuj" | "wyczysc") {
    onZapisz(akcja, wybory, podglad, () => {
      setPodglad(null)
      setSzkic({})
      setPotwierdz(false)
      setOtwarte(false)
    })
  }

  return (
    <section className="losowanie" aria-labelledby="druzyny-tytul">
      <h3 id="druzyny-tytul" className="h3">{podglad ? "Podgląd drużyn" : wynik ? "Opublikowane drużyny" : "Losowanie drużyn"}</h3>
      {mecz.status !== "done" && (
        <>
          {sklad.length > 0 && (
            <button type="button" className="lk" aria-expanded={otwarte} aria-controls="przypiecia" onClick={() => setOtwarte(!otwarte)}>
              <Pin className="i" aria-hidden="true" />{otwarte ? "Gotowe" : ile ? `Przypięte osoby: ${ile}` : "Przypnij osoby do drużyn"}
            </button>
          )}
          <div id="przypiecia" hidden={!otwarte || !sklad.length}>
            <p className="mut">Kolejne kliknięcia nazwiska wybierają żółtych, niebieskich i powrót do losowania.</p>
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
          {!podglad && wynik && sklad.some((o) => !o.druzyna) && (
            <p className="mut">W składzie są osoby bez drużyny. Ponowne losowanie obejmie wszystkich bez przypięcia.</p>
          )}
          <p className="mut">{podglad ? "Tylko Ty widzisz ten podgląd. Zawodnicy zobaczą nowy podział po publikacji." : "Możesz losować wielokrotnie przed publikacją."}</p>
          <div className="losowanie-akcje">
            <PrzyciskGlowny ikona={Shuffle} disabled={zajety || zaDuzo || sklad.length < 2}
              onClick={() => { setPodglad(losujZoltych(wybory)); setOtwarte(false) }}>
              {podglad || wynik ? "Losuj ponownie" : "Losuj drużyny"}
            </PrzyciskGlowny>
            {podglad
              ? <button type="button" className="b2" disabled={zajety} onClick={() => setPodglad(null)}>Odrzuć podgląd</button>
              : <button type="button" className="b2" disabled={zajety || (!wynik && !ile)}
                  onClick={() => wynik ? setPotwierdz(true) : setSzkic({})}>{wynik ? "Wyczyść podział" : "Usuń przypięcia"}</button>}
          </div>
          <OknoPotwierdzenia faza={faza} onZamknij={() => setPotwierdz(false)} dane={potwierdz ? {
            kicker: "Drużyny", tytul: "Wyczyścić podział i przypięcia?",
            linie: ["Zawodnicy przestaną widzieć drużyny. Skład meczu pozostanie bez zmian."],
            tak: "Wyczyść", gotowe: "Wyczyszczono", usuwa: true, nie: "Anuluj", niebezpieczne: true, onTak: () => zapisz("wyczysc"),
          } : null} />
        </>
      )}
      <PodzialDruzyn sklad={podglad ? sklad.map((o) => ({ ...o, druzyna: podglad.includes(o.id) ? 1 : 2 })) : sklad} />
      {podglad && <div><PrzyciskAkcji faza={faza} gotowe="Opublikowano" disabled={zajety} onClick={() => zapisz("opublikuj")}>Opublikuj drużyny</PrzyciskAkcji></div>}
    </section>
  )
}
