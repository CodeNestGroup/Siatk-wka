/**
 * Co to jest: pokaz panelu organizatora w laptopie.
 * Eksportuje: PokazPrzewijany.
 * Robi: scena stoi, a przewijanie otwiera laptopa i przechodzi przez cztery funkcje. Klikać też można:
 *   przyciski na liście i nawigację na zrzutach.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Krok wyznacza niewidoczny znacznik .os-krok przecinający środek okna. Kliknięcie przewija do znacznika od razu,
 *   bo scena stoi w miejscu i skoku nie widać. Bez przypięcia (niskie okno, „ogranicz ruch”) znaczników nie ma.
 * - Pulpit i sezon są dostępne tylko w laptopie, a „Nowy mecz” prowadzi do kreatora.
 */
"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"
import { NAW_PANEL, PANEL } from "@/components/vm/oferta/ekrany-oferty"
import { Obloki } from "@/components/vm/oferta/chmury"
import { Laptop, type EkranPokazu } from "@/components/vm/oferta/pokaz-ekranow"
import { Slowa } from "@/components/vm/oferta/slowa"

// Tylko ekrany z opisem mają przycisk na liście i swój krok przewijania.
const KROKI = PANEL.filter((e) => e.opis)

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
  const sekcja = useRef<HTMLElement>(null)
  const scena = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!sekcja.current || typeof IntersectionObserver !== "function") return
    const io = new IntersectionObserver((wpisy) => {
      for (const w of wpisy) if (w.isIntersecting) ustaw(KROKI[Number((w.target as HTMLElement).dataset.krok)])
    }, { rootMargin: "-50% 0px -50% 0px" })
    sekcja.current.querySelectorAll("[data-krok]").forEach((z) => io.observe(z))
    return () => io.disconnect()
  }, [])

  function wybierz(e: EkranPokazu) {
    ustaw(e)
    const z = sekcja.current?.querySelector(`[data-krok="${KROKI.indexOf(e)}"]`)
    if (!z?.getClientRects().length) return
    // Pierwszy i ostatni znacznik są dłuższe, więc cel liczymy od początku kroku, a nie od środka znacznika.
    const { top, height } = sekcja.current!.getBoundingClientRect()
    const wys = scena.current!.offsetHeight
    const poczatek = window.scrollY + top - (window.innerHeight - wys) / 2
    window.scrollTo({ top: poczatek + (height - wys) / KROKI.length * (KROKI.indexOf(e) + .5), behavior: "instant" })
  }

  return (
    <section ref={sekcja} id={id} className="os-sekcja os-organizator" data-sekcja aria-labelledby={`h-${id}`}>
      {KROKI.map((e, i) => (
        <i key={e.plik} className="os-krok" data-krok={i} style={{ "--n": i } as CSSProperties} aria-hidden="true" />
      ))}
      <Obloki uklad="organizator" />
      <div className="os-panel-scena" ref={scena}>
        <div className="os-panel">
          <div className="os-sekcja-gora">
            <Slowa id={`h-${id}`} tekst={tytul} />
            <p className="os-lead" data-wejdz="">{lead}</p>
          </div>

          <div className="os-panel-laptop">
            <Laptop>
              {PANEL.map((e) => (
                // eslint-disable-next-line @next/next/no-img-element -- gotowe zrzuty WebP
                <img
                  key={e.plik}
                  src={`/img/oferta/${e.plik}-1600.webp`}
                  srcSet={`/img/oferta/${e.plik}-1600.webp 1600w, /img/oferta/${e.plik}.webp?v=2 3200w`}
                  sizes="(max-width: 960px) 80vw, 760px"
                  alt={aktywny === e ? `${podpis}: ${e.tytul}` : ""}
                  aria-hidden={aktywny !== e}
                  width={1600}
                  height={1000}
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
                        if (cel.opis) wybierz(cel)
                        else ustaw(cel)
                      }}
                    />
                  )
                })}
              </div>
            </Laptop>
          </div>

          <ul className="os-panel-funkcje">
            {KROKI.map((e, i) => (
              <li key={e.plik} data-wejdz="" style={{ "--i": i + 1, "--n": i } as CSSProperties}>
                <button type="button" aria-pressed={aktywny === e} onClick={() => wybierz(e)}>
                  <i aria-hidden="true" />
                  <b>{e.tytul}</b>
                  <span>{e.opis.split("**").map((tekst, j) => j % 2 ? <strong key={j}>{tekst}</strong> : tekst)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
