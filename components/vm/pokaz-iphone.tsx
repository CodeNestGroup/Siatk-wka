"use client"

/**
 * PokazIphone — animowany pokaz, jak dodać appkę do ekranu głównego iPhone'a
 *
 * Co to jest: rysowany telefon, na którym palec stuka kolejne miejsca, a nad nim opis bieżącego kroku.
 * Robi: po otwarciu sam przechodzi 6 kroków i zatrzymuje się na ostatnim. Można go zatrzymać, cofnąć
 * i obejrzeć jeszcze raz. Przy ograniczonym ruchu w systemie nie rusza sam, kroki zmienia się przyciskami.
 * Eksportuje: PokazIphone.
 * Używany przez: components/vm/instalacja-appki.tsx (przycisk „iPhone” na logowaniu i po rejestracji).
 * Uwagi: animacja zamiast filmu, bo jest ostra na każdym ekranie, nic nie waży i po zmianie iOS wystarczy
 * poprawić tekst. Układ i nazwy przepisane z Safari w iOS 27.3. Strona nie może dodać się sama: Safari nie
 * ma do tego API, a arkusz otwarty przez navigator.share() nie zawiera „Do ekranu głównego” (sprawdzone).
 * Miejsca stuknięć (CEL) są w pikselach ekranu 250×384. Po zmianie układu w CSS trzeba je poprawić.
 * Style: .pi-* w app/nowy-wyglad.css.
 */

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import {
  Bell, Bookmark, BookOpen, ChevronDown, ChevronLeft, ChevronRight, Copy, Glasses, Pause, Play, RotateCcw, RotateCw,
  Share, SquarePlus, Star, TextAlignStart, TextSearch, X, ZoomIn,
} from "lucide-react"

const CZAS_KROKU_MS = 4500

const KROKI = [
  { tytul: "Stuknij menu w pasku adresu", opis: "Jest na dole. W starszym iOS to trzy kropki albo od razu ikona „Udostępnij”." },
  { tytul: "Wybierz „Udostępnij”", opis: "To kwadrat ze strzałką w górę." },
  { tytul: "Stuknij „Pokaż więcej”", opis: "Jeśli od razu widzisz „Do ekranu głównego”, pomiń ten krok." },
  { tytul: "Wybierz „Do ekranu głównego”", opis: "Jeśli go nie widać, przewiń listę w dół." },
  { tytul: "Stuknij „Dodaj”", opis: "Zostaw włączone „Otwórz jako aplikację www”." },
  { tytul: "Gotowe, otwórz appkę", opis: "Ikona jest na ekranie głównym. Zaloguj się jeszcze raz, potem Cię zapamięta." },
]
const OSTATNI = KROKI.length - 1
// Świeżo założone konto czeka na akceptację, więc „zaloguj się jeszcze raz” wprowadzałoby w błąd.
const OPIS_PO_REJESTRACJI = "Zalogujesz się w niej, gdy administrator zatwierdzi konto."

// Gdzie stuka palec w danym kroku. Na listach przy prawej krawędzi, żeby nie zasłaniał nazwy.
const CEL: [number, number][] = [[69, 354], [180, 183], [207, 309], [214, 281], [217, 59], [98, 141]]

function Warstwa({ on, klasa, children }: { on: boolean; klasa: string; children: ReactNode }) {
  return <div className={`pi-w ${klasa}${on ? " on" : ""}`}>{children}</div>
}

function Naglowek() {
  return (
    <div className="pi-nag">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" />
      <span><b>ESCO VolleyManager</b><small>esco-volleymanager.vercel.app</small></span>
    </div>
  )
}

function Skroty({ cel }: { cel?: boolean }) {
  return (
    <div className="pi-skr">
      <span><i><Copy /></i>Kopiuj</span>
      <span><i><Bookmark /></i>Dodaj do Zakładki</span>
      <span><i><Glasses /></i>Do listy Czytelnia</span>
      <span><i className={cel ? "pi-cel" : undefined}><ChevronDown style={cel ? undefined : { transform: "rotate(180deg)" }} /></i>{cel ? "Pokaż więcej" : "Pokaż mniej"}</span>
    </div>
  )
}

