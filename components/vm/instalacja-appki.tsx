"use client"

/**
 * InstalacjaAppki — jak zainstalować appkę, pod formularzem logowania
 *
 * Co to jest: dwa równe przyciski „Android” i „iPhone” pod formularzem logowania.
 * Robi: „Android” pobiera appkę (.apk z GitHub Releases); „iPhone” rozwija krótką instrukcję
 * „Safari → Udostępnij → Dodaj do ekranu głównego” (Apple nie daje API do instalacji PWA).
 * Oba przyciski widać zawsze, niezależnie od urządzenia — ktoś na komputerze też może chcieć
 * sprawdzić, jak zainstalować appkę na telefonie. W appce uruchomionej z ekranu głównego
 * (tryb standalone) nie pokazuje nic.
 * Eksportuje: InstalacjaAppki.
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi: .apk jest za duży dla gita (>100 MB), więc leży w GitHub Releases; adres
 * /releases/latest/download/<plik> zawsze daje najnowsze wydanie, o ile nazwa pliku zostaje
 * „ESCO-VolleyManager.apk” (patrz public/downloads/README.md). Tryb standalone sprawdzamy dopiero
 * po zamontowaniu (useEffect), żeby render z serwera i pierwszy render w przeglądarce były takie same.
 * Style: .inst2* w app/nowy-wyglad.css.
 */

import { useEffect, useState } from "react"
import { Download, Share, SquarePlus, Smartphone } from "lucide-react"

const ADRES_APK = "https://github.com/CodeNestGroup/Siatk-wka/releases/latest/download/ESCO-VolleyManager.apk"

export function InstalacjaAppki() {
  const [ukryj, setUkryj] = useState(false)
  const [ios, setIos] = useState(false)

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean }
    if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true) setUkryj(true)
  }, [])

  if (ukryj) return null

  return (
    <div className="inst2">
      <span className="inst2-lbl">Zainstaluj appkę na telefonie</span>
      <div className="inst2-btns">
        <a className="inst2-b" href={ADRES_APK}>
          <Download className="i" aria-hidden="true" />
          Android
        </a>
        <button type="button" className="inst2-b" aria-expanded={ios} aria-controls="inst2-ios" onClick={() => setIos((v) => !v)}>
          <Smartphone className="i" aria-hidden="true" />
          iPhone
        </button>
      </div>
      {ios ? (
        <ol id="inst2-ios" className="inst2-ios">
          <li><span className="inst2-nr">1</span><span>Otwórz tę stronę w <b>Safari</b>.</span></li>
          <li><span className="inst2-nr">2</span><span>Stuknij <b>Udostępnij</b> <Share className="i" aria-label="(ikona kwadratu ze strzałką)" /> na dole ekranu.</span></li>
          <li><span className="inst2-nr">3</span><span>Wybierz <b>Dodaj do ekranu głównego</b> <SquarePlus className="i" aria-hidden="true" /> i potwierdź „Dodaj”.</span></li>
        </ol>
      ) : null}
    </div>
  )
}
