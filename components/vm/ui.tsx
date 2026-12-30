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
 * tak jak okna w prototypie.
 */
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from "react"
import { ArrowRight, Check, CircleCheck, Info, X, type LucideIcon } from "lucide-react"
import { inicjaly } from "./use-sesja"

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
 * w oknie przenosi fokus, zanim ruszą efekty. Element z innego okna pomijamy: zaraz zniknie razem z nim.
 */
export function usePowrotFokusu(otwarte = true) {
  const skad = useRef<HTMLElement | null>(null)
  const bylo = useRef(false)
  if (otwarte && !bylo.current && typeof document !== "undefined") {
    const teraz = document.activeElement as HTMLElement | null
    if (teraz && !teraz.closest(".ov")) skad.current = teraz
  }
  bylo.current = otwarte
  useEffect(() => {
    if (!otwarte) return
    // Dopiero gdy fokus zginął razem z oknem. Mogło go już przejąć okno, które otwiera się na miejscu tego.
    return () => { setTimeout(() => { if (document.activeElement === document.body) skad.current?.focus({ preventScroll: true }) }) }
  }, [otwarte])
}

export function Okno({ otwarte, onZamknij, tytul, children, szerokosc = 600 }: { otwarte: boolean; onZamknij: () => void; tytul: string; children: ReactNode; szerokosc?: number }) {
  const zamknij = useRef<HTMLButtonElement>(null)
  const idTytulu = `okno-${useId().replace(/:/g, "")}`
  useBlokadaPrzewijania(otwarte)

  useEffect(() => {
    if (!otwarte) return
    const poprzedni = document.activeElement as HTMLElement | null
    const t = setTimeout(() => zamknij.current?.focus({ preventScroll: true }), 40)
    return () => {
      clearTimeout(t)
      // Po zamknięciu fokus wraca tam, skąd okno otwarto (np. na przycisk w tabeli).
      poprzedni?.focus?.({ preventScroll: true })
    }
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
