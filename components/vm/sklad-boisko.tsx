"use client"

/**
 * Skład najbliższego meczu zawodnika i lista w szczegółach spotkania.
 *
 * Eksportuje: SkladBoisko (bilet w app/pulpit/pulpit-ekran.tsx) i ListaSkladu
 * (również w components/vm/szczegoly-meczu.tsx, tam z płatnościami i MVP).
 * Wariant podglad na /o-aplikacji rysuje miejsca bez przycisków i dialogów.
 * Numery oznaczają kolejność zapisów z lib/mecze.ts. Podział na drużyny nie jest znany.
 * Boisko i rząd rezerwowych przy każdej pojemności: miejsca rozkładamy po równo na obie połowy
 * i ich dwa rzędy (rzedyBoiska), więc przy 12 wychodzi dawne 3+3 | 3+3, a przy 3 miejscach są 3 koszulki.
 * Wcześniej boisko było tylko przy 12 miejscach, a inne mecze dostawały zwykłą listę (prośba Mateusza: zawsze boisko).
 * Zwykła lista zostaje dla meczu odwołanego.
 * Na pulpicie drużyna wbiega na boisko i gra piłką (gra-na-boisku.tsx); w podglądzie na /o-aplikacji nie.
 */
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
import { CircleCheck, CircleX, Plus, X } from "lucide-react"
import type { MeczPulpitu, ZawodnikWSkladzie } from "@/lib/mecze"
import { GraNaBoisku } from "./gra-na-boisku"
import { Koszulka, WzorKoszulki } from "./koszulka"
import { zl } from "./mecz-format"
import { inicjaly } from "./use-sesja"
import { useWstecz } from "./use-wstecz"
import { odmiana } from "@/lib/odmiana"

/** Liczba miejsc w 4 rzędach boiska (od góry): połowy po równo, w połowie rząd przy siatce dostaje nadmiar. */
function rzedyBoiska(pojemnosc: number) {
  const gora = Math.ceil(pojemnosc / 2), dol = pojemnosc - gora
  return [Math.floor(gora / 2), Math.ceil(gora / 2), Math.ceil(dol / 2), Math.floor(dol / 2)]
}

// Pełna nazwa to jedno pole „Imię i nazwisko”. Zachowujemy także nazwiska złożone
// i nazwy jednowyrazowe. Przy porównaniu liczy się cały mecz, łącznie z rezerwą.
function podpisyMeczu(zawodnicy: ZawodnikWSkladzie[]) {
  const ile = new Map<string, number>()
  const dane = zawodnicy.map(({ id, nazwa }) => {
    const [imie, ...reszta] = nazwa.normalize("NFC").trim().split(/\s+/)
    const nazwisko = reszta.join(" ") || imie
    const klucz = nazwisko.toLocaleLowerCase("pl")
    ile.set(klucz, (ile.get(klucz) ?? 0) + 1)
    return { id, nazwisko, klucz, inicjal: reszta.length ? imie[0].toLocaleUpperCase("pl") : "" }
  })
  return new Map(dane.map(({ id, nazwisko, klucz, inicjal }) => [
    id, inicjal && ile.get(klucz) !== 1 ? `${inicjal}. ${nazwisko}` : nazwisko,
  ]))
}

// Gdy brakuje miejsca, łamiemy nazwisko na łączniku. Inicjał zostaje przy pierwszym członie.
function Podpis({ tekst }: { tekst: string }) {
  const podzial = tekst.indexOf("-") + 1
  if (!podzial) return <span className="ell">{tekst}</span>
  return (
    <span className="bo-nazwisko">
      <span className="ell">{tekst.slice(0, podzial)}</span>
      <span className="ell">{tekst.slice(podzial)}</span>
    </span>
  )
}

type Props = { mecz: MeczPulpitu } & (
  | { podglad: true; trwa?: never; onZapis?: never }
  | { podglad?: false; trwa: boolean; onZapis: () => void }
)

