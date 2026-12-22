"use client"

/**
 * Co to jest: otwarcie strony /o-aplikacji — piłka ESCO, hasło i okno, w którym same wpisują się
 *   problemy organizatora, a pod nim wyskakuje to, co robi z nimi aplikacja.
 * Eksportuje: Wejscie. Używany przez: app/o-aplikacji/page.tsx (sekcja #start).
 * Uwagi:
 * - To pokaz z gotowymi zdaniami, nie czat i nie AI: w okno nie da się nic wpisać. Mecz dodaje się w kreatorze.
 * - Tytuły powiadomień są takie jak w aplikacji: lib/admin-mecze.ts i lib/mecze.ts.
 * - Pokaz stoi, gdy sekcja jest poza ekranem oraz pod kursorem i przy fokusie z klawiatury.
 *   Przy „ogranicz ruch” zdania się nie wpisują: strzałka od razu pokazuje następny przykład.
 * - Tło i piłkę rysuje wejscie-scena.ts, style są w app/o-aplikacji/strona.css (os-hero, os-okno, os-wynik).
 */
import { useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowUp } from "lucide-react"
import { KROJ, LAMOWKI } from "@/components/vm/koszulka"
import { uruchomScene, type Scena } from "./wejscie-scena"

type Karta = { znak: ReactNode; tytul: string; opis: string }
type Przyklad = { problem: string; karty: Karta[]; odstep: number }

const IKONA = (
  // eslint-disable-next-line @next/next/no-img-element -- ikona appki z manifestu
  <img src="/icons/icon-192.png" alt="" width={42} height={42} decoding="async" />
)
const ZNACZEK = (
  <svg className="os-znaczek" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="12" /><path d="M7.2 12.5l3.2 3.2 6.4-7" />
  </svg>
)
function koszulka(numer: number, stan: "wolna" | "nowa" | "dlug") {
  return (
    <svg className={`os-koszulka os-koszulka-${stan}`} viewBox="0 0 100 94" aria-hidden="true">
      <path d={KROJ} />
      {stan !== "wolna" && <path className="os-lamowki" d={LAMOWKI} />}
      <text x="50" y="66" textAnchor="middle">{numer}</text>
    </svg>
  )
}

function przyklady(termin: string): Przyklad[] {
  const nowyMecz = "Nowy mecz w harmonogramie"
  return [
    {
      problem: "Tworzę mecz w piątek o 18. Chcę, żeby każdy o tym wiedział.", odstep: 260,
      karty: [
        { znak: IKONA, tytul: nowyMecz, opis: `Ania, ${termin}` },
        { znak: IKONA, tytul: nowyMecz, opis: `Kuba, ${termin}` },
        { znak: IKONA, tytul: nowyMecz, opis: "i cała reszta grupy" },
      ],
    },
    {
      problem: "Marek się wypisał. Ktoś musi wejść za niego.", odstep: 620,
      karty: [
        { znak: koszulka(7, "wolna"), tytul: "Marek się wypisał", opis: "zwolniło się miejsce" },
        { znak: koszulka(12, "nowa"), tytul: "Igor wchodzi do składu", opis: "był pierwszy na rezerwie" },
        { znak: IKONA, tytul: "Jesteś w składzie", opis: "powiadomienie do Igora" },
      ],
    },
    {
      problem: "Nie wiem, kto jeszcze nie zapłacił za środę.", odstep: 620,
      karty: [
        { znak: ZNACZEK, tytul: "11 osób zapłaciło", opis: "275 zł w kasie" },
        { znak: koszulka(9, "dlug"), tytul: "Brakuje od Tomka", opis: "25 zł" },
        { znak: IKONA, tytul: "Wysyłasz przypomnienie", opis: "Tomek dostaje powiadomienie" },
      ],
    },
  ]
}

/** Czeka podany czas; po przerwaniu pokazu odrzuca obietnicę, więc stary przykład nic już nie zmieni. */
function czekaj(ms: number, sygnal: AbortSignal) {
  return new Promise<void>((ok, przerwano) => {
    if (sygnal.aborted) return przerwano(sygnal.reason)
    const koniec = () => { clearTimeout(id); przerwano(sygnal.reason) }
    const id = setTimeout(() => { sygnal.removeEventListener("abort", koniec); ok() }, ms)
    sygnal.addEventListener("abort", koniec, { once: true })
  })
}

