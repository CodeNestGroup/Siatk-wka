"use client"

/**
 * Bazowe komponenty nowego wyglądu
 *
 * Co to jest: komponenty React dla elementów, które mają więcej niż samą klasę CSS
 * (zachowanie, dostępność, powtarzalny układ). Proste elementy — karta, przycisk drugorzędny,
 * chip, odznaka statusu — to po prostu klasy z app/nowy-wyglad.css (`card`, `b2`, `chip`, `bd bd-in`…).
 * Eksportuje: zamknijPoAnimacji, TrescZapisano, slowoZapisu, klasaZapisu, Awatar, PrzyciskGlowny, Przelacznik, Segmenty, Okno, tabWOknie, usePowrotFokusu,
 * ToastProvider, useToast, useBlokadaPrzewijania.
 * Używany przez: components/vm/app-shell.tsx, nowe ekrany.
 * Uwagi: komponenty działają tylko wewnątrz elementu z klasą `vm` (daje go AppShell), bo tam
 * są zdefiniowane tokeny. Okno przenosi fokus na przycisk zamknięcia i zamyka się klawiszem Esc,
 * tak jak okna w prototypie, a na telefonie także gestem „wstecz”. ToastProvider jest na każdym ekranie, więc
 * to on pilnuje, żeby okna i dymki mieściły się nad klawiaturą telefonu (zmiescNadKlawiatura).
 */
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from "react"
import { ArrowRight, Check, CircleCheck, Info, X, type LucideIcon } from "lucide-react"
import { inicjaly } from "./use-sesja"
import { useWstecz } from "./use-wstecz"

/**
 * Treść przycisku zapisu tuż po udanym zapisie albo wypisie. Zapis: zielony, rysowany ptaszek (.tgl-ok).
 * Wypis: szary, strzałka wychodzi przez drzwi (.tgl-wyp) — z tym samym ptaszkiem wyglądał jak zapis.
 * Potwierdzenie ma być na przycisku, który ktoś właśnie kliknął — sam dymek na dole łatwo przeoczyć.
 */
export const klasaZapisu = (z: { wypis?: boolean }) => (z.wypis ? "tgl-ok tgl-wyp" : "tgl-ok")
export const slowoZapisu = (z: { rezerwa: boolean; wypis?: boolean }) => (z.wypis ? "Wypisano" : z.rezerwa ? "Na rezerwie" : "Zapisano")

export function TrescZapisano({ zapis }: { zapis: { rezerwa: boolean; wypis?: boolean } }) {
  return <>{zapis.wypis ? (
    <svg className="i i18 tgl-drzwi" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path className="tgl-strz" d="M9 12h12M16 7l5 5-5 5" />
    </svg>
  ) : <Check className="i i18 tgl-chk" strokeWidth={3} aria-hidden="true" />}<span>{slowoZapisu(zapis)}</span></>
}

// ───────── Blokada przewijania strony pod oknem/nakładką ─────────

// Licznik zamiast flagi: gdy otwarte są naraz np. wyszukiwarka i okno, zamknięcie jednego
// nie może odblokować przewijania pod drugim.
let blokady = 0

export function useBlokadaPrzewijania(aktywna: boolean) {
  useEffect(() => {
    if (!aktywna) return
    blokady += 1
    document.documentElement.style.overflow = "hidden"
    return () => {
      blokady -= 1
      if (blokady <= 0) {
        blokady = 0
        document.documentElement.style.overflow = ""
      }
    }
  }, [aktywna])
}

// ───────── Klawiatura telefonu ─────────

let wysokoscNadKlawiatura = 0

/**
 * Klawiatura telefonu zasłania dół strony, ale jej nie zmniejsza: „Zapisz” w oknie był pod klawiaturą i nie dało się do niego
 * przewinąć, a dymek „Numer telefonu musi mieć…” wyskakiwał pod nią. Podajemy w CSS, ile miejsca zabrała na dole (--klaw)
 * i o ile telefon sam przesunął ekran (--klaw-gora). Pole w oknie trafia na środek, żeby było widać też sąsiednie pola i przyciski.
 */