export function SkladBoisko(props: Props) {
  const { mecz } = props
  const podpisy = useMemo(() => podpisyMeczu([...mecz.sklad, ...mecz.rezerwa]), [mecz.sklad, mecz.rezerwa])
  return (
    <figure className="bo-sklad" aria-label="Skład najbliższego meczu">
      {mecz.pojemnosc > 0 && !mecz.odwolany ? (
        <Boisko key={mecz.id} {...props} podpisy={podpisy} />
      ) : (
        <>
          <h3 className="h3">Lista zawodników</h3>
          <ListaSkladu mecz={mecz} etykieta="Lista zawodników" podpisy={podpisy} />
        </>
      )}
    </figure>
  )
}

function miejsceNaBilecie(sklad: ZawodnikWSkladzie[], rezerwa: ZawodnikWSkladzie[], pojemnosc: number, i: number) {
  if (i < pojemnosc) return { zawodnik: sklad[i], numer: i + 1 }
  const r = i - pojemnosc
  return { zawodnik: rezerwa[r], numer: `R${r + 1}` }
}

type Podpisy = ReadonlyMap<string, string>

function Boisko({ mecz, podpisy, trwa, onZapis, podglad }: Props & { podpisy: Podpisy }) {
  const wzor = useId()
  const [wybrane, setWybrane] = useState<number | null>(null)
  const moznaZapisac = !podglad && !trwa && !mecz.moj && !mecz.rozliczony && mecz.sklad.length < mecz.pojemnosc

  return (
    <>
      <Parkiet
        sklad={mecz.sklad} rezerwa={mecz.rezerwa} pojemnosc={mecz.pojemnosc} podpisy={podpisy}
        wzor={wzor} moznaZapisac={moznaZapisac} onPokaz={podglad ? undefined : setWybrane} gra={!podglad}
      />
      {wybrane !== null && (
        <OknoMiejsca
          mecz={mecz} wzor={wzor} wybrane={wybrane}
          onZapis={moznaZapisac ? onZapis : undefined} onZamknij={() => setWybrane(null)}
        />
      )}
    </>
  )
}

