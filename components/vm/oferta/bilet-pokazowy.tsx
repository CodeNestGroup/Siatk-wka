"use client"

/**
 * Bilet przykładowego meczu na stronie /o-aplikacji (otwarcie)
 *
 * Co to jest: karta „biletu” z perforacją i żółtym kuponem rezerwy — motyw przewodni strony
 *   (z designu B). Pokazuje najbliższy piątek 19:00 i odliczanie, skład 12/12 i 2 osoby na rezerwie.
 * Eksportuje: BiletPokazowy().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Dane są fikcyjne i podpisane jako przykład — strona jest publiczna, nie czytamy żadnego meczu z bazy.
 * - Data i licznik liczone dopiero w przeglądarce (useEffect): na serwerze byłaby inna godzina
 *   i React zgłosiłby niezgodność hydratacji. Do tego czasu w polach są kreski.
 * - Licznik tyka co sekundę tylko przy widocznej karcie przeglądarki.
 */
import { useEffect, useState } from "react"

function najblizszyPiatek(teraz: Date) {
  const d = new Date(teraz)
  d.setHours(19, 0, 0, 0)
  const ile = (5 - d.getDay() + 7) % 7
  d.setDate(d.getDate() + ile)
  if (d.getTime() <= teraz.getTime()) d.setDate(d.getDate() + 7)
  return d
}

const DWA = (n: number) => String(n).padStart(2, "0")

export function BiletPokazowy() {
  const [teraz, ustawTeraz] = useState<Date | null>(null)

  useEffect(() => {
    ustawTeraz(new Date())
    const t = setInterval(() => {
      if (!document.hidden) ustawTeraz(new Date())
    }, 1000)
    return () => clearInterval(t)
  }, [])

  const mecz = teraz ? najblizszyPiatek(teraz) : null
  const zostalo = mecz && teraz ? Math.max(0, mecz.getTime() - teraz.getTime()) : 0
  const s = Math.floor(zostalo / 1000)
  const licznik = mecz
    ? [
        { v: String(Math.floor(s / 86400)), l: "dni" },
        { v: DWA(Math.floor((s % 86400) / 3600)), l: "godz." },
        { v: DWA(Math.floor((s % 3600) / 60)), l: "min" },
        { v: DWA(s % 60), l: "sek." },
      ]
    : ["dni", "godz.", "min", "sek."].map((l) => ({ v: "–", l }))
  const data = mecz ? mecz.toLocaleDateString("pl-PL", { day: "numeric", month: "long" }) : "–"

  return (
    <article className="of-bilet" aria-label="Przykładowy bilet meczu">
      <div className="of-bilet-glowna">
        <div className="of-bilet-gora">
          <span className="of-chip of-chip-ok"><i aria-hidden="true" />Komplet w składzie</span>
          <span className="of-bilet-przyklad">Przykład</span>
        </div>
        <p className="of-bilet-dzien">Piątek</p>
        <p className="of-bilet-data">{data}<span>19:00–21:00</span></p>
        <div className="of-bilet-licznik" aria-label="Do meczu zostało">
          {licznik.map((k) => (
            <span key={k.l}><b>{k.v}</b>{k.l}</span>
          ))}
        </div>
        <dl className="of-bilet-fakty">
          <div><dt>Gdzie</dt><dd>Hala sportowa</dd></div>
          <div><dt>Składka</dt><dd>25 zł</dd></div>
          <div><dt>Skład</dt><dd>12 / 12</dd></div>
        </dl>
        <div className="of-bilet-kropki" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 45}ms` }} />)}
        </div>
      </div>
      <div className="of-bilet-kupon">
        <b>2</b>
        <span>na rezerwie</span>
        <small>Wejdą sami, gdy ktoś się wypisze</small>
      </div>
    </article>
  )
}