function zmiescNadKlawiatura() {
  const widok = window.visualViewport, styl = document.documentElement.style, pole = document.activeElement
  // Widoczny obszar zmniejsza też powiększenie strony palcami, a Safari w telefonie obróconym poziomo odejmuje swój pasek,
  // choć klawiatury nie ma. Poziomo z klawiaturą zostaje kilka wierszy: okno się tam nie zmieści, więc telefon sam pokazuje pole.
  if (!widok || !pole?.matches("input, textarea") || widok.scale > 1.01 || window.innerHeight - widok.height < 100 || widok.height < 240) {
    styl.removeProperty("--klaw")
    styl.removeProperty("--klaw-gora")
    wysokoscNadKlawiatura = 0
    return
  }
  styl.setProperty("--klaw", `${Math.max(0, Math.round(window.innerHeight - widok.height - widok.offsetTop))}px`)
  styl.setProperty("--klaw-gora", `${Math.round(widok.offsetTop)}px`)
  if (widok.height === wysokoscNadKlawiatura) return
  wysokoscNadKlawiatura = widok.height
  if (pole.closest(".dlg")) pole.scrollIntoView({ block: "center" })
}

function useKlawiaturaTelefonu() {
  useEffect(() => {
    const widok = window.visualViewport
    if (!widok) return
    let czeka: ReturnType<typeof setTimeout> | undefined
    // iPhone najpierw zmniejsza widok, a chwilę później sam przesuwa ekran do pola i cofa nasze przewinięcie. Czekamy, aż skończy.
    const poRuchu = () => { clearTimeout(czeka); czeka = setTimeout(zmiescNadKlawiatura, 150) }
    widok.addEventListener("resize", poRuchu)
    widok.addEventListener("scroll", poRuchu)
    return () => {
      clearTimeout(czeka)
      widok.removeEventListener("resize", poRuchu)
      widok.removeEventListener("scroll", poRuchu)
    }
  }, [])
}

// ───────── Awatar ─────────

export function Awatar({ nazwa, zdjecie, rozmiar = "md" }: { nazwa: string; zdjecie?: string | null; rozmiar?: "sm" | "md" | "lg" }) {
  return (
    <span className={`av ${rozmiar === "md" ? "" : rozmiar}`}>
      {zdjecie ? <img className="avp" src={zdjecie} alt="" /> : null}
      <span className="avi">{inicjaly(nazwa)}</span>
    </span>
  )
}

// ───────── Przycisk główny (niebieski z żółtą „studzienką” na ikonę) ─────────