// Ruch z ławki dopiero po otrzymaniu zmienionego składu z serwera.
// Współrzędne liczymy od góry biletu. Po zmianie składu jego wysokość może się
// zmienić (np. znika jeden rząd ławki), a boisko jest wyśrodkowane w pionie.
function useRuchSkladu(sklad: ZawodnikWSkladzie[], rezerwa: ZawodnikWSkladzie[]) {
  const scena = useRef<HTMLDivElement>(null)
  const bylPomiar = useRef(false)
  const poprzedni = useRef(new Map<string, { x: number; y: number; szer: number; ja: boolean; kopia: SVGSVGElement }>())
  const lawka = useRef(new Map<string, { x: number; y: number }>())

  useLayoutEffect(() => {
    const el = scena.current
    if (!el || !el.animate || !window.ResizeObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      poprzedni.current.clear()
      bylPomiar.current = false
      lawka.current.clear()
      return
    }

    const bilet = el.closest(".hcard") ?? el
    const poprzednia = lawka.current
    const stare = poprzedni.current
    const gracze = [...sklad, ...rezerwa]
    const miejsca = new Map<string, HTMLElement>()
    el.querySelectorAll<HTMLElement>(".bo-miejsce[data-id]").forEach((przycisk) => {
      miejsca.set(przycisk.dataset.id!, przycisk)
    })
    const pozycja = (miejsce: Element, tlo: DOMRect) => {
      const r = miejsce.getBoundingClientRect()
      return { x: r.left + r.width / 2 - tlo.left, y: r.top - tlo.top }
    }
    const zapamietaj = () => {
      const tlo = bilet.getBoundingClientRect()
      const scenaRect = el.getBoundingClientRect()
      poprzedni.current = new Map()
      lawka.current = new Map()
      for (const z of gracze) {
        const przycisk = miejsca.get(z.id)
        const svg = przycisk?.querySelector<SVGSVGElement>(".bo-koszulka")
        if (!przycisk || !svg) continue
        const kopia = svg.cloneNode(true) as SVGSVGElement
        poprzedni.current.set(z.id, { ...pozycja(przycisk, scenaRect), szer: svg.clientWidth, ja: z.ja, kopia })
        const li = przycisk.closest(".bo-lawka li")
        if (li) lawka.current.set(z.id, pozycja(li, tlo))
      }
    }
    zapamietaj()

    // Kopia pozostaje poza układem, nawet gdy zniknął cały rząd rezerwy.
    for (const [id, { x, y, szer, ja, kopia }] of stare) {
      if (gracze.some((z) => z.id === id)) continue
      const warstwa = document.createElement("div")
      warstwa.className = "bo-wyjscie" + (ja ? " bo-ja" : "")
      Object.assign(warstwa.style, { left: (x - szer / 2) + "px", top: y + "px", width: szer + "px" })
      warstwa.append(kopia)
      el.append(warstwa)
      const ruch = warstwa.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-16px) scale(.65)" }], { duration: 230 })
      ruch.onfinish = ruch.oncancel = () => warstwa.remove()
    }
    if (stare.size || bylPomiar.current) {
      gracze.forEach((z) => {
        if (stare.has(z.id)) return
        const przycisk = miejsca.get(z.id)
        if (!przycisk) return
        przycisk.classList.add("bo-zapis")
        przycisk.addEventListener("animationend", () => przycisk.classList.remove("bo-zapis"), { once: true })
      })
    }
    bylPomiar.current = true
    sklad.forEach((z) => {
      const start = poprzednia.get(z.id)
      const przycisk = miejsca.get(z.id)
      if (!start || !przycisk) return
      const cel = pozycja(przycisk, bilet.getBoundingClientRect())
      przycisk.style.zIndex = "10"
      const ruch = przycisk.animate([
        { transform: `translate(${start.x - cel.x}px, ${start.y - cel.y}px) scale(.8)` },
        { transform: "translateY(-5px) scale(1.05)", offset: .78 },
        { transform: "none" },
      ], { duration: 540, easing: "cubic-bezier(.3,0,.2,1)" })
      ruch.onfinish = ruch.oncancel = () => { przycisk.style.zIndex = "" }
    })

    // Przesuwamy same przyciski, żeby pomiar listy nadal wskazywał docelowe miejsca.
    rezerwa.forEach((z) => {
      const start = poprzednia.get(z.id)
      const cel = lawka.current.get(z.id)
      if (!start || !cel || (start.x === cel.x && start.y === cel.y)) return
      miejsca.get(z.id)?.animate([
        { transform: `translate(${start.x - cel.x}px, ${start.y - cel.y}px)` },
        { transform: "none" },
      ], { duration: 320, easing: "ease-out" })
    })

    const rozmiar = new ResizeObserver(zapamietaj)
    rozmiar.observe(el)
    rozmiar.observe(bilet)
    return () => rozmiar.disconnect()
  }, [sklad, rezerwa])

  return scena
}

// Odliczanie zmienia się co sekundę. Rysujemy scenę tylko przy zmianie składu lub dostępności zapisu.
type ParkietProps = Pick<MeczPulpitu, "sklad" | "rezerwa" | "pojemnosc"> & {
  podpisy: Podpisy
  wzor: string
  moznaZapisac: boolean
  onPokaz?: (i: number) => void
  gra: boolean // wbieganie drużyny i piłka w grze (gra-na-boisku.tsx)
}

