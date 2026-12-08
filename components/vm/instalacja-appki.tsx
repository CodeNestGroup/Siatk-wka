"use client"

/**
 * InstalacjaAppki — jak zainstalować appkę, pod formularzem logowania
 *
 * Co to jest: odpowiednik bloku ze starego ekranu logowania (link do .apk + podpowiedź PWA dla iOS)
 * w nowym wyglądzie.
 * Robi: na Androidzie i komputerze pokazuje link do pobrania appki na Androida (GitHub Releases),
 * na iPhonie/iPadzie — instrukcję „Udostępnij → Dodaj do ekranu głównego”. W appce uruchomionej
 * z ekranu głównego (tryb standalone) nie pokazuje nic.
 * Eksportuje: InstalacjaAppki.
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi: .apk jest za duży dla gita (>100 MB), więc leży w GitHub Releases; adres
 * /releases/latest/download/<plik> zawsze daje najnowsze wydanie, o ile nazwa pliku zostaje
 * „ESCO-VolleyManager.apk” (patrz public/downloads/README.md). Apple nie daje API do instalacji
 * PWA, dlatego na iOS jest tylko instrukcja. Wykrywanie dopiero po zamontowaniu (useEffect),
 * żeby render z serwera i pierwszy render w przeglądarce były takie same.
 */

import { useEffect, useState } from "react"
import { Download, Share, Smartphone } from "lucide-react"

const ADRES_APK = "https://github.com/CodeNestGroup/Siatk-wka/releases/latest/download/ESCO-VolleyManager.apk"

type Wariant = "ios" | "android" | null

export function InstalacjaAppki() {
  const [wariant, setWariant] = useState<Wariant>(null)

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean }
    if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true) return
    const ios = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1)
    setWariant(ios ? "ios" : "android")
  }, [])

  if (wariant === "ios") {
    return (
      <div className="inst">
        <span className="inst-ik" aria-hidden="true"><Share className="i" /></span>
        <span className="inst-tx">
          <strong>Dodaj do ekranu głównego</strong>
          <span className="mut3">Stuknij Udostępnij na dole Safari, potem „Dodaj do ekranu głównego”.</span>
        </span>
      </div>
    )
  }

  if (wariant === "android") {
    return (
      <a className="inst" href={ADRES_APK}>
        <span className="inst-ik" aria-hidden="true"><Smartphone className="i" /></span>
        <span className="inst-tx">
          <strong>Pobierz aplikację na Androida</strong>
          <span className="mut3">Szybszy dostęp z ekranu głównego telefonu.</span>
        </span>
        <Download className="i mut3" aria-hidden="true" />
      </a>
    )
  }

  return null
}
