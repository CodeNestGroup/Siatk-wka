"use client"

/**
 * Tło logowania: zdjęcie hali, opcjonalna scena 3D + hasło obok formularza
 *
 * Co to jest: pełnoszerokie tło ekranu logowania — zdjęcie hali siatkarskiej
 * (public/img/hala-noc-logowanie.webp, 1536×1024, ~180 KB, wygenerowane w ChatGPT; nowa nazwa pliku,
 * żeby Service Worker nie podał starego zdjęcia z pamięci) przyciemnione granatem z palety, ożywione samym CSS:
 * bardzo powolny najazd kamery, kołyszące się snopy światła z reflektorów i unoszący się kurz.
 * Na sprawnym sprzęcie nad zdjęciem płynnie pojawia się scena 3D (components/vm/scena-logowania-3d.ts).
 * Obok karty logowania sam napis „Do zobaczenia na boisku.” (bez podpisów — tak chciał Mateusz).
 * Zamiast kropki na końcu hasła jest mała piłka siatkowa (PilkaSiatkowa, .glog-kropka) — od niej
 *   po zalogowaniu „rozlewa się” nakładka wczytywania (app/logowanie/page.tsx).
 * Eksportuje: TloLogowania() — warstwa tła (wkładana do .glog), HasloLogowania() — tekst
 * po prawej stronie formularza.
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi:
 * - Scena 3D: three ładowane dynamicznie dopiero tutaj (nie trafia do innych stron). Nie startuje przy
 *   „ogranicz ruch”, oszczędzaniu danych, ≤2 rdzeniach lub ≤2 GB RAM i bez WebGL2 — wtedy zostaje zdjęcie.
 *   Zdjęcie widać od razu, a formularz nie czeka na 3D. Snopy i kurz CSS gasną dopiero, gdy 3D jest gotowe.
 * - Scena zostaje do przejścia na następną stronę: wcześniej odmontowanie przy .glog-wyjscie
 *   podmieniało w pół animacji wyjścia halę 3D na zdjęcie (widoczny skok).
 * - Wcześniej w tle grał film z Gemini (4 MB). Miał błędy (od ~5,3 s wyginała się siatka), więc grał
 *   4,8 s, stawał i się rozmywał — wyglądało to jak zawieszony film, a pilnowanie zatrzymania co klatkę
 *   raz zapętliło przewijanie na 100% CPU.
 * - Animacje CSS dotyczą tylko transform/opacity (karta graficzna, bez przerysowywania strony); rozmycie snopów
 *   jest stałe, więc liczy się raz. Przy „ogranicz ruch” animacje są wyłączone (zostaje zdjęcie).
 * - Snopy (.glog-snop-1…4) mają pozycje pod 4 lampy z tego zdjęcia — po podmianie zdjęcia trzeba je przestawić.
 *   Zdjęcie i snopy są w dwóch scenach .glog-scena o proporcjach zdjęcia, kadrowanych jak cover,
 *   więc snopy trafiają w lampy na każdym ekranie (telefon pionowo, szeroki monitor).
 * - Style: .glog* w app/nowy-wyglad.css.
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

export function TloLogowania() {
  return (
    <div className="glog-tlo" aria-hidden="true">
      <div className="glog-scena">
        {/* eslint-disable-next-line @next/next/no-img-element -- dekoracja w tle, stały plik z public */}
        <img className="glog-hala" src="/img/hala-noc-logowanie.webp" alt="" fetchPriority="high" decoding="async" />
      </div>
      <Warstwa3D />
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
      <h2 className="glog-h">Do zobaczenia{" "}<br />na boisku<PilkaSiatkowa className="glog-kropka" /></h2>
    </div>
  )
}
