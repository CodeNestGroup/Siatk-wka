"use client"

/**
 * PokazIphone — pokaz na cały ekran, jak dodać appkę do ekranu głównego iPhone'a
 *
 * Co to jest: rysowany telefon w prawdziwych proporcjach, na którym palec stuka kolejne miejsca.
 * Nad telefonem jedno krótkie zdanie na krok.
 * Robi: leci w pętli. Stuknięcie w telefon zatrzymuje i wznawia, X, Esc albo stuknięcie obok zamyka.
 * W przeglądarce Messengera, Facebooka i Instagrama dopowiada, że trzeba przejść do Safari, bo tam
 * nie ma „Do ekranu głównego”.
 * Eksportuje: PokazIphone ({ naKomputerze, zamknij }).
 * Używany przez: components/vm/instalacja-appki.tsx (logowanie, koniec rejestracji, ustawienia).
 * Uwagi: animacja zamiast filmu, bo jest ostra na każdym ekranie, nic nie waży i po zmianie iOS wystarczy
 * poprawić rysunek. Układ i nazwy przepisane z Safari w iOS 27.3. Strona nie może dodać się sama: Safari nie
 * ma do tego API, a arkusz otwarty przez navigator.share() nie zawiera „Do ekranu głównego” (sprawdzone).
 * Telefon jest rysowany w pikselach 264×556, a `zoom` dopasowuje go do okna.
 * Style: .pi-* w app/nowy-wyglad.css.
 */

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import {
  BatteryFull, Bell, Bookmark, BookOpen, Calendar, Camera, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, CloudSun,
  Compass, Copy, Ellipsis, EyeOff, Glasses, Image as Zdjecie, Mail, Map, MessageCircle, Music, NotebookText, PanelsTopLeft, Pause,
  PencilLine, Phone, Printer, RotateCw, Share, SquarePlus, Star, TextAlignStart, TextSearch, Wifi, X, ZoomIn, type LucideIcon,
} from "lucide-react"
import { EscoLogo } from "@/components/vm/esco-logo"
import { useWstecz } from "@/components/vm/use-wstecz"

const CZAS_KROKU_MS = 3800
const TELEFON = { szer: 264, wys: 556 }

const KROKI = [
  "Stuknij menu w pasku adresu",
  "Wybierz „Udostępnij”",
  "Stuknij „Pokaż więcej”",
  "Wybierz „Do ekranu głównego”",
  "Stuknij „Dodaj”",
  "Gotowe",
]

const KLAWISZE = ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
const APKI: [LucideIcon, string, string][] = [
  [MessageCircle, "#34C759", "Wiadomości"], [Mail, "#1E8BFF", "Mail"], [NotebookText, "#F2B705", "Notatki"], [Ellipsis, "#8E8E93", "Więcej"],
]
const DOM: [LucideIcon, string, string][] = [
  [Calendar, "#E5483D", "Kalendarz"], [Zdjecie, "#B0578D", "Zdjęcia"], [Camera, "#6B6B70", "Aparat"], [Clock, "#1C1C1E", "Zegar"],
  [CloudSun, "#3A8DDE", "Pogoda"], [Map, "#3FA65A", "Mapy"], [NotebookText, "#E0A800", "Notatki"],
]
const DOK: [LucideIcon, string][] = [[Phone, "#34C759"], [Compass, "#1E8BFF"], [MessageCircle, "#34C759"], [Music, "#E8425A"]]

function Warstwa({ on, klasa, children }: { on: boolean; klasa: string; children: ReactNode }) {
  return <div className={`pi-w ${klasa}${on ? " on" : ""}`}>{children}</div>
}

/** Ślad palca. Siedzi w elemencie, który trzeba stuknąć, więc zawsze w niego trafia. */
const Palec = ({ zPrawej }: { zPrawej?: boolean }) => <s className={`pi-palec${zPrawej ? " pr" : ""}`} />

function Arkusz({ pelny }: { pelny?: boolean }) {
  return (
    <>
      <div className="pi-nag">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" />
        <span>ESCO VolleyManager<small>esco-volleymanager.vercel.app</small></span>
      </div>
      <div className="pi-rzad pi-apki">
        {APKI.map(([Ikona, tlo, nazwa]) => <span key={nazwa}><i style={{ background: tlo }}><Ikona /></i>{nazwa}</span>)}
      </div>
      <div className="pi-rzad">
        <span><i><Copy /></i>Kopiuj</span>
        <span><i><Bookmark /></i>Dodaj do Zakładki</span>
        <span><i><Glasses /></i>Do listy Czytelnia</span>
        {pelny ? <span><i><ChevronUp /></i>Pokaż mniej</span> : <span><i className="pi-cel"><ChevronDown /><Palec /></i>Pokaż więcej</span>}
      </div>
    </>
  )
}

