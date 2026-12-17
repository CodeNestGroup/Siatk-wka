/**
 * Co to jest: klikalny pokaz panelu organizatora w laptopie.
 * Eksportuje: PokazPrzewijany oraz typy Krok, StrefaKroku i Prost.
 * Robi: przełącza ekrany po kliknięciu pozycji listy lub strefy na zrzucie.
 * Używany przez: app/o-aplikacji/page.tsx i ekrany-oferty.ts.
 * Uwagi: tekstowy cel strefy prowadzi do innej sekcji strony.
 */
"use client"

import { useState, type CSSProperties, type ReactNode } from "react"
import { Laptop } from "@/components/vm/oferta/pokaz-ekranow"
import { Slowa } from "@/components/vm/oferta/slowa"

export type Prost = [number, number, number, number] // lewo, góra, szerokość, wysokość — w % zrzutu
export type StrefaKroku = { r: Prost; etykieta: string; do: number | string }
export type Krok = { plik: string; tytul: string; opis: string; strefy: StrefaKroku[] }

const d = (n: number) => ({ "--d": n }) as CSSProperties

export function PokazPrzewijany({
  id,
  tytul,
  lead,
  kroki,
  podpis,
}: {
  id: string
  tytul: string
  lead: string
  kroki: Krok[]
  podpis: string
}) {
  const [akt, ustaw] = useState(0)
  const krok = kroki[akt]
  const Cel = ({ k, ...p }: { k: number | string; className?: string; "aria-label"?: string; "aria-current"?: "step" | "page"; style?: CSSProperties; children?: ReactNode }) =>
    typeof k === "string" ? <a href={`#${k}`} {...p} /> : <button type="button" onClick={() => ustaw(k)} {...p} />

  const ekran = (
    <>
      {kroki.map((k, n) => (
        // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe WebP
        <img
          key={k.plik}
          src={`/img/oferta/${k.plik}.webp?v=2`}
          alt={n === akt ? `${podpis}: ${k.tytul}` : ""}
          aria-hidden={n === akt ? undefined : true}
          width={1600}
          height={1000}
          loading="lazy"
          decoding="async"
          className={n === akt ? "os-zrzut jest" : "os-zrzut"}
        />
      ))}
      <div className="os-strefy">
        {krok.strefy.map((s, n) => (
          <Cel
            key={`${krok.plik}-${n}`}
            k={s.do}
            className="os-strefa"
            aria-label={s.etykieta}
            aria-current={s.do === akt ? "page" : undefined}
            style={{ left: `${s.r[0]}%`, top: `${s.r[1]}%`, width: `${s.r[2]}%`, height: `${s.r[3]}%` }}
          />
        ))}
      </div>
    </>
  )

  return (
    <section
      id={id}
      className="os-sekcja os-kreator os-kreator-staly"
      data-sekcja
      aria-labelledby={`h-${id}`}
      style={{ "--kroki": kroki.length } as CSSProperties}
    >
      <div className="os-kreator-plansza os-dwa os-pokaz-laptop">
        <div className="os-sekcja-gora">
          <h2 id={`h-${id}`}>
            <Slowa tekst={tytul} />
          </h2>
          <p className="os-lead os-wejdz" style={d(2)}>{lead}</p>
        </div>

        <ol className="os-kreator-lista os-wejdz" style={d(3)}>
          {kroki.map((k, n) => (
            <li key={k.plik} className={n < akt ? "byl" : undefined}>
              <Cel k={n} aria-current={n === akt ? "step" : undefined}>
                <span className="os-kreator-nr">{String(n + 1).padStart(2, "0")}</span>
                <b>{k.tytul}</b>
                <span className="os-kreator-opis">
                  <span>{k.opis}</span>
                </span>
              </Cel>
            </li>
          ))}
        </ol>

        <div className="os-pokaz-urz">
          <div className="os-pokaz-rama">
            <Laptop>{ekran}</Laptop>
          </div>
        </div>
      </div>
    </section>
  )
}
