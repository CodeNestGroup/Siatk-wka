"use client"

/**
 * Przycisk akcji: po kliknięciu sam pokazuje, że coś zrobił
 *
 * Co to jest: wspólne zachowanie wszystkich przycisków, które coś wykonują (zapis, wysyłka, usunięcie,
 * kopiowanie, pobranie). Przebieg: kółko pracy → zielony przycisk z rysowanym ptaszkiem i krótkim słowem
 * („Zapisano”) → dopiero wtedy zamyka się okno. Usuwanie ma kosz, który się otwiera i zatrzaskuje.
 * Eksportuje: useAkcja, PrzyciskAkcji, PrzyciskOdRazu, drgnij, typ Faza.
 * Używany przez: ekrany zawodnika i panelu admina (zapis na mecz ma własny odpowiednik: TrescZapisano w ui.tsx).
 * Uwagi:
 * - Zielone pokazujemy dopiero po odpowiedzi serwera. Rodzic woła start() → potwierdz() albo blad() → koniec();
 *   start() musi paść w tym samym kliknięciu, przed pierwszym await.
 * - Jeden stan bywa wspólny dla kilku przycisków ekranu, więc reaguje tylko ten kliknięty. `zawsze` jest dla
 *   akcji, którą można też wywołać Enterem w polu (wtedy przycisku nikt nie kliknął).
 * - Od kliknięcia do końca potwierdzenia przycisk jest wyłączony, żeby nie wysłać tego samego dwa razy.
 * - Style: `.pa*` w app/nowy-wyglad.css.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react"
import { ArrowRight, Check, LoaderCircle, type LucideIcon } from "lucide-react"

export type Faza = "" | "trwa" | "ok" | "blad"

const czekaj = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Krótkie drgnięcie telefonu przy potwierdzeniu. Działa na Androidzie; iPhone tego stronom nie udostępnia. */
export function drgnij() {
  try { navigator.vibrate?.(18) } catch { /* brak wsparcia */ }
}

export function useAkcja() {
  const [faza, setFaza] = useState<Faza>("")
  const start = useCallback(() => setFaza("trwa"), [])
  const koniec = useCallback(() => setFaza(""), [])
  /** Po udanej odpowiedzi serwera. Kończy się, gdy potwierdzenie było już widać. */
  const potwierdz = useCallback((ms = 850) => { setFaza("ok"); drgnij(); return czekaj(ms) }, [])
  const blad = useCallback(() => { setFaza("blad"); return czekaj(420) }, [])
  return useMemo(() => ({ faza, zajety: faza !== "", start, potwierdz, blad, koniec }), [faza, start, potwierdz, blad, koniec])
}

/** Kosz z osobną pokrywką: otwarta w trakcie usuwania, zatrzaskuje się po usunięciu. */
function Kosz({ className }: { className: string }) {
  return (
    <svg className={`${className} pa-kosz`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M10 11v6M14 11v6" />
      <path className="pa-pokrywka" d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  )
}

type Wspolne = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  ikona?: LucideIcon
  /** Słowo po wykonaniu, np. „Wysłano”. */
  gotowe?: string
  usuwa?: boolean
  /** b1 = główny, b2 = drugorzędny, lk = link. */
  wariant?: "b1" | "b2" | "lk"
  children: ReactNode
}

export function PrzyciskAkcji({
  faza, zawsze = false, gotowe = "Zapisano", usuwa = false, wariant = "b1", ikona, className = "", disabled, style, onClick, children, ...props
}: Wspolne & { faza: Faza; zawsze?: boolean; onClick?: () => void }) {
  const el = useRef<HTMLButtonElement>(null)
  const szerokosc = useRef(0)
  const [klikniety, setKlikniety] = useState(false)
  const zablokowany = useRef(false) // od razu, bo `disabled` pojawia się dopiero po odrysowaniu
  const f: Faza = zawsze || klikniety ? faza : ""

  // Kliknięcie, które niczego nie wysłało, i zakończona akcja zdejmują znacznik „to ten przycisk”.
  useEffect(() => {
    if (faza !== "") return
    zablokowany.current = false
    if (klikniety) setKlikniety(false)
  }, [faza, klikniety])
  // Szerokość sprzed akcji: krótsze słowo nie może zwęzić przycisku i przesunąć sąsiadów.
  useLayoutEffect(() => { if (f === "" && el.current) szerokosc.current = el.current.offsetWidth }, [f, children])

  const studzienka = wariant === "b1" && !/\bbez\b/.test(className)
  const Ikona = ikona ?? (studzienka ? ArrowRight : null)
  const kl = studzienka ? "i" : f ? "i i18" : "i"
  const znak = f === "trwa" || f === "ok"
    ? usuwa ? <Kosz className={kl} /> : f === "trwa" ? <LoaderCircle className={`${kl} spin`} aria-hidden="true" /> : <Check className={`${kl} tgl-chk`} strokeWidth={3} aria-hidden="true" />
    : Ikona && (studzienka || wariant !== "b1") ? <Ikona className={kl} aria-hidden="true" /> : null
  const tresc = f === "ok" ? gotowe : children

  return (
    <button
      type="button" {...props} ref={el}
      className={`${wariant} pa ${studzienka ? "pa-st" : ""} ${className} ${f ? "pa-" + f : ""}`}
      style={f && szerokosc.current ? { ...style, minWidth: szerokosc.current } : style}
      disabled={disabled || f !== ""} aria-busy={f === "trwa" || undefined}
      onClick={onClick ? () => {
        if (zablokowany.current) return
        zablokowany.current = true
        setKlikniety(true)
        onClick()
      } : undefined}
    >
      {studzienka ? <>{tresc}<span className="bw">{znak}</span></> : <>{znak}<span>{tresc}</span></>}
    </button>
  )
}

/** Akcja bez okna i bez wspólnego stanu (kopiowanie, pobranie pliku). `false` z onWykonaj = nie udało się. */
export function PrzyciskOdRazu({ onWykonaj, ...props }: Wspolne & { onWykonaj: () => void | boolean | Promise<void | boolean> }) {
  const akcja = useAkcja()
  return (
    <PrzyciskAkcji
      {...props} faza={akcja.faza}
      onClick={async () => {
        akcja.start()
        let ok = false
        try { ok = (await onWykonaj()) !== false } catch { /* zostaje false */ }
        await (ok ? akcja.potwierdz(1400) : akcja.blad())
        akcja.koniec()
      }}
    />
  )
}
