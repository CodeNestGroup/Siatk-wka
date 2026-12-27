"use client"

/**
 * Co to jest: film na stronie /o-aplikacji, zaraz pod otwarciem. Pokazuje cztery kłopoty organizatora i to, jak
 *   rozwiązuje je appka: zapisy, rezerwę, składki i ogłoszenia.
 * Eksportuje: Trailer. Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Startuje sam, gdy widać większość kadru, a poza ekranem staje. Po końcu zostaje ostatnia klatka.
 * - Przy „ogranicz ruch”, oszczędzaniu danych i blokadzie autoodtwarzania czeka na kliknięcie.
 * - Film nie ma ramki: brzegi kadru rozpływają się w niebie sekcji (./trailer.css).
 * - Każdy kadr ma dwa pliki. „-ostry” (HEVC) idzie na gęste ekrany, na których zwykły był rozmazany, o ile sprzęt
 *   odtwarza go płynnie. Reszta dostaje zwykły (H.264).
 * - Pliki liczy narzedzia/trailer/licz.mjs. Okładka to pierwsza klatka, więc start niczym nie mignie.
 */
import { Pause, Play, RotateCcw } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import "./trailer.css"

const FOLDER = "/img/oferta/trailer/"
const WERSJA = "?v=3" // podbij po podmianie filmu: public/sw.js trzyma okładkę w pamięci pod starym adresem
const PION = "(max-aspect-ratio: 4/5)" // ta sama granica co w trailer.css

const PLIKI = {
  szeroki: { szer: 1920, ostry: { width: 3840, height: 2160, kodek: "hvc1.1.6.L153.90" } },
  pion: { szer: 1080, ostry: { width: 1440, height: 2560, kodek: "hvc1.1.6.L150.90" } },
}

/** Czy kadr ma na tym ekranie więcej pikseli niż zwykły plik, a sprzęt udźwignie ostry. */
async function wybierzPlik(kadr: keyof typeof PLIKI, szerokosc: number, oszczedza: boolean) {
  const { szer, ostry: { kodek, ...wymiary } } = PLIKI[kadr]
  if (oszczedza || szerokosc * window.devicePixelRatio < szer * 1.05) return kadr
  try {
    const wynik = await navigator.mediaCapabilities.decodingInfo({
      type: "file", video: { contentType: `video/mp4; codecs="${kodek}"`, ...wymiary, bitrate: 6_000_000, framerate: 60 },
    })
    return wynik.supported && wynik.smooth && wynik.powerEfficient ? `${kadr}-ostry` : kadr
  } catch {
    return kadr
  }
}

type Stan = "czeka" | "gra" | "pauza" | "koniec"

export function Trailer() {
  const kadr = useRef<HTMLDivElement>(null)
  const film = useRef<HTMLVideoElement>(null)
  const guzik = useRef<HTMLButtonElement>(null)
  const zatrzymalWidz = useRef(false) // wtedy przewijanie nie wznawia filmu
  const [plik, ustawPlik] = useState<string | null>(null)
  const [reczny, ustawReczny] = useState(false)
  const [stan, ustawStan] = useState<Stan>("czeka")

  useEffect(() => {
    const pion = window.matchMedia(PION)
    const ruch = window.matchMedia("(prefers-reduced-motion: reduce)")
    const oszczedza = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
    let nr = 0 // odpowiedź sprzed obrotu ekranu już się nie liczy
    const odczytaj = async () => {
      ustawReczny(ruch.matches || oszczedza || typeof IntersectionObserver !== "function")
      const ten = ++nr
      const wybrany = await wybierzPlik(pion.matches ? "pion" : "szeroki", kadr.current?.clientWidth ?? 0, oszczedza)
      if (ten === nr) ustawPlik(wybrany)
    }
    odczytaj()
    pion.addEventListener("change", odczytaj)
    ruch.addEventListener("change", odczytaj)
    return () => {
      nr = -1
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
        Film bez dźwięku, 32 sekundy. Na czacie grupy mieszają się pytania, kto gra, gdzie i kto nie zapłacił.
        W aplikacji zawodnicy sami zapisują się na mecz, a gdy ktoś wypadnie, wchodzi osoba z rezerwy.
        Organizator widzi, kto nie zapłacił, i wysyła przypomnienie. O zmianie hali każdy dostaje powiadomienie.
        Na końcu napis: pierwszy miesiąc za darmo.
      </p>
      <div className="os-trailer-kadr" ref={kadr}>
        <picture>
          <source
            media={PION} width={1080} height={1920} sizes="min(100vw, calc((100svh - 68px) * 9 / 16))"
            srcSet={`${FOLDER}pion.webp${WERSJA} 1080w, ${FOLDER}pion-ostry.webp${WERSJA} 1440w`}
          />
          {/* eslint-disable-next-line @next/next/no-img-element -- pierwsza klatka filmu, bez skalowania na serwerze */}
          <img
            src={`${FOLDER}szeroki.webp${WERSJA}`} width={1920} height={1080} alt="" loading="lazy" decoding="async"
            srcSet={`${FOLDER}szeroki.webp${WERSJA} 1920w, ${FOLDER}szeroki-ostry.webp${WERSJA} 3840w`} sizes="min(100vw, calc((100svh - 68px) * 16 / 9))"
          />
        </picture>
        {plik && (
          <video
            key={plik} ref={film} src={`${FOLDER}${plik}.mp4${WERSJA}`}
            muted playsInline preload="none" disablePictureInPicture disableRemotePlayback
            aria-label="Film o VolleyManagerze" aria-describedby="opis-filmu"
            onPlay={() => ustawStan("gra")}
            onPause={e => ustawStan(e.currentTarget.ended ? "koniec" : "pauza")}
            onEnded={() => ustawStan("koniec")}
            onError={() => ustawPlik(plik.replace("-ostry", ""))}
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
