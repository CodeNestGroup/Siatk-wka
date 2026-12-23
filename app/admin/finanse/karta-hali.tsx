"use client"

/**
 * Karta „Hala i składki” (Finanse w panelu admina)
 *
 * Co to jest: porównanie kosztu hali ze składkami za mecze wybranego miesiąca i wynik jednym zdaniem.
 * Eksportuje: KartaHali({ miesiace, dzis, onDodaj }).
 * Używany przez: app/admin/finanse/finanse-admina-ekran.tsx.
 * Uwagi:
 * - Liczby przychodzą gotowe z lib/admin-finanse.ts (`miesiace`); karta niczego nie zapisuje.
 * - Koszt na mecz dzielimy przez wszystkie mecze miesiąca, także te przed nami: rachunek jest za cały miesiąc.
 */
import { useState } from "react"
import { ChevronLeft, ChevronRight, Plus } from "lucide-react"
import type { MiesiacHali } from "@/lib/admin-finanse"
import { plural } from "../mecze/formularz-meczu"

const MIESIACE = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"]
const nazwa = (m: string) => `${MIESIACE[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`
const zl = (n: number) => n.toLocaleString("pl-PL", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }) + " zł"
const ile = (n: number) => `${n} ${plural(n, "mecz", "mecze", "meczów")}`
const ostatniDzien = (m: string) => `${m}-${String(new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate()).padStart(2, "0")}`

function wynik(w: MiesiacHali, hala: number): { t: string; d: string; zle: boolean } {
  const r = Math.round((w.zebrane - hala) * 100) / 100, potem = Math.round((r + w.doZebrania) * 100) / 100
  if (r >= 0) return { t: r ? `Składki pokryły halę, zostało ${zl(r)}.` : "Składki dokładnie pokryły halę.", d: "", zle: false }
  return {
    t: `Do pokrycia hali brakuje ${zl(-r)}.`, zle: true,
    d: !w.doZebrania ? "" : potem > 0 ? `Gdy wszyscy zapłacą, zostanie ${zl(potem)}.` : potem < 0 ? `Nawet gdy wszyscy zapłacą, zabraknie ${zl(-potem)}.` : "Gdy wszyscy zapłacą, wyjdzie na zero.",
  }
}

export function KartaHali({ miesiace, dzis, onDodaj }: { miesiace: MiesiacHali[]; dzis: string; onDodaj: (tytul: string, data: string) => void }) {
  // Miesiąc, nie numer na liście: po dodaniu operacji lista może się przesunąć.
  const [wybrany, setWybrany] = useState(miesiace[0].m)
  const i = Math.max(0, miesiace.findIndex((x) => x.m === wybrany)), w = miesiace[i]
  const biezacy = w.m === dzis.slice(0, 7), wszystkie = w.mecze + w.przed
  const r = w.hala === null ? null : wynik(w, w.hala)
  return (
    <section className="card pcd" aria-labelledby="khh">
      <div className="lch">
        <h2 id="khh" className="h3">Hala i składki</h2>
        <div className="khm">
          <button type="button" className="ib" aria-label="Poprzedni miesiąc" disabled={i >= miesiace.length - 1} onClick={() => setWybrany(miesiace[i + 1].m)}><ChevronLeft className="i i18" aria-hidden="true" /></button>
          <b aria-live="polite">{nazwa(w.m)}</b>
          <button type="button" className="ib" aria-label="Następny miesiąc" disabled={i <= 0} onClick={() => setWybrany(miesiace[i - 1].m)}><ChevronRight className="i i18" aria-hidden="true" /></button>
        </div>
      </div>
      <dl className="khl">
        <div>
          <dt>Hala{w.hala !== null && wszystkie ? <small>{ile(wszystkie)}, {zl(w.hala / wszystkie)} na mecz</small> : null}</dt>
          <dd>{w.hala === null ? <span className="mut3">nie wpisano</span> : zl(w.hala)}</dd>
        </div>
        <div><dt>Zebrane składki<small>{w.mecze ? `za ${ile(w.mecze)}, także z depozytu` : "w tym miesiącu nie było meczów"}</small></dt><dd>{zl(w.zebrane)}</dd></div>
        <div><dt>Jeszcze do zebrania</dt><dd>{zl(w.doZebrania)}</dd></div>
      </dl>
      {r ? <p className="khw"><b className={r.zle ? "bad" : "ok"}>{r.t}</b>{r.d}</p>
        : <button type="button" className="b2" style={{ alignSelf: "flex-start" }} onClick={() => onDodaj(`Hala: ${nazwa(w.m)}`, biezacy ? dzis : ostatniDzien(w.m))}><Plus className="i i18" aria-hidden="true" />Dodaj koszt hali</button>}
      {biezacy && w.przed ? <p className="mut3" style={{ margin: 0, fontSize: 13 }}>Miesiąc jeszcze trwa. Mecze przed Wami: {w.przed}. Składki za nie doliczą się po rozegraniu.</p> : null}
    </section>
  )
}
