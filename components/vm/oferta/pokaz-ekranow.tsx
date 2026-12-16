"use client"

/**
 * Klikalna appka w laptopie albo telefonie (/o-aplikacji, sekcje „Organizator” i „Aplikacja”)
 *
 * Co to jest: prawdziwe zrzuty ekranów appki z niewidocznymi strefami kliknięcia w miejscach zakładek
 *   nawigacji i kilku przycisków (np. „Nowy mecz” otwiera kreator, krzyżyk go zamyka). Obok lista ekranów
 *   jak harmonijka — rozwinięta tylko aktywna pozycja.
 *   Dopóki nikt nie kliknie, a sekcja jest na ekranie, pokaz sam przechodzi dalej (pasek postępu).
 * Eksportuje: PokazEkranow({ ekrany, urzadzenie, podpis, nawigacja }), Laptop, typy EkranPokazu i Strefa.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Zrzuty (public/img/oferta/panel-*.webp 1600×1000 = 1280×800 @1,25; tel-*.webp 720×1464 = 360×732 @2x)
 *   zrobione 2026-12-16 z działającej appki na tymczasowym koncie (usuniętym zaraz potem), nazwiska
 *   podmienione na zmyślone, a kwoty (poza składką 25 zł), ogłoszenia i komentarze na przykładowe — przed
 *   zdjęciem, w przeglądarce. Po zmianie wyglądu appki zrobić je od nowa i sprawdzić strefy.
 * - Strefy są w procentach obrazka (l, t, w, h), więc skalują się z urządzeniem.
 * - Autoodtwarzanie to animacja CSS paska (.os-pokaz[data-gra] .os-pokaz-czas) — jej koniec przełącza
 *   ekran. Przy „ogranicz ruch” CSS jej nie ma, więc pokaz stoi i czeka na klik.
 * - Obserwujemy samo urządzenie, nie .os-pokaz: w sekcji .os-dwa ma ono display: contents (brak pudełka).
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { Telefon } from "@/components/vm/oferta/telefon"

export type Strefa = { do: string; l: number; t: number; w: number; h: number; etykieta: string; podpowiedz?: boolean }
export type EkranPokazu = {
  plik: string
  tytul: string
  opis: string
  strefy?: Strefa[]
  bezNawigacji?: boolean
}

export function Laptop({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`os-laptop${className ? ` ${className}` : ""}`}>
      <div className="os-laptop-wieko">
        <div className="os-laptop-ekran">{children}</div>
      </div>
      <div className="os-laptop-podstawa" aria-hidden="true" />
    </div>
  )
}

export function PokazEkranow({
  ekrany,
  urzadzenie,
  podpis,
  nawigacja,
}: {
  ekrany: EkranPokazu[]
  urzadzenie: "laptop" | "telefon"
  podpis: string
  nawigacja: Strefa[]
}) {
  const [aktywny, ustaw] = useState(0)
  const [auto, ustawAuto] = useState(true)
  const [widac, ustawWidac] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([w]) => ustawWidac(w.isIntersecting), { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const wybierz = (i: number) => {
    ustaw(i)
    ustawAuto(false)
  }
  const idz = (plik: string) => {
    const i = ekrany.findIndex((e) => e.plik === plik)
    if (i >= 0) wybierz(i)
  }

  const ekran = ekrany[aktywny]
  const strefy = [...(ekran.bezNawigacji ? [] : nawigacja), ...(ekran.strefy ?? [])]
  const [w, h] = urzadzenie === "laptop" ? [1600, 1000] : [720, 1464]

  const tresc = (
    <>
      {ekrany.map((e, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe WebP
        <img
          key={e.plik}
          src={`/img/oferta/${e.plik}.webp`}
          alt={i === aktywny ? `${podpis}: ${e.tytul}` : ""}
          aria-hidden={i !== aktywny}
          width={w}
          height={h}
          loading="lazy"
          decoding="async"
          className={i === aktywny ? "os-zrzut jest" : "os-zrzut"}
        />
      ))}
      <div className="os-strefy">
        {strefy.map((s, k) => {
          const biezacy = s.do === ekran.plik
          return (
            <button
              key={`${ekran.plik}-${k}`}
              type="button"
              className="os-strefa"
              style={{ left: `${s.l}%`, top: `${s.t}%`, width: `${s.w}%`, height: `${s.h}%` }}
              aria-label={`${s.etykieta}${biezacy ? " (otwarte)" : ""}`}
              aria-current={biezacy ? "page" : undefined}
              onClick={() => idz(s.do)}
            >
              {s.podpowiedz && auto && !biezacy && <span className="os-podpowiedz" aria-hidden="true"><i />Kliknij</span>}
            </button>
          )
        })}
      </div>
    </>
  )

  return (
    <div className={`os-pokaz os-pokaz-${urzadzenie}`} data-gra={auto && widac ? "" : undefined}>
      <ul className="os-pokaz-lista os-wejdz" style={{ "--d": 1 } as CSSProperties}>
        {ekrany.map((e, i) => (
          <li key={e.plik}>
            <button type="button" aria-pressed={i === aktywny} onClick={() => wybierz(i)}>
              <span className="os-pokaz-nr" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              <b>{e.tytul}</b>
              <span className="os-pokaz-opis"><span>{e.opis}</span></span>
              {i === aktywny && (
                <i className="os-pokaz-czas" aria-hidden="true" onAnimationEnd={() => ustaw((x) => (x + 1) % ekrany.length)} />
              )}
            </button>
          </li>
        ))}
      </ul>
      <div className="os-pokaz-urz" ref={ref}>
        <div className="os-pokaz-rama">
          {urzadzenie === "laptop" ? <Laptop>{tresc}</Laptop> : <Telefon className="os-pokaz-tel">{tresc}</Telefon>}
        </div>
      </div>
    </div>
  )
}
