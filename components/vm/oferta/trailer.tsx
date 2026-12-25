"use client"

/**
 * Co to jest: film na stronie /o-aplikacji, zaraz pod otwarciem. Pokazuje cztery kłopoty organizatora i to, jak
 *   rozwiązuje je appka: zapisy, rezerwę, składki i ogłoszenia.
 * Eksportuje: Trailer. Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Startuje sam, gdy widać większość kadru, a poza ekranem staje. Po końcu zostaje ostatnia klatka.
 * - Przy „ogranicz ruch”, oszczędzaniu danych i blokadzie autoodtwarzania czeka na kliknięcie.
 * - Film nie ma ramki: brzegi kadru rozpływają się w niebie sekcji (./trailer.css).
 * - Pliki liczy narzedzia/trailer/licz.mjs. Okładka to pierwsza klatka, więc start niczym nie mignie.
 */
import { Pause, Play, RotateCcw } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import "./trailer.css"

const FOLDER = "/img/oferta/trailer/"
const WERSJA = "?v=1" // podbij po podmianie filmu: public/sw.js trzyma okładkę w pamięci pod starym adresem
const PION = "(max-aspect-ratio: 4/5)" // ta sama granica co w trailer.css

type Stan = "czeka" | "gra" | "pauza" | "koniec"

export function Trailer() {
  const kadr = useRef<HTMLDivElement>(null)
  const film = useRef<HTMLVideoElement>(null)
  const guzik = useRef<HTMLButtonElement>(null)
  const zatrzymalWidz = useRef(false) // wtedy przewijanie nie wznawia filmu
  const [plik, ustawPlik] = useState<"szeroki" | "pion" | null>(null)
  const [reczny, ustawReczny] = useState(false)
  const [stan, ustawStan] = useState<Stan>("czeka")

  useEffect(() => {
    const pion = window.matchMedia(PION)
    const ruch = window.matchMedia("(prefers-reduced-motion: reduce)")
    const oszczedza = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
    const odczytaj = () => {
      ustawPlik(pion.matches ? "pion" : "szeroki")
      ustawReczny(ruch.matches || oszczedza || typeof IntersectionObserver !== "function")
    }
    odczytaj()
    pion.addEventListener("change", odczytaj)
    ruch.addEventListener("change", odczytaj)
    return () => {
      pion.removeEventListener("change", odczytaj)
      ruch.removeEventListener("change", odczytaj)
    }
  }, [])

  function graj() {
    const v = film.current
    if (!v) return
    v.muted = true // React nie wpisuje tego atrybutu w HTML z serwera, a bez niego przeglądarka blokuje start
    v.play().catch((blad: DOMException) => {
      // Na przykład iPhone w trybie niskiego zużycia energii. Przerwanie przez szybkie przewinięcie to nie blokada.
      if (blad.name === "NotAllowedError") ustawReczny(true)
    })
  }

  // Po obrocie telefonu wchodzi drugi plik i film zaczyna się od nowa.
  useEffect(() => ustawStan("czeka"), [plik])

  useEffect(() => {
    if (!plik || typeof IntersectionObserver !== "function") return
    const obserwator = new IntersectionObserver(wpisy => {
      const v = film.current
      const { isIntersecting, intersectionRatio } = wpisy[wpisy.length - 1]
      if (!v) return
      if (isIntersecting && !reczny) v.preload = "auto" // przed wjazdem na ekran nic nie pobieramy
      if (intersectionRatio >= 0.6) {
        if (!reczny && !zatrzymalWidz.current && !v.ended) graj()
      } else if (intersectionRatio < 0.3) v.pause()
    }, { threshold: [0, 0.3, 0.6], rootMargin: "-68px 0px 0px" })
    obserwator.observe(kadr.current!)
    return () => obserwator.disconnect()
  }, [plik, reczny])

  function przelacz() {
    zatrzymalWidz.current = stan === "gra"
    if (stan === "gra") film.current?.pause()
    else graj() // po końcu przeglądarka sama wraca na początek
  }

  const zaproszenie = stan === "czeka" && reczny
  const napis = zaproszenie ? "Obejrzyj film" : stan === "koniec" ? "Obejrzyj jeszcze raz" : null
  const Ikona = stan === "gra" ? Pause : stan === "koniec" ? RotateCcw : Play

  return (
    <section id="film" className="os-sekcja os-trailer" aria-labelledby="h-film">
      <h2 id="h-film" className="sr-only">Film o VolleyManagerze</h2>
      <p id="opis-filmu" className="sr-only">
        Film bez dźwięku, 25 sekund. Na czacie grupy mieszają się pytania, kto gra, gdzie i kto nie zapłacił.
        W aplikacji zawodnicy sami zapisują się na mecz, a gdy ktoś wypadnie, wchodzi osoba z rezerwy.
        Organizator widzi, kto nie zapłacił, i wysyła przypomnienie. O zmianie hali każdy dostaje powiadomienie.
        Na końcu napis: pierwszy miesiąc za darmo.
      </p>
      <div className="os-trailer-kadr" ref={kadr}>
        <picture>
          <source media={PION} srcSet={`${FOLDER}pion.webp${WERSJA}`} width={1080} height={1920} />
          {/* eslint-disable-next-line @next/next/no-img-element -- pierwsza klatka filmu, bez skalowania na serwerze */}
          <img src={`${FOLDER}szeroki.webp${WERSJA}`} width={1920} height={1080} alt="" loading="lazy" decoding="async" />
        </picture>
        {plik && (
          <video
            key={plik} ref={film} src={`${FOLDER}${plik}.mp4${WERSJA}`}
            muted playsInline preload="none" disablePictureInPicture disableRemotePlayback
            aria-label="Film o VolleyManagerze" aria-describedby="opis-filmu"
            onPlay={() => ustawStan("gra")}
            onPause={e => ustawStan(e.currentTarget.ended ? "koniec" : "pauza")}
            onEnded={() => ustawStan("koniec")}
            onTimeUpdate={e => guzik.current?.style.setProperty("--p", String(e.currentTarget.currentTime / e.currentTarget.duration || 0))}
            onClick={stan === "gra" || stan === "pauza" ? przelacz : undefined}
          />
        )}
      </div>
      <button
        ref={guzik} type="button" className="os-trailer-guzik" onClick={przelacz}
        hidden={stan === "czeka" && !reczny} data-napis={napis ? "" : undefined} data-srodek={zaproszenie ? "" : undefined}
        aria-label={napis ? undefined : stan === "gra" ? "Zatrzymaj film" : "Odtwórz film"}
      >
        <Ikona aria-hidden="true" />
        {napis ?? <svg className="os-trailer-postep" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.5" pathLength={1} /></svg>}
      </button>
    </section>
  )
}