/** termin: gotowy opis najbliższego piątku z serwera, np. „pt. 8 stycznia, 18:00”. */
export function Wejscie({ termin }: { termin: string }) {
  const lista = przyklady(termin)
  const hero = useRef<HTMLElement>(null)
  const okno = useRef<HTMLDivElement>(null)
  const niebo = useRef<HTMLCanvasElement>(null)
  const pilka = useRef<HTMLCanvasElement>(null)
  const scena = useRef<Scena | null>(null)
  const nastepny = useRef<() => void>(() => {})
  const wstrzymane = useRef(false)

  const [tekst, ustawTekst] = useState("")
  const [nr, ustawNr] = useState(0)
  const [karty, ustawKarty] = useState<"ukryte" | "widoczne" | "znikaja">("ukryte")
  const [wysyla, ustawWysyla] = useState(false)
  const [komunikat, ustawKomunikat] = useState("")

  useEffect(() => {
    if (!hero.current || !okno.current || !niebo.current || !pilka.current) return
    const ruch = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const s = uruchomScene({ hero: hero.current, okno: okno.current, niebo: niebo.current, pilka: pilka.current }, ruch)
    scena.current = s
    return () => { scena.current = null; s.zatrzymaj() }
  }, [])

  useEffect(() => {
    const ruch = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let pokaz = new AbortController()
    let biezacy = 0, wpisane = "", widac = true
    const pisz = (t: string) => { wpisane = t; ustawTekst(t) }
    const opis = (p: Przyklad) => p.karty.map(k => `${k.tytul}, ${k.opis}`).join(". ")

    async function graj(i: number, klik: boolean, sygnal: AbortSignal) {
      const p = lista[i]
      biezacy = i
      ustawWysyla(false)
      if (!ruch) {
        pisz(p.problem)
        ustawNr(i)
        ustawKarty("widoczne")
        if (klik) ustawKomunikat(opis(p))
        return
      }
      ustawKarty(k => (k === "widoczne" ? "znikaja" : k))
      while (wpisane) {
        pisz(wpisane.slice(0, klik ? -6 : -2))
        await czekaj(16, sygnal)
      }
      await czekaj(260, sygnal)
      ustawKarty("ukryte")
      ustawNr(i)
      for (let n = 1; n <= p.problem.length; n++) {
        pisz(p.problem.slice(0, n))
        const znak = p.problem[n - 1]
        await czekaj((klik ? 17 : 36) * (znak === " " ? 1.5 : znak === "." && n < p.problem.length ? 9 : 1), sygnal)
      }
      await czekaj(klik ? 180 : 450, sygnal)
      ustawWysyla(true)
      scena.current?.podskocz()
      await czekaj(190, sygnal)
      ustawWysyla(false)
      ustawKarty("widoczne")
      if (klik) ustawKomunikat(opis(p))
      await czekaj(3 * p.odstep + 3500, sygnal)
      while (wstrzymane.current || !widac || document.hidden) await czekaj(400, sygnal)
      await graj((i + 1) % lista.length, false, sygnal)
    }
    function start(i: number, klik: boolean) {
      pokaz.abort()
      pokaz = new AbortController()
      const { signal } = pokaz
      graj(i, klik, signal).catch(e => { if (!signal.aborted) throw e })
    }

    const naEkranie = new IntersectionObserver(([w]) => { widac = w.isIntersecting })
    if (hero.current) naEkranie.observe(hero.current)
    nastepny.current = () => start((biezacy + 1) % lista.length, true)
    const wejscie = setTimeout(() => start(0, false), ruch ? 900 : 0)
    return () => {
      clearTimeout(wejscie)
      pokaz.abort()
      naEkranie.disconnect()
    }
    // Teksty zależą tylko od terminu; „lista” powstaje na nowo przy każdej literze.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [termin])

  const podKursorem = {
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") wstrzymane.current = true },
    onPointerLeave: () => { wstrzymane.current = false },
  }

  return (
    <section ref={hero} id="start" className="os-sekcja os-hero" data-sekcja aria-labelledby="h-start">
      <div className="os-niebo" aria-hidden="true"><canvas ref={niebo} /></div>
      <div className="os-hero-napis">
        <canvas ref={pilka} className="os-pilka" aria-hidden="true" />
        <h1 id="h-start">
          Prowadź drużynę <br className="os-lam-wasko" />w&nbsp;aplikacji. <br />
          Zapomnij <br className="os-lam-wasko" />o&nbsp;zeszyciku.
        </h1>
        <p>Aplikacja pilnuje meczów, składu i&nbsp;finansów. Ty&nbsp;decydujesz.</p>
      </div>

      <div ref={okno} className="os-okno" role="group" aria-label="Przykład: problem w grupie" {...podKursorem}>
        <p>{tekst}</p>
        <button
          type="button" aria-label="Następny przykład" data-wysyla={wysyla || undefined}
          onClick={() => nastepny.current()}
          onFocus={e => { wstrzymane.current = e.currentTarget.matches(":focus-visible") }}
          onBlur={() => { wstrzymane.current = false }}
        >
          <ArrowUp aria-hidden="true" />
        </button>
      </div>
      <ol className="os-wynik" data-karty={karty} aria-label="Co robi aplikacja" {...podKursorem}>
        {lista[nr].karty.map((k, i) => (
          <li key={`${nr}-${i}`} style={{ "--po": `${80 + i * lista[nr].odstep}ms` } as React.CSSProperties}>
            {k.znak}<p><b>{k.tytul}</b><span>{k.opis}</span></p>
          </li>
        ))}
      </ol>
      <p className="os-tylko-czytnik" role="status">{komunikat}</p>
    </section>
  )
}
