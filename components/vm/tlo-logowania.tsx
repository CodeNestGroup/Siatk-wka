"use client"

/**
 * Tło logowania: film z pustej hali + hasło obok formularza
 *
 * Co to jest: pełnoszerokie tło ekranu logowania — wyciszony film z hali
 * siatkarskiej (public/video/hala-logowanie.mp4, 1280×720, ~4 MB — oryginał bez ponownej kompresji,
 * bo zmniejszony do 0,8 MB był wyraźnie rozmyty; pobierany tylko na komputerze) przyciemniony granatem z palety,
 * a obok karty logowania sam napis „Do zobaczenia na boisku.” (bez podpisów — tak chciał Mateusz).
 * Zamiast kropki na końcu hasła jest mała piłka siatkowa (PilkaSiatkowa, .glog-kropka) — od niej
 *   po zalogowaniu „rozlewa się” nakładka wczytywania (app/logowanie/page.tsx).
 * Eksportuje: TloLogowania() — warstwa tła (wkładana do .glog), HasloLogowania() — tekst
 * po prawej stronie formularza.
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi:
 * - Najpierw zawsze widać klatkę z filmu (public/img/hala-logowanie.webp, ~35 KB) jako obraz.
 *   Film dociągamy dopiero po wyświetleniu strony i tylko na szerokim ekranie (> 900 px),
 *   bez „ogranicz ruch” i bez trybu oszczędzania danych — na telefonie zostaje sam obraz.
 * - Film wygenerowany w Gemini (druga wersja, ujęcie siatki z bliska). Kolejny, bez błędów, można
 *   podmienić pod tymi samymi nazwami (film + klatka) i poprawić STOP_S.
 * - Style: .glog* w app/nowy-wyglad.css.
 * - Zatrzymanie filmu działa raz (flaga `zatrzymany`): przewinięcie na STOP_S wywołuje timeupdate,
 *   więc bez odpięcia nasłuchu powstawała nieskończona pętla przewinięć.
 */
import { useEffect, useRef } from "react"
import { PilkaSiatkowa } from "@/components/vm/pilka-siatkowa"

const FILM = "/video/hala-logowanie.mp4"
const KLATKA = "/img/hala-logowanie.webp"
// Film gra raz i zatrzymuje się na tej sekundzie: od ~5,3 s w wygenerowanym filmie siatka
// zaczyna się wyginać, a potem dochodzą dodatkowe słupki. Nowy film bez błędu → zmienić albo usunąć.
const STOP_S = 4.8

export function TloLogowania() {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    const szeroki = window.matchMedia?.("(min-width: 901px)").matches ?? false
    const spokojnie = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
    const oszczedzanie = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ?? false
    if (!szeroki || spokojnie || oszczedzanie) return
    v.src = FILM
    // Sprawdzamy czas co klatkę (timeupdate przychodzi ~4×/s i przepuściłby przeskok).
    // timeupdate zostaje jako zapas: w karcie w tle requestAnimationFrame stoi, a film gra dalej —
    // wtedy cofamy go na STOP_S, zanim ktoś wróci do karty.
    let klatka = 0
    let zatrzymany = false
    const zatrzymaj = () => {
      if (zatrzymany) return true
      if (v.currentTime < STOP_S) return false
      // Najpierw odpinamy timeupdate: ustawienie currentTime niżej to przewinięcie, które samo wywołuje
      // timeupdate — bez tego film przewijał się w kółko (~47 tys. razy/s, ponad rdzeń CPU bez przerwy).
      zatrzymany = true
      v.removeEventListener("timeupdate", zatrzymaj)
      v.pause()
      v.classList.add("glog-film-stop") // po zatrzymaniu tło płynnie się rozmywa (CSS)
      v.currentTime = STOP_S
      return true
    }
    const pilnuj = () => {
      if (!zatrzymaj()) klatka = requestAnimationFrame(pilnuj)
    }
    v.addEventListener("timeupdate", zatrzymaj)
    v.play().then(() => { klatka = requestAnimationFrame(pilnuj) }).catch(() => {}) // autoplay zablokowany — zostaje klatka (poster)
    return () => {
      cancelAnimationFrame(klatka)
      v.removeEventListener("timeupdate", zatrzymaj)
    }
  }, [])

  return (
    <div className="glog-tlo" aria-hidden="true">
      <video ref={ref} className="glog-film" poster={KLATKA} muted playsInline preload="none" />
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
