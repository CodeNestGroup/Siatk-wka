"use client"

/**
 * Co to jest: tło logowania ze zdjęciem hali i opcjonalną sceną WebGL.
 * Eksportuje: TloLogowania i HasloLogowania z piłką rozpoczynającą animację wyjścia.
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi: zdjęcie pozostaje pod sceną, a snopy CSS są ustawione pod jego cztery lampy.
 * Pobranie three ani dostępność GPU nie warunkują wyświetlenia formularza.
 */
import { useEffect, useRef } from "react"
import { PilkaSiatkowa } from "@/components/vm/pilka-siatkowa"

type Urzadzenie = Navigator & {
  deviceMemory?: number
  connection?: { saveData?: boolean }
}

function Warstwa3D() {
  const warstwa = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = warstwa.current
    const sprzet: Urzadzenie = navigator
    if (!element || sprzet.connection?.saveData || sprzet.hardwareConcurrency <= 2 ||
        (sprzet.deviceMemory ?? Infinity) <= 2 || !window.ResizeObserver) return

    const ograniczRuch = matchMedia("(prefers-reduced-motion: reduce)")
    const mobilny = matchMedia("(pointer: coarse), (max-width: 767px)")
    let sprzataj: (() => void) | undefined

    function odswiez() {
      sprzataj?.()
      sprzataj = undefined
      if (!element || ograniczRuch.matches) return
      const telefon = mobilny.matches
      const canvas = document.createElement("canvas")
      canvas.setAttribute("aria-hidden", "true")
      // Ten sam kontekst trafi do renderera, żeby test WebGL nie zajmował drugiego.
      let gl: WebGL2RenderingContext | null
      try {
        gl = canvas.getContext("webgl2", { antialias: !telefon, alpha: false })
      } catch {
        return
      }
      if (!gl) return
      let anulowano = false
      let scena: { zatrzymaj: () => void } | undefined
      const ukryj = () => element.classList.remove("glog-3d-gotowa")
      sprzataj = () => {
        anulowano = true
        ukryj()
        if (scena) scena.zatrzymaj()
        else gl.getExtension("WEBGL_lose_context")?.loseContext()
      }
      import("./scena-logowania-3d").then(({ uruchomScene }) => {
        if (anulowano || gl.isContextLost()) return
        scena = uruchomScene(element, {
          profil: { telefon, gl },
          poGotowosci: () => element.classList.add("glog-3d-gotowa"),
          poBledzie: ukryj,
        })
      }).catch(() => {
        if (!anulowano) sprzataj?.()
      })
    }

    odswiez()
    mobilny.addEventListener("change", odswiez)
    ograniczRuch.addEventListener("change", odswiez)
    return () => {
      mobilny.removeEventListener("change", odswiez)
      ograniczRuch.removeEventListener("change", odswiez)
      sprzataj?.()
    }
  }, [])

  return <div ref={warstwa} className="glog-3d" aria-hidden="true" />
}

export function TloLogowania({ wychodzi }: { wychodzi: boolean }) {
  return (
    <div className="glog-tlo" aria-hidden="true">
      <div className="glog-scena">
        {/* eslint-disable-next-line @next/next/no-img-element -- dekoracja w tle, stały plik z public */}
        <img className="glog-hala" src="/img/hala-noc-logowanie.webp" alt="" fetchPriority="high" decoding="async" />
      </div>
      {!wychodzi && <Warstwa3D />}
      <div className="glog-scena glog-swiatla">
        <span className="glog-snop glog-snop-1" />
        <span className="glog-snop glog-snop-2" />
        <span className="glog-snop glog-snop-3" />
        <span className="glog-snop glog-snop-4" />
      </div>
      <span className="glog-kurz" />
    </div>
  )
}

export function HasloLogowania() {
  return (
    <div className="glog-haslo">
      <h2 className="glog-h">Do zobaczenia<br />na boisku<PilkaSiatkowa className="glog-kropka" /></h2>
    </div>
  )
}
