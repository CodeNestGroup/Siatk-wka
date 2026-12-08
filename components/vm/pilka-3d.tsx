"use client"

/**
 * Piłka (scena obok formularza logowania)
 *
 * Co to jest: prawdziwe zdjęcie piłki do siatkówki (public/img/pilka-logowanie.webp, wycięte
 * z tła, bez napisów) ożywione CSS-em: piłka kręci się jak przy rotacji w locie, podskakuje
 * nad miękkim cieniem i lekko pochyla się za kursorem / palcem. Na start „wskakuje” z obrotem.
 * Stoi na białym tle strony, bez granatowej ramki (jak zdjęcie produktu); na telefonie
 * (≤ 900 px) scena jest ukryta — zostaje sam formularz.
 * Po kliknięciu „Załóż konto” (link do /rejestracja) piłka wlatuje w ekran (~0,45 s), dopiero
 * potem przechodzimy na rejestrację (scena przechodzi płynnie dzięki @view-transition).
 * Eksportuje: Pilka3D().
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi:
 * - Wcześniej był tu model 3D (Canvas, potem three.js) — wyglądał sztucznie; zdjęcie wygląda
 *   realnie i jest lekkie (44 KB, same animacje CSS transform).
 * - Zdjęcie obraca się tylko w płaszczyźnie ekranu, a światło (blask, ciemniejszy brzeg) jest
 *   osobną, nieruchomą warstwą — dzięki temu blask nie „jeździ” razem z piłką.
 * - Style: .pz* w app/nowy-wyglad.css. Animacje stają, gdy scena jest poza ekranem.
 * - „Ogranicz ruch”: piłka stoi, bez wlotu przed rejestracją.
 * - Czysto dekoracyjna (aria-hidden).
 */
import { useEffect, useRef } from "react"

export function Pilka3D() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const spokojnie = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
    if (spokojnie) return

    let klatka = 0
    let rx = 0
    let ry = 0
    const ruch = (ev: PointerEvent) => {
      const b = el.getBoundingClientRect()
      const nx = Math.max(-1, Math.min(1, ((ev.clientX - b.left) / b.width - 0.5) * 2))
      const ny = Math.max(-1, Math.min(1, ((ev.clientY - b.top) / b.height - 0.5) * 2))
      rx = -ny * 9
      ry = nx * 12
      if (!klatka)
        klatka = requestAnimationFrame(() => {
          klatka = 0
          el.style.setProperty("--rx", `${rx}deg`)
          el.style.setProperty("--ry", `${ry}deg`)
        })
    }
    let wlot = false
    const klik = (ev: MouseEvent) => {
      const a = (ev.target as Element | null)?.closest?.('a[href="/rejestracja"]') as HTMLAnchorElement | null
      if (!a || wlot || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return
      ev.preventDefault()
      wlot = true
      el.classList.add("pz-wlot")
      window.setTimeout(() => window.location.assign(a.href), 450)
    }
    const io = new IntersectionObserver(([w]) => el.classList.toggle("pz-stop", !w.isIntersecting))
    io.observe(el)
    window.addEventListener("pointermove", ruch, { passive: true })
    document.addEventListener("click", klik)
    return () => {
      cancelAnimationFrame(klatka)
      io.disconnect()
      window.removeEventListener("pointermove", ruch)
      document.removeEventListener("click", klik)
    }
  }, [])

  return (
    <div className="stage gst pz-scena" aria-hidden="true">
      <div ref={ref} className="pz">
        <div className="pz-skok">
          <div className="pz-kula">
            {/* eslint-disable-next-line @next/next/no-img-element -- dekoracja, stały rozmiar, bez optymalizacji next/image */}
            <img className="pz-obrot" src="/img/pilka-logowanie.webp" alt="" width={720} height={720} decoding="async" />
            <span className="pz-swiatlo" />
          </div>
        </div>
        <span className="pz-cien" />
      </div>
    </div>
  )
}