export function PrzyciskGlowny({ children, ikona: Ikona = ArrowRight, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { ikona?: LucideIcon }) {
  return (
    <button type="button" className={`b1 ${className ?? ""}`} {...props}>
      {children}
      <span className="bw">
        <Ikona className="i" aria-hidden="true" />
      </span>
    </button>
  )
}

// ───────── Przełącznik (wiersz z opisem i suwakiem) ─────────

export function Przelacznik({ wlaczony, onZmiana, etykieta, opis, gornaLinia = false }: { wlaczony: boolean; onZmiana: (v: boolean) => void; etykieta: string; opis?: string; gornaLinia?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={wlaczony} className="swr" style={gornaLinia ? { borderTop: "1px solid var(--ln)" } : undefined} onClick={() => onZmiana(!wlaczony)}>
      <span>
        <span style={{ display: "block" }}>{etykieta}</span>
        {opis ? <span className="mut3" style={{ fontSize: 13 }}>{opis}</span> : null}
      </span>
      <span className={`sw ${wlaczony ? "on" : ""}`} aria-hidden="true" />
    </button>
  )
}

// ───────── Segmenty (wybór jednej z kilku opcji) ─────────

export function Segmenty<T extends string>({ opcje, wartosc, onZmiana, etykieta }: { opcje: { id: T; l: string }[]; wartosc: T; onZmiana: (v: T) => void; etykieta: string }) {
  return (
    <div role="group" aria-label={etykieta} className="seg">
      {opcje.map((o) => (
        <button key={o.id} type="button" className={`sg ${o.id === wartosc ? "on" : ""}`} aria-pressed={o.id === wartosc} onClick={() => onZmiana(o.id)}>
          {o.l}
        </button>
      ))}
    </div>
  )
}

// ───────── Okno dialogowe ─────────

/** Tab krąży w oknie. Bez tego wychodził na stronę (albo okno) pod spodem i dało się tam klikać. */
export function tabWOknie(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== "Tab") return
  const pola = [...e.currentTarget.querySelectorAll<HTMLElement>(":is(a[href],button,input,select,textarea,[tabindex])")]
    .filter((el) => el.tabIndex >= 0 && !el.matches(":disabled") && el.getClientRects().length > 0)
  const kraniec = e.shiftKey ? pola[0] : pola[pola.length - 1]
  if (document.activeElement !== kraniec && document.activeElement !== e.currentTarget.querySelector(".dlg")) return
  e.preventDefault()
  ;(e.shiftKey ? pola[pola.length - 1] : pola[0])?.focus()
}

/**
 * Po zamknięciu okna fokus wraca na przycisk, który je otworzył. Zapamiętujemy go już przy renderze, bo autoFocus
 * w oknie przenosi fokus, zanim ruszą efekty.
 */
export function usePowrotFokusu(otwarte = true) {
  const skad = useRef<HTMLElement | null>(null)
  const bylo = useRef(false)
  if (otwarte && !bylo.current && typeof document !== "undefined") skad.current = document.activeElement as HTMLElement | null
  bylo.current = otwarte
  useEffect(() => {
    if (!otwarte) return
    // Tylko gdy fokus zginął razem z oknem. Mogło go już przejąć okno, które otwiera się na miejscu tego.
    return () => { setTimeout(() => { if (document.activeElement === document.body) skad.current?.focus({ preventScroll: true }) }) }
  }, [otwarte])
}

export function Okno({ otwarte, onZamknij, tytul, children, szerokosc = 600 }: { otwarte: boolean; onZamknij: () => void; tytul: string; children: ReactNode; szerokosc?: number }) {
  usePowrotFokusu(otwarte)
  const zamknij = useRef<HTMLButtonElement>(null)
  const idTytulu = `okno-${useId().replace(/:/g, "")}`
  useBlokadaPrzewijania(otwarte)
  useWstecz(otwarte, onZamknij)

  useEffect(() => {
    if (!otwarte) return
    const t = setTimeout(() => zamknij.current?.focus({ preventScroll: true }), 40)
    return () => clearTimeout(t)
  }, [otwarte])

  function naKlawisz(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") { e.stopPropagation(); onZamknij(); return }
    tabWOknie(e)
  }

  if (!otwarte) return null
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-labelledby={idTytulu} onKeyDown={naKlawisz}>
      <button type="button" className="ovb" aria-label="Zamknij okno" tabIndex={-1} onClick={onZamknij} />
      {/* tabIndex: po kliknięciu w tekst fokus zostaje w oknie, więc Esc i Tab dalej działają. */}
      <section className="dlg" tabIndex={-1} style={{ width: `min(${szerokosc}px, 100%)`, outline: "none" }}>
        <button ref={zamknij} type="button" className="xb xbc" onClick={onZamknij} aria-label="Zamknij okno (Esc)" title="Zamknij (Esc)">
          <X className="i i24" aria-hidden="true" />
        </button>
        <h2 id={idTytulu} className="hh dlgh" style={{ fontSize: 28 }}>{tytul}</h2>
        <div style={{ marginTop: 20 }}>{children}</div>
      </section>
    </div>
  )
}

// ───────── Toast (komunikat na dole ekranu, z opcjonalnym „Cofnij”) ─────────