export function PokazIphone({ naKomputerze = false, zamknij }: { naKomputerze?: boolean; zamknij: () => void }) {
  const [krok, setKrok] = useState(0)
  const [gra, setGra] = useState(true)
  const [skala, setSkala] = useState(1)
  const okno = useRef<HTMLDialogElement>(null)
  const scena = useRef<HTMLDivElement>(null)
  // Montuje się dopiero po stuknięciu, więc navigator na pewno istnieje.
  const [wKomunikatorze] = useState(() => /FBAN|FBAV|FB_IAB|Messenger|Instagram/i.test(navigator.userAgent))

  useWstecz(true, zamknij)

  useLayoutEffect(() => {
    const d = okno.current
    const s = scena.current
    if (!d || !s) return
    d.showModal()
    d.focus() // inaczej Safari zaznacza ramką przycisk X zaraz po otwarciu
    const dopasuj = () => setSkala(Math.max(0.6, Math.min(1.35, s.clientHeight / TELEFON.wys, s.clientWidth / TELEFON.szer)))
    dopasuj()
    const ro = new ResizeObserver(dopasuj)
    ro.observe(s)
    // Bez tego strona pod spodem przewijała się razem z palcem.
    const html = document.documentElement
    const przed = html.style.overflow
    html.style.overflow = "hidden"
    return () => {
      ro.disconnect()
      html.style.overflow = przed
      d.close()
    }
  }, [])

  useEffect(() => {
    if (!gra) return
    const t = window.setTimeout(() => setKrok((krok + 1) % KROKI.length), CZAS_KROKU_MS)
    return () => window.clearTimeout(t)
  }, [gra, krok])

  return (
    <dialog
      ref={okno}
      className="pi"
      tabIndex={-1}
      aria-label="Jak dodać appkę do ekranu głównego iPhone'a"
      onCancel={(e) => { e.preventDefault(); zamknij() }}
      onClick={(e) => { if (!(e.target as Element).closest("button")) zamknij() }}
    >
      <button type="button" className="pi-x" aria-label="Zamknij" onClick={zamknij}><X aria-hidden="true" /></button>
      {/* Czytnik ekranu dostaje całą listę naraz, bo zmieniający się co chwilę napis byłby nie do wysłuchania. */}
      <ol className="sr">{KROKI.map((k) => <li key={k}>{k}</li>)}</ol>
      <p key={krok} className="pi-opis" aria-hidden="true">{KROKI[krok]}</p>
      {wKomunikatorze ? <p className="pi-uw">Najpierw otwórz tę stronę w Safari.</p> : null}
      {naKomputerze ? <p className="pi-uw">Zrób to na telefonie: na iPhonie w Safari, na Androidzie w Chrome.</p> : null}

      <div ref={scena} className="pi-scena">
        <button type="button" className="pi-tel" style={{ zoom: skala }} aria-label={gra ? "Zatrzymaj pokaz" : "Wznów pokaz"} onClick={() => setGra(!gra)}>
          <span className={`pi-ekran${gra ? "" : " stop"}`} aria-hidden="true">
            <div className={`pi-stan${krok === 5 ? " jasny" : ""}`}><b>9:41</b><Wifi /><BatteryFull /></div>
            {/* Ekran logowania w miniaturze, w ciemnym motywie. Ma wyglądać jak app/logowanie/page.tsx. */}
            <div className="pi-karta">
              <i />
              <div className="pi-logo"><EscoLogo /></div>
              <strong>Gramy?</strong>
              <span>E-mail</span>
              <span>Hasło</span>
              <em>Zaloguj się</em>
            </div>
            <Warstwa on={krok === 0} klasa="pi-pasek">
              <span className="pi-kolo"><ChevronLeft /></span>
              <span className="pi-adres"><i className="pi-cel"><TextAlignStart /><Palec /></i><small>esco-volleymanager.ver…</small><RotateCw /></span>
              <span className="pi-kolo"><Copy /></span>
            </Warstwa>
            <Warstwa on={krok === 1} klasa="pi-menu">
              <span className="pi-cel"><Share />Udostępnij<Palec zPrawej /></span>
              <span><Bookmark />Dodaj do Zakładki</span>
              <span><BookOpen />Dodaj zakładkę do…</span>
              <hr />
              <span><TextSearch />Znajdź na stronie</span>
              <span><ZoomIn />Zoom strony</span>
              <span><Bell />Powiadamiaj mnie</span>
              <span><EyeOff />Ukryj rozpraszające…</span>
              <hr />
              <span><PanelsTopLeft />Czynności w kartach<ChevronRight /></span>
            </Warstwa>
            <Warstwa on={krok === 2} klasa="pi-ark"><Arkusz /></Warstwa>
            <Warstwa on={krok === 3} klasa="pi-ark pi-pelny">
              <Arkusz pelny />
              <div className="pi-lista">
                <span><BookOpen />Dodaj zakładkę do…</span>
                <span><Star />Dodaj do ulubionych</span>
                <span><TextSearch />Znajdź na stronie</span>
                <span className="pi-cel"><SquarePlus />Do ekranu głównego<Palec zPrawej /></span>
              </div>
              <div className="pi-lista">
                <span><PencilLine />Oznaczenia</span>
                <span><Printer />Drukuj</span>
              </div>
            </Warstwa>
            <Warstwa on={krok === 4} klasa="pi-ark pi-pelny pi-dodaj">
              <div className="pi-gora"><i><X /></i><b>Do ekranu głównego</b><em className="pi-cel">Dodaj<Palec /></em></div>
              <div className="pi-nazwa">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icons/icon-192.png" alt="" />
                <span>VolleyManager<small>https://esco-volleymanag…</small></span>
              </div>
              <div className="pi-wl">Otwórz jako aplikację www<i /></div>
              <div className="pi-klaw">{KLAWISZE.map((r) => <div key={r}>{[...r].map((z) => <i key={z}>{z}</i>)}</div>)}<div><i>123</i><i className="sp" /><i>↵</i></div></div>
            </Warstwa>
            <Warstwa on={krok === 5} klasa="pi-dom">
              {DOM.map(([Ikona, tlo, nazwa]) => <span key={nazwa}><i style={{ background: tlo }}><Ikona /></i>{nazwa}</span>)}
              <span className="pi-nowa">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icons/icon-192.png" alt="" />VolleyManager
              </span>
              <div className="pi-dok">{DOK.map(([Ikona, tlo], n) => <i key={n} style={{ background: tlo }}><Ikona /></i>)}</div>
            </Warstwa>
            {gra ? null : <span className="pi-stop"><Pause /></span>}
          </span>
        </button>
      </div>
    </dialog>
  )
}