const Parkiet = memo(function Parkiet({ sklad, rezerwa, pojemnosc, podpisy, wzor, moznaZapisac, onPokaz, gra }: ParkietProps) {
  const scena = useRuchSkladu(sklad, rezerwa)

  function miejsce(i: number) {
    const { zawodnik: z, numer } = miejsceNaBilecie(sklad, rezerwa, pojemnosc, i)
    const naLawce = typeof numer === "string"
    const opis = z ? (z.ja ? "Ty, " : "") + z.nazwa : moznaZapisac ? "Wolne. Otwórz zapis na mecz" : "Wolne"
    const klucz = naLawce ? z.id : numer
    const klasa = `bo-miejsce ${!z ? "bo-wolne" : z.ja ? "bo-ja" : ""}`
    const zawartosc = (
      <>
        <Koszulka wzor={wzor} numer={numer} wolna={!z} />
        {z?.ja && <span className="bo-ty">Ty</span>}
        <span className="bo-podpis">
          {z ? (
            <Podpis tekst={podpisy.get(z.id) ?? z.nazwa} />
          ) : (
            <>{moznaZapisac && <Plus size={13} />}Wolne</>
          )}
        </span>
      </>
    )
    if (!onPokaz) return <span key={klucz} data-id={z?.id} className={klasa}>{zawartosc}</span>
    return (
      <button
        key={klucz} type="button" data-id={z?.id} className={klasa}
        disabled={!z && !moznaZapisac}
        aria-haspopup={z || moznaZapisac ? "dialog" : undefined}
        aria-label={`${naLawce ? "Rezerwa" : "Miejsce"} ${numer}. ${opis}`}
        onClick={() => onPokaz(i)}
      >
        {zawartosc}
      </button>
    )
  }

  return (
    <div className="bo-zespol" ref={scena}>
      <WzorKoszulki id={wzor} />
      <div className={gra ? "bo-scena bo-wejscie" : "bo-scena"} role="group" aria-label={`Zajęte miejsca: ${sklad.length} z ${pojemnosc}. Numery według kolejności zapisów.`}>
        {rzedyBoiska(pojemnosc).map((ile, r, rzedy) => {
          const poczatek = rzedy.slice(0, r).reduce((a, b) => a + b, 0)
          // Pusty rząd też renderujemy — pozycje rzędów w CSS idą po :nth-child.
          return (
            <div className="bo-rzad" key={r} style={ile !== 3 ? { gridTemplateColumns: `repeat(${Math.max(ile, 1)},minmax(0,1fr))` } : undefined}>
              {Array.from({ length: ile }, (_, k) => miejsce(poczatek + k))}
            </div>
          )
        })}
        <div className="bo-parkiet" aria-hidden="true" />
        {gra && <GraNaBoisku sklad={sklad} />}
      </div>
      {rezerwa.length > 0 && (
        <ol className="bo-lawka" aria-label={`Rezerwowi: ${rezerwa.length}`}>
          {rezerwa.map((z, i) => <li key={z.id}>{miejsce(pojemnosc + i)}</li>)}
        </ol>
      )}
    </div>
  )
})

type OknoMiejscaProps = {
  mecz: MeczPulpitu
  wzor: string
  wybrane: number
  onZapis?: () => void
  onZamknij: () => void
}

function OknoMiejsca({ mecz, wzor, wybrane, onZapis, onZamknij }: OknoMiejscaProps) {
  const okno = useRef<HTMLDialogElement>(null)
  const { zawodnik, numer } = miejsceNaBilecie(mecz.sklad, mecz.rezerwa, mecz.pojemnosc, wybrane)
  const rezerwa = typeof numer === "string"

  useEffect(() => { okno.current?.showModal() }, [])
  useWstecz(true, () => okno.current?.close())

  return (
    <dialog
      ref={okno}
      onClose={onZamknij}
      className="bo-okno"
      aria-labelledby={wzor + "-tytul"}
      onClick={(e) => { if (e.target === e.currentTarget) okno.current?.close() }}
    >
      <div className={zawodnik?.ja ? "bo-ja" : ""}>
        <button type="button" className="xb" aria-label="Zamknij" onClick={() => okno.current?.close()}><X size={20} /></button>
        {zawodnik ? (
          <>
            <Koszulka wzor={wzor} numer={numer} />
            <h3 className="h2" id={wzor + "-tytul"}>{zawodnik.nazwa}</h3>
            <p>{zawodnik.ja && "Ty · "}{rezerwa ? `Rezerwa · ${numer}` : `Miejsce ${numer} w składzie`}</p>
          </>
        ) : (
          <>
            <h3 className="h2" id={wzor + "-tytul"}>Zapis na mecz</h3>
            <p>O miejscu decyduje kolejność zapisów. Składka za mecz wynosi {zl(mecz.skladka)} zł.{mecz.wypisZamkniety ? " Wypisy są już zamknięte, więc po zapisie nie da się wycofać." : ""}</p>
            <button type="button" className="tgl tgl-in" disabled={!onZapis} onClick={() => { okno.current?.close(); onZapis?.() }}>
              Zapisz się
            </button>
          </>
        )}
      </div>
    </dialog>
  )
}

