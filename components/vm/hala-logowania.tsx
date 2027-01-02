"use client"

/**
 * HalaLogowania — obraz obok formularza logowania i rejestracji
 *
 * Co to jest: prawa połowa okna na komputerze: hala nad chmurami z piłką ESCO na parkiecie. W jasnym motywie jest dzień, w ciemnym zmierzch.
 * Robi: pokazuje pustą halę, potem krótki film, w którym piłka wtacza się w kadr, a na końcu ostre zdjęcie z piłką.
 * Gdy film nie może ruszyć (ograniczony ruch, oszczędzanie danych, tryb niskiego zużycia energii, wolny internet),
 * od razu pokazuje zdjęcie z piłką.
 * Na rejestracji (`bezFilmu`) i po powrocie z niej jest samo zdjęcie, żeby piłka nie wtaczała się za każdym kliknięciem.
 * Na telefonie i w oknie węższym niż 900px jest ukryta (CSS) i niczego nie pobiera.
 * Eksportuje: HalaLogowania({ bezFilmu? }). Warstwa jest ozdobą, więc czytniki ekranu ją pomijają.
 * Używany przez: app/rejestracja/page.tsx i app/logowanie/page.tsx, które bierze środek piłki (.logw-pilka) jako początek nakładki
 * „Wczytywanie aplikacji…”.
 * Uwagi: zdjęcia są tłem w CSS (.logw-kadr i .logw-zdjecie), żeby właściwy motyw wczytał się jeszcze przed Reactem.
 * Pliki w public/img/logowanie liczy narzedzia/hala-logowania (własna scena, bez zdjęć z internetu).
 */
import { useEffect, useRef, useState } from "react"

// Po tylu ms bez startu filmu pokazujemy gotowe zdjęcie: pusta hala nie może czekać na wolny internet.
const CZEKAJ_NA_FILM_MS = 3500

export function HalaLogowania({ bezFilmu = false }: { bezFilmu?: boolean }) {
  const film = useRef<HTMLVideoElement>(null)
  const [stan, setStan] = useState<"pusta" | "film" | "gotowa">(bezFilmu ? "gotowa" : "pusta")

  useEffect(() => {
    const v = film.current
    if (!v || bezFilmu) return
    if (!v.clientWidth) return setStan("gotowa") // ukryta; po poszerzeniu okna będzie od razu zdjęcie
    if (document.referrer.startsWith(`${window.location.origin}/rejestracja`)) return setStan("gotowa")
    const oszczedza = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    if (oszczedza || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setStan("gotowa")

    const pora = document.documentElement.dataset.motyw === "dark" ? "zmierzch" : "dzien"
    const gesty = v.clientWidth * window.devicePixelRatio > 1300
    v.src = `/img/logowanie/${pora}${gesty ? "-ostry" : ""}.mp4`
    let aktywne = true
    const zapas = setTimeout(() => setStan((s) => (s === "pusta" ? "gotowa" : s)), CZEKAJ_NA_FILM_MS)
    // Odmontowanie też przerywa play() błędem, a wtedy nie ma już czego pokazywać.
    v.play().catch(() => { if (aktywne) setStan("gotowa") })
    return () => {
      aktywne = false
      clearTimeout(zapas)
      v.pause()
    }
  }, [bezFilmu])

  return (
    <div className="logw-hala" aria-hidden="true">
      <div className="logw-kadr" data-stan={stan}>
        {bezFilmu ? null : <video
          ref={film}
          muted
          playsInline
          disablePictureInPicture
          tabIndex={-1}
          onPlaying={() => setStan((s) => (s === "pusta" ? "film" : s))}
          onEnded={() => setStan("gotowa")}
          onError={() => setStan("gotowa")}
        />}
        <span className="logw-zdjecie" />
        <span className="logw-pilka" />
      </div>
    </div>
  )
}
