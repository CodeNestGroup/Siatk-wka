"use client"

/**
 * Co to jest: przezroczysta warstwa lotu piłki nad stroną dla gości.
 * Eksportuje: PilkaLot.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi: dopóki scena nie narysuje pierwszej klatki, widoczne są obrazy
 * w sekcjach startowej i końcowej. Na słabszym sprzęcie pozostają na stałe.
 */
import { useEffect, useRef, useState } from "react"

type Sprzet = Navigator & { connection?: EventTarget & { saveData?: boolean } }

export function PilkaLot() {
  const plotno = useRef<HTMLCanvasElement>(null)
  const [aktywna, ustawAktywna] = useState(false)

  useEffect(() => {
    const { connection, hardwareConcurrency } = navigator as Sprzet
    if ((hardwareConcurrency ?? Infinity) <= 2 || !window.WebGL2RenderingContext) return

    const ekran = matchMedia("(min-width: 960px) and (prefers-reduced-motion: no-preference)")
    let anuluj: (() => void) | undefined
    function sprawdz() {
      anuluj?.()
      if (!ekran.matches || connection?.saveData) {
        ustawAktywna(false)
        return
      }
      const wlacz = () => ustawAktywna(true)
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(wlacz, { timeout: 1800 })
        anuluj = () => window.cancelIdleCallback(id)
      } else {
        const id = window.setTimeout(wlacz, 350)
        anuluj = () => window.clearTimeout(id)
      }
    }

    sprawdz()
    ekran.addEventListener("change", sprawdz)
    connection?.addEventListener?.("change", sprawdz)
    return () => {
      anuluj?.()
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
    import("./pilka-scena").then(({ uruchomScene }) => {
      if (!signal.aborted) return uruchomScene(canvas, gl, signal, wrocDoObrazow)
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
