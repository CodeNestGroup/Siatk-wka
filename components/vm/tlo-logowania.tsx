"use client"

/**
 * Tło logowania: film z pustej hali + hasło obok formularza
 *
 * Co to jest: pełnoszerokie tło ekranu logowania — zapętlony, wyciszony film z hali
 * siatkarskiej (public/video/hala-logowanie.mp4, 1280×720, ~4 MB — oryginał bez ponownej kompresji,
 * bo zmniejszony do 0,8 MB był wyraźnie rozmyty; pobierany tylko na komputerze) przyciemniony granatem z palety,
 * a obok karty logowania sam napis „Do zobaczenia na boisku.” (bez podpisów — tak chciał Mateusz).
 * Eksportuje: TloLogowania() — warstwa tła (wkładana do .glog), HasloLogowania() — tekst
 * po prawej stronie formularza.
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi:
 * - Najpierw zawsze widać klatkę z filmu (public/img/hala-logowanie.webp, ~35 KB) jako obraz.
 *   Film dociągamy dopiero po wyświetleniu strony i tylko na szerokim ekranie (> 900 px),
 *   bez „ogranicz ruch” i bez trybu oszczędzania danych — na telefonie zostaje sam obraz.
 * - Film tymczasowy (wygenerowany w Gemini); docelowo ma go zastąpić nowy, zapętlony bez
 *   przeskoku — wystarczy podmienić oba pliki pod tymi samymi nazwami.
 * - Style: .glog* w app/nowy-wyglad.css.
 */
import { useEffect, useRef } from "react"

const FILM = "/video/hala-logowanie.mp4"
const KLATKA = "/img/hala-logowanie.webp"

export function TloLogowania() {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    const szeroki = window.matchMedia?.("(min-width: 901px)").matches ?? false
    const spokojnie = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
    const oszczedzanie = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ?? false
    if (!szeroki || spokojnie || oszczedzanie) return
    v.src = FILM
    v.play().catch(() => {}) // autoplay zablokowany — zostaje klatka (poster)
  }, [])

  return (
    <div className="glog-tlo" aria-hidden="true">
      <video ref={ref} className="glog-film" poster={KLATKA} muted loop playsInline preload="none" />
    </div>
  )
}

export function HasloLogowania() {
  return (
    <div className="glog-haslo">
      <h2 className="glog-h">Do zobaczenia<br />na boisku.</h2>
    </div>
  )
}
