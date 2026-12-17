/**
 * Co to jest: ręczny pokaz panelu organizatora w laptopie.
 * Eksportuje: PokazPrzewijany.
 * Robi: synchronizuje przyciski funkcji z nawigacją na zrzutach.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi: pulpit i sezon są dostępne tylko w laptopie, a „Nowy mecz” prowadzi do kreatora.
 */
"use client"

import { useState } from "react"
import { NAW_PANEL, PANEL } from "@/components/vm/oferta/ekrany-oferty"
import { Laptop } from "@/components/vm/oferta/pokaz-ekranow"
import { Slowa } from "@/components/vm/oferta/slowa"

export function PokazPrzewijany({
  id,
  tytul,
  lead,
  podpis,
}: {
  id: string
  tytul: string
  lead: string
  podpis: string
}) {
  const [aktywny, ustaw] = useState(PANEL[0])

  return (
    <section id={id} className="os-sekcja os-organizator" data-sekcja aria-labelledby={`h-${id}`}>
      <div className="os-panel">
        <div>
          <div className="os-sekcja-gora">
            <Slowa id={`h-${id}`} tekst={tytul} />
            <p className="os-lead">{lead}</p>
          </div>
          <ul className="os-panel-funkcje">
            {PANEL.filter((e) => e.opis).map((e) => (
              <li key={e.plik}>
                <button type="button" aria-pressed={aktywny === e} onClick={() => ustaw(e)}>
                  <b>{e.tytul}</b>
                  <span>{e.opis.split("**").map((tekst, i) => i % 2 ? <strong key={i}>{tekst}</strong> : tekst)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <Laptop>
          {PANEL.map((e) => (
            // eslint-disable-next-line @next/next/no-img-element -- gotowe zrzuty WebP
            <img
              key={e.plik}
              src={`/img/oferta/${e.plik}.webp?v=2`}
              alt={aktywny === e ? `${podpis}: ${e.tytul}` : ""}
              aria-hidden={aktywny !== e}
              width={e.plik === "panel-mecze" ? 3200 : 1600}
              height={e.plik === "panel-mecze" ? 2000 : 1000}
              loading="lazy"
              decoding="async"
              className="os-panel-zrzut"
            />
          ))}
          <div className="os-strefy" role="group" aria-label={podpis}>
            {[...NAW_PANEL, ...(aktywny.strefy ?? [])].map((s) => {
              const props = {
                className: "os-strefa",
                "aria-label": s.etykieta,
                style: { left: `${s.l}%`, top: `${s.t}%`, width: `${s.w}%`, height: `${s.h}%` },
              }
              if (s.do.startsWith("#")) return <a key={s.do} href={s.do} {...props} />

              const cel = PANEL.find((e) => e.plik === s.do)
              if (!cel) return null
              const zakladka = NAW_PANEL.includes(s)
              return (
                <button
                  key={s.etykieta}
                  id={zakladka ? `${id}-${s.do}` : undefined}
                  type="button"
                  {...props}
                  aria-current={aktywny === cel ? "page" : undefined}
                  onClick={() => {
                    // Skrót znika razem z pulpitem, więc przekazujemy fokus stałej zakładce.
                    if (!zakladka) document.getElementById(`${id}-${s.do}`)?.focus({ preventScroll: true })
                    ustaw(cel)
                  }}
                />
              )
            })}
          </div>
        </Laptop>
      </div>
    </section>
  )
}
