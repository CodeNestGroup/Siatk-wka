"use client"

/**
 * Co to jest: wspólna warstwa boiska i piłki na stronie dla gości.
 * Eksportuje: PilkaLot.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi: data-otw3d włącza przyklejony układ przed pobraniem modelu.
 * data-pilka3d pojawia się po pierwszej klatce boiska lub gotowej piłki.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react"

type Sprzet = Navigator & { connection?: EventTarget & { saveData?: boolean } }

export function PilkaLot() {
  const plotno = useRef<HTMLCanvasElement>(null)
  const pierwszeWejscie = useRef(true)
  const [aktywna, ustawAktywna] = useState(false)

  useLayoutEffect(() => {
    const { connection, hardwareConcurrency } = navigator as Sprzet
    if ((hardwareConcurrency ?? Infinity) <= 2 || !window.WebGL2RenderingContext) return

    // Przy dokładnie 960 px oferta.css nadal chowa cztery przystanki lotu.
    const ekran = matchMedia("(width > 960px) and (prefers-reduced-motion: no-preference)")
    const html = document.documentElement
    function sprawdz() {
      // Długość strony musi być znana już przy pierwszym pomiarze przez Lenis.
      const wlacz = ekran.matches && !connection?.saveData
      if (wlacz) html.dataset.otw3d = "1"
      else delete html.dataset.otw3d
      ustawAktywna(wlacz)
    }

    sprawdz()
    ekran.addEventListener("change", sprawdz)
    connection?.addEventListener?.("change", sprawdz)
    return () => {
      delete html.dataset.otw3d
      ekran.removeEventListener("change", sprawdz)
      connection?.removeEventListener?.("change", sprawdz)
    }
  }, [])

  useEffect(() => {
    const canvas = plotno.current
    if (!aktywna || !canvas) return
    const cykl = new AbortController()
    const { signal } = cykl
    const wrocDoObrazow = () => {
      if (signal.aborted) return
      delete document.documentElement.dataset.otw3d
      delete document.documentElement.dataset.pilka3d
      cykl.abort()
      ustawAktywna(false)
    }

    // Testujemy na docelowym płótnie. Drugi kontekst niepotrzebnie zajmowałby pamięć.
    let gl: WebGL2RenderingContext | null
    try {
      gl = canvas.getContext("webgl2", { alpha: true, antialias: true })
    } catch {
      gl = null
    }
    if (!gl) {
      wrocDoObrazow()
      return
    }
    canvas.addEventListener("webglcontextlost", wrocDoObrazow, { signal })
    const poczatek = window.scrollY
    import("./pilka-scena").then(({ uruchomScene }) => {
      if (signal.aborted) return
      // Powiększenie okna albo zmiana preferencji ruchu nie powtarza wejścia.
      const wejscie = pierwszeWejscie.current && window.scrollY === poczatek
      pierwszeWejscie.current = false
      uruchomScene(canvas, gl, signal, wrocDoObrazow, wejscie)
    }).catch(wrocDoObrazow)

    return () => {
      cykl.abort()
      delete document.documentElement.dataset.pilka3d
      if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext()
    }
  }, [aktywna])

  if (!aktywna) return null
  return (
    <div className="of-pilka-warstwa" aria-hidden="true">
      <canvas ref={plotno} style={{ pointerEvents: "none" }} />
    </div>
  )
}
