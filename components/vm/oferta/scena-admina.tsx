"use client"

/**
 * Wspólne klocki scen z panelem organizatora (/o-aplikacji, rozdziały „Nowy mecz” i „Rezerwa i składki”)
 *
 * Co to jest: laptop z odtworzonym ekranem panelu admina (wirtualne 1120×700, skalowane do laptopa),
 *   kursor sterowany przewijaniem i liczenie postępu przypiętej sekcji.
 * Eksportuje: usePostep, okno, Klatka, ruchKursora, Zoom, ustawZoom, Kursor, Laptop, AppPasek, WierszMeczu, Inicjaly,
 *   SKLAD, REZERWA, piatki, dm, dlugo, MIESIACE.
 * Używany przez: components/vm/oferta/rozdzial-kreator.tsx, components/vm/oferta/rozdzial-mecz.tsx.
 * Uwagi:
 * - To odtworzenie, nie prawdziwe komponenty admina: prawdziwe trzymają stan w sobie i nie dałoby się ich
 *   „przewijać” w obie strony. Wygląd i napisy wzięte z app/admin/mecze/* (stan na 2026-12-16).
 * - Ruch kursora i fale kliknięć ustawiamy bezpośrednio w stylu (co klatkę), a React renderuje tylko
 *   zmiany stanu sceny (kilkadziesiąt na cały rozdział), żeby przewijanie nie przerysowywało drzewa.
 * - Pozycje celów kursora liczymy z offsetLeft/offsetTop, bo nie zależą od skalowania ani od animacji
 *   transform okna (getBoundingClientRect łapałby okno w połowie powiększania).
 * - Osoby są zmyślone (te same nazwiska co na koszulkach w scenie 3D).
 */
import { forwardRef, useEffect, useRef, type ReactNode, type RefObject } from "react"
import { EscoLogo } from "@/components/vm/esco-logo"

export const SKLAD = [
  "Tomasz Wrona", "Jakub Malinowski", "Paweł Pawlak", "Michał Mazur", "Łukasz Kowalczyk", "Adam Nowicki",
  "Anna Zielińska", "Piotr Lis", "Marek Wójcik", "Grzegorz Dudek", "Kamil Sikora", "Rafał Kur",
]
export const REZERWA = ["Ewa Pawłowska", "Bartek Kaczmarek"]
export const MIESIACE = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"]
const MIESIACE_D = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"]

/** Najbliższy piątek (0) i piątki od 3 tygodni później (1–4) — nowe mecze nie trafiają w święta grudniowe. */
export function piatki(dzis: Date): Date[] {
  const d = new Date(dzis)
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + (((5 - d.getDay() + 7) % 7) || 7))
  return [0, 21, 28, 35, 42].map((p) => {
    const x = new Date(d)
    x.setDate(d.getDate() + p)
    return x
  })
}
/** Stałe daty do pierwszego renderu (strona jest statyczna); po zamontowaniu podmieniamy na liczone od dziś. */
export const PIATKI_STARTOWE = piatki(new Date(2026, 11, 16))
export const dm = (d: Date) => `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}`
export const dlugo = (d: Date) => `pt, ${d.getDate()} ${MIESIACE_D[d.getMonth()]} ${d.getFullYear()}`

export const okno = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))
const gladko = (x: number) => x * x * (3 - 2 * x)

/** Postęp 0–1 przypiętej sekcji (od wejścia jej góry pod pasek do końca przypięcia). */
export function usePostep(ref: RefObject<HTMLElement | null>, naKlatke: (t: number) => void) {
  const cb = useRef(naKlatke)
  useEffect(() => {
    cb.current = naKlatke
  })
  useEffect(() => {
    let raf = 0
    const licz = () => {
      raf = 0
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const zakres = r.height - window.innerHeight
      cb.current(zakres > 0 ? Math.min(1, Math.max(0, -r.top / zakres)) : 0)
    }
    const zlec = () => {
      if (!raf) raf = requestAnimationFrame(licz)
    }
    licz()
    window.addEventListener("scroll", zlec, { passive: true })
    window.addEventListener("resize", zlec)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", zlec)
      window.removeEventListener("resize", zlec)
    }
  }, [ref])
}

/** Klatka kursora: [postęp, cel] — cel to data-c elementu w scenie albo punkt [x, y] w wirtualnych px. */
export type Klatka = [number, string | [number, number]]

function srodek(app: HTMLElement, cel: string | [number, number]): [number, number] {
  if (Array.isArray(cel)) return cel
  const el = app.querySelector<HTMLElement>(`[data-c="${cel}"]`)
  if (!el) return [560, 350]
  let x = 0
  let y = 0
  let e: HTMLElement | null = el
  while (e && e !== app) {
    x += e.offsetLeft
    y += e.offsetTop
    e = e.offsetParent as HTMLElement | null
  }
  return [x + Math.min(el.offsetWidth / 2, 70), y + el.offsetHeight / 2]
}

