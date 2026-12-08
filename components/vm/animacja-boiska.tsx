"use client"

/**
 * Animacja boiska (rzut izometryczny) dla ekranów gościa
 *
 * Co to jest: granatowa „scena” z boiskiem, siatką i zawodnikami z prototypu. Po wejściu
 * na stronę akcja rozgrywa się od rozegrania do wyskoku i zatrzymuje na piłce (p = 0.58),
 * tak jak na ekranie logowania w projekcie.
 * Eksportuje: AnimacjaBoiska({ zatrzymajNa?, czasMs? }).
 * Używany przez: obecnie nigdzie (logowanie ma od teraz components/vm/kula-z-kropek.tsx).
 * Uwagi: czysto dekoracyjna (aria-hidden). Przy „ogranicz ruch” w systemie od razu pokazuje
 * klatkę końcową. Geometria: components/vm/scena-boiska.ts.
 */
import { useEffect, useState } from "react"
import { scenaBoiska } from "./scena-boiska"

export function AnimacjaBoiska({ zatrzymajNa = 0.58, czasMs = 2600 }: { zatrzymajNa?: number; czasMs?: number }) {
  const [p, setP] = useState(0)

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setP(zatrzymajNa)
      return
    }
    let klatka = 0
    const start = performance.now()
    const krok = (t: number) => {
      const v = Math.min(zatrzymajNa, ((t - start) / czasMs) * zatrzymajNa)
      setP(v)
      if (v < zatrzymajNa) klatka = requestAnimationFrame(krok)
    }
    klatka = requestAnimationFrame(krok)
    return () => cancelAnimationFrame(klatka)
  }, [zatrzymajNa, czasMs])

  const sc = scenaBoiska(p)

  return (
    <div className="stage gst" aria-hidden="true">
      <svg viewBox="0 0 940 720">
        <path d={sc.top} style={{ fill: "#1E3FAE" }} />
        <path d={sc.front} style={{ fill: "#16308A" }} />
        <path d={sc.right} style={{ fill: "#0F2267" }} />
        <path d={sc.court} style={{ fill: "#F07A3A" }} />
        <path d={sc.lines} style={{ fill: "none", stroke: "#FFFFFF", strokeWidth: 1.8 }} />
        <path d={sc.att} style={{ fill: "none", stroke: "#FFD9C2", strokeWidth: 1.2 }} />
        <path d={sc.edge} style={{ fill: "none", stroke: "#9FB4FF", strokeWidth: 1.8 }} />
        <path d={sc.scan} style={{ fill: "none", stroke: "#FAFAFA", strokeWidth: 10, opacity: 0.07 }} />
        <path d={sc.scan} style={{ fill: "none", stroke: "#FAFAFA", strokeWidth: 1.6, opacity: 0.75 }} />
        <path d={sc.trail} style={{ fill: "none", stroke: "#FFD12A", strokeWidth: 1.6, strokeDasharray: "4 6" }} />
        <path d={sc.ballSh} style={{ fill: "#000", opacity: 0.45 }} />
        <path d={sc.farSh} style={{ fill: "#000", opacity: 0.4 }} />
        <path d={sc.farBo} style={{ fill: "none", stroke: "#F4F6FF", strokeWidth: 9, strokeLinecap: "round" }} />
        <path d={sc.farAr} style={{ fill: "none", stroke: "#F4F6FF", strokeWidth: 4.5, strokeLinecap: "round" }} />
        <path d={sc.farHe} style={{ fill: "#F4F6FF" }} />
        <path d={sc.attSh} style={{ fill: "#000", opacity: 0.4 }} />
        <path d={sc.attBo} style={{ fill: "none", stroke: "#FFD12A", strokeWidth: 9, strokeLinecap: "round" }} />
        <path d={sc.attAr} style={{ fill: "none", stroke: "#FFD12A", strokeWidth: 4.5, strokeLinecap: "round" }} />
        <path d={sc.attHe} style={{ fill: "#FFD12A" }} />
        <path d={sc.glow} style={{ fill: "none", stroke: "#FAFAFA", strokeWidth: 1.5, opacity: sc.glowOn ? 0.6 : 0 }} />
        <path d={sc.ballFar} style={{ fill: "#FFD12A", stroke: "#0B1446", strokeWidth: 1.4 }} />
        <path d={sc.seamFar} style={{ fill: "none", stroke: "#2442D6", strokeWidth: 2 }} />
        <path d={sc.net} style={{ fill: "#FAFAFA", opacity: 0.07 }} />
        <path d={sc.mesh} style={{ fill: "none", stroke: "#C9D3FF", strokeWidth: 0.7 }} />
        <path d={sc.posts} style={{ fill: "none", stroke: "#E8ECFF", strokeWidth: 3, strokeLinecap: "round" }} />
        <path d={sc.ntop} style={{ fill: "none", stroke: "#FAFAFA", strokeWidth: 2.2 }} />
        <path d={sc.nearSh} style={{ fill: "#000", opacity: 0.4 }} />
        <path d={sc.nearBo} style={{ fill: "none", stroke: "#13205F", strokeWidth: 9, strokeLinecap: "round" }} />
        <path d={sc.nearAr} style={{ fill: "none", stroke: "#13205F", strokeWidth: 4.5, strokeLinecap: "round" }} />
        <path d={sc.nearHe} style={{ fill: "#13205F" }} />
        <path d={sc.ballNear} style={{ fill: "#FFD12A", stroke: "#0B1446", strokeWidth: 1.4 }} />
      </svg>
    </div>
  )
}
