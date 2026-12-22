"use client"

/**
 * Co to jest: piłka ESCO na końcu strony /o-aplikacji. Spada na kartę formularza, odbija się i zostaje.
 *   Kliknięcie ją podbija, a obok liczy się seria odbić bez upadku.
 * Eksportuje: Odbijanka. Używany przez: zapytanie.tsx.
 * Uwagi:
 * - Podłogą jest górna krawędź karty. Pętla działa tylko, gdy piłka jest w ruchu.
 * - Obrót zawsze kończy się pełnym okrążeniem, bo światło jest namalowane na obrazie i znak ESCO ma stać prosto.
 * - Przy „ogranicz ruch” piłka leży nieruchomo i nie jest przyciskiem.
 */
import { useEffect, useRef, useState } from "react"

const GRAWITACJA = 2500 // px/s²
const WYBICIE = 900 // px/s, czyli ok. 160 px w górę
const SPADEK = 520 // px nad kartą, skąd piłka wpada

export function Odbijanka() {
  const miejsce = useRef<HTMLDivElement>(null)
  const pilka = useRef<HTMLButtonElement>(null)
  const odbij = useRef(() => {})
  const [seria, ustawSerie] = useState(0)
  const [rekord, ustawRekord] = useState(0)
  const [zyje, ustawZyje] = useState(true)

  useEffect(() => {
    const el = pilka.current, obraz = el?.querySelector("img")
    if (!el || !obraz || !miejsce.current) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return ustawZyje(false)
    let y = 0, predkosc = 0, kat = 0, wir = 0, zgniot = 0
    let klatka = 0, ostatnia = 0, licznik = 0, strona = 1

    // Ile potrwa lot, tyle ma czas na dokończenie obrotu.
    function zakrec(obroty: number) {
      const lot = (predkosc + Math.sqrt(predkosc * predkosc + 2 * GRAWITACJA * y)) / GRAWITACJA
      wir = (360 * obroty * strona - (kat % 360)) / Math.max(lot, .05)
    }
    function krok(t: number) {
      const dt = ostatnia ? Math.min(.032, (t - ostatnia) / 1000) : .016
      ostatnia = t
      predkosc -= GRAWITACJA * dt
      y += predkosc * dt
      kat += wir * dt
      let stoi = false
      if (y <= 0) {
        const sila = -predkosc
        y = 0
        kat = wir = 0
        zgniot = Math.max(zgniot, Math.min(.17, sila / 7000))
        if (licznik) {
          const wynik = licznik // React liczy rekord później, gdy licznik jest już wyzerowany
          ustawRekord(r => Math.max(r, wynik))
          ustawSerie(licznik = 0)
        }
        if (sila > 150) predkosc = sila * .55
        else { predkosc = 0; stoi = zgniot < .004 }
      }
      zgniot *= Math.exp(-dt * 15)
      el!.style.transform = `translate3d(0, ${(-y).toFixed(1)}px, 0) scale(${(1 + zgniot).toFixed(3)}, ${(1 - zgniot).toFixed(3)})`
      obraz!.style.transform = `rotate(${kat.toFixed(1)}deg)`
      klatka = stoi ? 0 : requestAnimationFrame(krok)
      if (stoi) ostatnia = 0
    }
    const ruszaj = () => { if (!klatka) klatka = requestAnimationFrame(krok) }

    odbij.current = () => {
      strona = -strona
      predkosc = WYBICIE
      zgniot = Math.max(zgniot, .08)
      zakrec(1)
      ustawSerie(++licznik)
      ruszaj()
    }

    // Do pierwszego wejścia na ekran piłka czeka za chmurami.
    el.style.transformOrigin = "50% 100%"
    el.style.opacity = "0"
    const wejscie = new IntersectionObserver(([w]) => {
      if (!w.isIntersecting) return
      wejscie.disconnect()
      miejsce.current?.setAttribute("data-spadla", "")
      y = SPADEK
      zakrec(1)
      el.style.transition = "opacity .18s"
      el.style.opacity = "1"
      ruszaj()
    }, { rootMargin: "0px 0px -22% 0px" })
    wejscie.observe(miejsce.current)
    return () => { wejscie.disconnect(); cancelAnimationFrame(klatka); el.style.opacity = "" }
  }, [])

  const obraz = (
    // eslint-disable-next-line @next/next/no-img-element -- ta sama piłka co w otwarciu
    <img src="/img/oferta/wejscie/pilka.webp" width={360} height={360} alt="" draggable={false} decoding="async" />
  )
  return (
    <div className="os-odbijanka" ref={miejsce}>
      {zyje ? (
        <>
          <button
            ref={pilka} type="button" aria-label="Odbij piłkę"
            onPointerDown={() => odbij.current()}
            // Klawiatura wywołuje kliknięcie bez wskaźnika (detail = 0), mysz i palec obsłużył już onPointerDown.
            onClick={e => { if (e.detail === 0) odbij.current() }}
          >
            {obraz}
          </button>
          <p aria-hidden="true">{seria > 1 ? `Odbicia: ${seria}` : rekord > 1 ? `Rekord: ${rekord}` : "Odbij mnie"}</p>
        </>
      ) : obraz}
    </div>
  )
}