export function ruchKursora(kursor: HTMLElement, app: HTMLElement, klatki: Klatka[], kliki: number[], t: number, widac: number) {
  let i = 0
  while (i < klatki.length - 2 && t >= klatki[i + 1][0]) i++
  const [t0, c0] = klatki[i]
  const [t1, c1] = klatki[i + 1]
  const e = gladko(okno(t, t0, t1))
  const a = srodek(app, c0)
  const b = srodek(app, c1)
  kursor.style.transform = `translate3d(${a[0] + (b[0] - a[0]) * e}px, ${a[1] + (b[1] - a[1]) * e}px, 0)`
  kursor.style.opacity = String(widac)
  let k = -1
  for (const tk of kliki) {
    const d = (t - tk) / 0.016
    if (d >= 0 && d <= 1) k = d
  }
  kursor.style.setProperty("--fs", k < 0 ? "0.3" : String(0.3 + k * 1.1))
  kursor.style.setProperty("--fo", k < 0 ? "0" : String((1 - k) * 0.9))
  kursor.style.setProperty("--wcisk", k >= 0 && k < 0.35 ? "0.86" : "1")
}

export const Kursor = forwardRef<HTMLDivElement>(function Kursor(_, ref) {
  return (
    <div className="of-kursor" ref={ref} style={{ opacity: 0 }}>
      <span className="of-kursor-fala" />
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 2.5v17.2l4.6-4.3 3 6.6 3-1.4-3-6.4 6.3-.4z" fill="#0E1433" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    </div>
  )
})

/** Najazd „kamery” na fragment ekranu (jak w nagraniach produktów): [postęp, powiększenie, x, y] w wirtualnych px. */
export type Zoom = [number, number, number, number]
export function ustawZoom(app: HTMLElement, klatki: Zoom[], t: number) {
  let i = 0
  while (i < klatki.length - 2 && t >= klatki[i + 1][0]) i++
  const a = klatki[i]
  const b = klatki[i + 1]
  const e = gladko(okno(t, a[0], b[0]))
  app.style.setProperty("--z", (a[1] + (b[1] - a[1]) * e).toFixed(4))
  app.style.setProperty("--zx", (a[2] + (b[2] - a[2]) * e).toFixed(1))
  app.style.setProperty("--zy", (a[3] + (b[3] - a[3]) * e).toFixed(1))
}

/** Laptop z ekranem 16:10; zawartość rysujemy w wirtualnych 1120×700 i skalujemy przez --s. */
export function Laptop({ children, nad }: { children: ReactNode; nad?: ReactNode }) {
  const ekran = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ekran.current
    if (!el) return
    const ustaw = () => el.style.setProperty("--s", String(el.clientWidth / 1120))
    ustaw()
    const ro = new ResizeObserver(ustaw)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div className="of-laptop">
      {nad}
      <div className="of-laptop-ramka">
        <div className="of-laptop-ekran" ref={ekran}>{children}</div>
      </div>
      <div className="of-laptop-podstawa" />
    </div>
  )
}

export function AppPasek() {
  return (
    <div className="of-app-pasek">
      <span className="of-app-logo"><span className="of-app-esco"><EscoLogo /></span><i>VOLLEY<b>MANAGER</b></i></span>
      <span className="of-app-nav">
        <span>Pulpit</span><span className="jest">Mecze</span><span>Zawodnicy</span><span>Ogłoszenia</span><span>Finanse</span><span>Sezon</span>
      </span>
      <span className="of-app-prawo">
        <span className="of-app-tryb"><span>Zawodnik</span><span className="jest">Admin</span></span>
        <span className="of-app-av">JM</span>
      </span>
    </div>
  )
}

export function Inicjaly({ nazwa }: { nazwa: string }) {
  const [a = "", b = ""] = nazwa.split(" ")
  return <span className="of-app-ini">{a[0]}{b[0]}</span>
}

export function WierszMeczu({ d, opis, ile, wyb, className }: { d: Date; opis: string; ile: string; wyb?: boolean; className?: string }) {
  return (
    <div className={`of-app-mecz${wyb ? " wyb" : ""}${className ? " " + className : ""}`}>
      <span className="of-app-mecz-d"><b>{d.getDate()}</b><span>pt</span></span>
      <span className="of-app-mecz-t"><b>Trening siatkówki</b><span>19:00–21:00 · Hala ESCO</span><em>{opis}</em></span>
      <span className="of-app-mecz-ile">{ile}</span>
    </div>
  )
}
