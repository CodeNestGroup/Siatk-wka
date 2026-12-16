"use client"

/**
 * Scena w otwarciu /o-aplikacji: dwa telefony z appką zawodnika
 *
 * Co to jest: przedni telefon wjeżdża od dołu, drugi wysuwa się zza niego pod kątem, potem oba spokojnie
 *   się unoszą. Ekran przedniego co kilka sekund się zmienia (prawdziwe zrzuty).
 * Eksportuje: HeroUrzadzenia().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Cała scena to dekoracja (aria-hidden, alt=""): te same ekrany z opisami są w sekcjach niżej.
 * - Bez laptopa, dymków powiadomień i paralaksy (mysz, przewijanie) — uwagi Mateusza: wyglądały słabo.
 *   Panel organizatora jest w sekcjach Organizator i Kreator meczu.
 * - Wejście i unoszenie to animacje CSS, nie JS — bez skoku przy hydratacji i bez pustej sceny, gdyby
 *   skrypt się nie wczytał. „Ogranicz ruch” wyłącza je w CSS, a tu wyłącza zmianę ekranów.
 */
import { useEffect, useRef, useState } from "react"
import { Telefon } from "@/components/vm/oferta/telefon"

const TELEFON = ["tel-mecze", "tel-statystyki", "tel-ogloszenia"]
const TYL = "tel-zawodnicy"

export function HeroUrzadzenia() {
  const [i, ustaw] = useState(0)
  const scena = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scena.current
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    // Pierwsza zmiana po wejściu (ok. 2 s), potem co 3,6 s — tylko gdy hero jest na ekranie.
    let zmiana = 0
    const start = window.setTimeout(() => {
      zmiana = window.setInterval(() => {
        if (!document.hidden && el.getBoundingClientRect().bottom > 0) ustaw((x) => (x + 1) % TELEFON.length)
      }, 3600)
    }, 2000)

    return () => {
      window.clearTimeout(start)
      window.clearInterval(zmiana)
    }
  }, [])

  return (
    <div className="os-scena" ref={scena} aria-hidden="true">
      <div className="os-scena-pas" />
      <div className="os-scena-3d">
        <div className="os-tel3d os-tel3d-tyl">
          <Telefon>
            {/* eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe WebP */}
            <img src={`/img/oferta/${TYL}.webp`} alt="" width={720} height={1464} decoding="async" className="os-zrzut jest" />
          </Telefon>
        </div>
        <div className="os-tel3d os-tel3d-przod">
          <Telefon>
            {TELEFON.map((p, k) => (
              // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe WebP
              <img
                key={p}
                src={`/img/oferta/${p}.webp`}
                alt=""
                width={720}
                height={1464}
                decoding="async"
                fetchPriority={k === 0 ? "high" : "low"}
                className={k === i ? "os-zrzut jest" : "os-zrzut"}
              />
            ))}
          </Telefon>
        </div>
      </div>
    </div>
  )
}
