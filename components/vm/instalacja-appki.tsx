"use client"

/**
 * InstalacjaAppki — jak zainstalować appkę, pod formularzem logowania
 *
 * Co to jest: jedna linijka z linkami „iPhone” i „Android”, w tym samym stylu co „Nie masz konta?”.
 * Robi: „Android” pobiera appkę (.apk z GitHub Releases); „iPhone” otwiera na cały ekran animowany pokaz
 * dodawania do ekranu głównego (components/vm/pokaz-iphone.tsx), bo Apple nie daje API do instalacji PWA.
 * Oba linki widać zawsze, niezależnie od urządzenia — ktoś na komputerze też może chcieć
 * sprawdzić, jak zainstalować appkę na telefonie. W appce uruchomionej z ekranu głównego
 * (tryb standalone) nie pokazuje nic.
 * Eksportuje: InstalacjaAppki.
 * Używany przez: app/logowanie/page.tsx, app/rejestracja/page.tsx (po założeniu konta).
 * Uwagi: .apk jest za duży dla gita (>100 MB), więc leży w GitHub Releases; adres
 * /releases/latest/download/<plik> zawsze daje najnowsze wydanie, o ile nazwa pliku zostaje
 * „ESCO-VolleyManager.apk” (patrz public/downloads/README.md). Tryb standalone sprawdzamy dopiero
 * po zamontowaniu (useEffect), żeby render z serwera i pierwszy render w przeglądarce były takie same.
 * Style: .inst2 w app/nowy-wyglad.css.
 */

import { useEffect, useState } from "react"
import { PokazIphone } from "@/components/vm/pokaz-iphone"
import { ADRES_APK } from "@/lib/adres-apk"

export function InstalacjaAppki() {
  const [ukryj, setUkryj] = useState(false)
  const [ios, setIos] = useState(false)

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean }
    if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true) setUkryj(true)
  }, [])

  if (ukryj) return null

  return (
    <div className="mut inst2">
      Appka na telefon:{" "}
      <button type="button" className="lk" aria-haspopup="dialog" onClick={() => setIos(true)}>iPhone</button>
      {" lub "}
      <a className="lk" href={ADRES_APK}>Android</a>
      {ios ? <PokazIphone zamknij={() => setIos(false)} /> : null}
    </div>
  )
}