/**
 * Lista składu: miejsca 1…pojemność (wolne jako „Wolne miejsce”), potem nagłówek i rezerwa R1…Rn.
 * Dwie kolumny wypełniane z góry na dół (jak w prototypie). `platnosci` — przy rozegranym meczu
 * obok nazwiska znaczek „Opłacone” / „Niezapłacone”; `mvp` — id zwycięzców głosowania (podpis „MVP meczu”). Używana w karcie pulpitu i w szczegółach meczu.
 */
export function ListaSkladu({ mecz, etykieta, podpisy, platnosci = false, mvp = [] }: { mecz: MeczPulpitu; etykieta: string; podpisy?: Podpisy; platnosci?: boolean; mvp?: string[] }) {
  const wzor = useId()
  const wiersze: { klucz: string; n: string; z: ZawodnikWSkladzie | null; cls: string; jc: string; naglowek?: string; rez?: boolean }[] = []
  for (let k = 0; k < mecz.pojemnosc; k++) {
    const z = mecz.sklad[k] ?? null
    wiersze.push({ klucz: "s" + k, n: String(k + 1), z, cls: !z ? "emp" : z.ja ? "me" : "", jc: !z ? "free" : z.ja ? "me" : "pl" })
  }
  if (mecz.rezerwa.length) wiersze.push({ klucz: "hd", n: "", z: null, cls: "hd", jc: "", naglowek: `${mecz.rezerwa.length} ${odmiana(mecz.rezerwa.length, "osoba", "osoby", "osób")}` })
  mecz.rezerwa.forEach((z, j) => wiersze.push({ klucz: "r" + j, n: "R" + (j + 1), z, cls: "res", jc: "res", rez: true }))

  return (
    <div className="rlist" role="list" aria-label={etykieta} style={{ gridTemplateRows: `repeat(${Math.max(8, Math.ceil(wiersze.length / 2))},44px)` }}>
      {mvp.length > 0 && <WzorKoszulki id={wzor} />}
      {wiersze.map((w) =>
        w.naglowek ? (
          <div key={w.klucz} role="presentation" aria-hidden="true" className="trw hd">
            <span className="rsh">Rezerwa</span><span className="rshn">{w.naglowek}</span>
          </div>
        ) : (
          <div key={w.klucz} role="listitem" className={`trw ${w.cls}`}>
            <span className={`tno ${w.jc}`} aria-hidden="true">{w.n}</span>
            <span className="sr">{w.rez ? `Rezerwa ${w.n.slice(1)}:` : `Miejsce ${w.n}:`}</span>
            {!w.z ? (
              <span className="trn">Wolne miejsce</span>
            ) : (
              <>
                {mvp.includes(w.z.id) && !w.rez ? (
                  <Koszulka wzor={wzor} numer={Number(w.n)} mvp />
                ) : (
                  <span className="av sm"><span className="avi">{inicjaly(w.z.nazwa)}</span></span>
                )}
                <span className="trn"><b title={podpisy && w.z.nazwa}>{podpisy?.get(w.z.id) ?? w.z.nazwa}</b>{w.z.ja ? <small>{mvp.includes(w.z.id) && !w.rez ? "Ty · MVP meczu" : "Ty"}</small> : mvp.includes(w.z.id) && !w.rez ? <small>MVP meczu</small> : null}</span>
                {platnosci && !w.rez ? (
                  w.z.zaplacone || mecz.skladka <= 0
                    ? <CircleCheck className="i ok" role="img" aria-label="Opłacone" />
                    : <CircleX className="i bad" role="img" aria-label="Niezapłacone" />
                ) : null}
              </>
            )}
          </div>
        ),
      )}
    </div>
  )
}