export function PokazIphone({ poRejestracji = false }: { poRejestracji?: boolean }) {
  const [krok, setKrok] = useState(0)
  // Montuje się dopiero po stuknięciu „iPhone”, więc window na pewno istnieje.
  const [gra, setGra] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  const ref = useRef<HTMLDivElement>(null)

  // Pokaz otwiera się pod przyciskiem, zwykle poza ekranem telefonu, więc sami do niego przewijamy.
  useEffect(() => {
    const spokojnie = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ref.current?.scrollIntoView({ block: "nearest", behavior: spokojnie ? "auto" : "smooth" })
  }, [])

  useEffect(() => {
    if (!gra) return
    const t = window.setTimeout(() => (krok < OSTATNI ? setKrok(krok + 1) : setGra(false)), CZAS_KROKU_MS)
    return () => window.clearTimeout(t)
  }, [gra, krok])

  const idz = (k: number) => {
    setGra(false)
    setKrok(k)
  }
  const koniec = krok === OSTATNI && !gra
  const [x, y] = CEL[krok]

  return (
    <div id="inst2-ios" ref={ref} className="pi" role="group" aria-label="Jak dodać appkę do ekranu głównego iPhone'a">
      {/* W czasie odtwarzania czytnik ekranu nie czyta każdej zmiany, bo przerywałby sam sobie. */}
      <div className="pi-opis" aria-live={gra ? "off" : "polite"}>
        <span className="inst2-nr"><span className="sr">Krok </span>{krok + 1}</span>
        <p><b>{KROKI[krok].tytul}</b>{poRejestracji && krok === OSTATNI ? OPIS_PO_REJESTRACJI : KROKI[krok].opis}</p>
      </div>

      <div className="pi-tel" aria-hidden="true">
        <div className="pi-ekran">
          <div className="pi-strona">
            <div className="pi-karta"><b>ESCO</b><span>Witaj ponownie.</span><i /><i /><em>Zaloguj się</em></div>
          </div>
          <Warstwa on={krok === 0} klasa="pi-pasek">
            <span className="pi-kolo"><ChevronLeft /></span>
            <span className="pi-adres"><i className="pi-cel"><TextAlignStart /></i><small>esco-volleymanager…</small><RotateCw /></span>
            <span className="pi-kolo"><Copy /></span>
          </Warstwa>
          <Warstwa on={krok === 1} klasa="pi-menu">
            <span className="pi-cel"><Share />Udostępnij</span>
            <span><Bookmark />Dodaj do Zakładki</span>
            <span><BookOpen />Dodaj zakładkę do…</span>
            <hr />
            <span><TextSearch />Znajdź na stronie</span>
            <span><ZoomIn />Zoom strony</span>
            <span><Bell />Powiadamiaj mnie</span>
          </Warstwa>
          <Warstwa on={krok === 2} klasa="pi-ark">
            <Naglowek />
            <div className="pi-apki"><i /><i /><i /><i /></div>
            <Skroty cel />
          </Warstwa>
          <Warstwa on={krok === 3} klasa="pi-ark pi-pelny">
            <Naglowek />
            <Skroty />
            <div className="pi-lista">
              <span><BookOpen />Dodaj zakładkę do…</span>
              <span><Star />Dodaj do ulubionych</span>
              <span><TextSearch />Znajdź na stronie</span>
              <span className="pi-cel"><SquarePlus />Do ekranu głównego</span>
            </div>
          </Warstwa>
          <Warstwa on={krok === 4} klasa="pi-ark pi-pelny pi-dodaj">
            <div className="pi-gora"><i><X /></i><b>Do ekranu głównego</b><em className="pi-cel">Dodaj</em></div>
            <div className="pi-nazwa">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/icon-192.png" alt="" />
              <span>VolleyManager<small>https://esco-volleyman…</small></span>
            </div>
            <div className="pi-wl">Otwórz jako aplikację www<i /></div>
          </Warstwa>
          <Warstwa on={krok === 5} klasa="pi-dom">
            <i /><i /><i /><i /><i />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span><img className="pi-cel" src="/icons/icon-192.png" alt="" />VolleyManager</span>
          </Warstwa>
          {/* key: palec zaczyna swój ruch od nowa w każdym kroku */}
          <span key={krok} className="pi-palec" style={{ left: x, top: y } as CSSProperties} />
        </div>
      </div>

      <div className="pi-ster">
        <button type="button" onClick={() => idz(krok - 1)} disabled={krok === 0}><ChevronLeft className="i" aria-hidden="true" />Wstecz</button>
        <button
          type="button"
          onClick={() => {
            if (koniec) setKrok(0)
            setGra(!gra)
          }}
        >
          {gra ? <Pause className="i" aria-hidden="true" /> : koniec ? <RotateCcw className="i" aria-hidden="true" /> : <Play className="i" aria-hidden="true" />}
          {gra ? "Zatrzymaj" : koniec ? "Od nowa" : "Odtwórz"}
        </button>
        <button type="button" onClick={() => idz(krok + 1)} disabled={krok === OSTATNI}>Dalej<ChevronRight className="i" aria-hidden="true" /></button>
      </div>
      <p className="pi-uw">Link z Messengera otwórz najpierw w Safari.</p>
    </div>
  )
}