type RodzajToastu = "ok" | "info" | "err"
type Toast = { id: number; rodzaj: RodzajToastu; tekst: string; czas: number; cofnij?: () => void; akcja?: { etykieta: string; wykonaj: () => void } }
type PokazToast = (rodzaj: RodzajToastu, tekst: string, opcje?: { cofnij?: () => void; akcja?: Toast["akcja"] }) => void

const ToastKontekst = createContext<PokazToast>(() => {})

export function useToast() {
  return useContext(ToastKontekst)
}

// Wyjście działa również wtedy, gdy animacja wejścia już się zakończyła.
export function zamknijPoAnimacji(el: HTMLElement | null, koniec: () => void) {
  if (el?.inert) return
  if (el) el.inert = true
  if (!el?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    koniec()
    return
  }
  // Osobne translate zachowuje centrowanie dymku przez transform.
  const ruch = el.animate(
    [{ opacity: getComputedStyle(el).opacity, translate: "0 0" }, { opacity: 0, translate: "0 10px" }],
    { duration: 180, easing: "ease-in", fill: "forwards" },
  )
  // Anulowanie animacji też kończy zamykanie.
  void ruch.finished.then(koniec, koniec)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  useKlawiaturaTelefonu()
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const dymek = useRef<HTMLDivElement>(null)
  const numer = useRef(0)
  const schowaj = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    const id = numer.current
    zamknijPoAnimacji(dymek.current, () => setToast((t) => t?.id === id ? null : t))
  }, [])

  const pokaz = useCallback<PokazToast>((rodzaj, tekst, opcje) => {
    if (timer.current) clearTimeout(timer.current)
    const czas = rodzaj === "err" || opcje?.cofnij || opcje?.akcja ? 12000 : 6000
    setToast({ id: ++numer.current, rodzaj, tekst, czas, cofnij: opcje?.cofnij, akcja: opcje?.akcja })
    // Błąd wisi dłużej (12 s), żeby dało się go przeczytać, ale też znika sam — wcześniej
    // zostawał na stałe (np. „Mecz jest już rozliczony”) i zasłaniał ekran.
    // Toast z „Cofnij”/akcją też 12 s — po 6 s ludzie nie zdążali cofnąć przypadkowego zapisu/wypisu.
    timer.current = setTimeout(schowaj, czas)
  }, [schowaj])

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  // Kolory ikony jak w prototypie: toast ma odwrócone tło, więc w jasnym motywie ikona jest jasnozielona.
  const kolor = toast?.rodzaj === "ok" ? "var(--vmt-ok)" : toast?.rodzaj === "err" ? "var(--vmt-err)" : "var(--vmt-info)"

  return (
    <ToastKontekst.Provider value={pokaz}>
      {children}
      {toast ? (
        <div ref={dymek} key={toast.id} className="vmt" role="status" aria-live="polite">
          {toast.rodzaj === "ok" ? <CircleCheck className="i i20" aria-hidden="true" style={{ color: kolor }} /> : <Info className="i i20" aria-hidden="true" style={{ color: kolor }} />}
          <span className="vmtx">{toast.tekst}</span>
          {toast.cofnij ? (
            <button type="button" className="vmtb" onClick={() => { schowaj(); toast.cofnij?.() }}>Cofnij</button>
          ) : null}
          {toast.akcja ? (
            <button type="button" className="vmtb" onClick={() => { schowaj(); toast.akcja?.wykonaj() }}>{toast.akcja.etykieta}</button>
          ) : null}
          <button type="button" className="vmtc" onClick={schowaj} aria-label="Zamknij powiadomienie">
            <X className="i i18" aria-hidden="true" />
          </button>
          {toast.rodzaj !== "err" ? <span className="vmtp" aria-hidden="true" style={{ background: kolor, animationDuration: `${toast.czas}ms` }} /> : null}
        </div>
      ) : null}
    </ToastKontekst.Provider>
  )
}
