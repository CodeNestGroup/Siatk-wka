"use client"

/**
 * Skład najbliższego meczu zawodnika i lista w szczegółach spotkania.
 *
 * Eksportuje: SkladBoisko (bilet w app/pulpit/pulpit-ekran.tsx) i ListaSkladu
 * (również w components/vm/szczegoly-meczu.tsx, tam z płatnościami i MVP).
 * Numery oznaczają kolejność zapisów z lib/mecze.ts. Podział na drużyny nie jest znany.
 * Przy innej pojemności niż 12 pokazujemy zwykłą listę.
 */
import { memo, useEffect, useId, useRef, useState } from "react"
import { CircleCheck, CircleX, Plus, X } from "lucide-react"
import type { MeczPulpitu, ZawodnikWSkladzie } from "@/lib/mecze"
import { Koszulka, WzorKoszulki } from "./koszulka"
import { zl } from "./mecz-format"
import { inicjaly } from "./use-sesja"

const odmiana = (n: number, a: string, b: string, c: string) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c)

type Props = { mecz: MeczPulpitu; trwa: boolean; onZapis: () => void }

export function SkladBoisko({ mecz, trwa, onZapis }: Props) {
  return (
    <figure className="bo-sklad" aria-label="Skład najbliższego meczu">
      {mecz.pojemnosc === 12 && !mecz.odwolany ? (
        <Boisko key={mecz.id} mecz={mecz} trwa={trwa} onZapis={onZapis} />
      ) : (
        <>
          <h3 className="h3">Lista zawodników</h3>
          <ListaSkladu mecz={mecz} etykieta="Lista zawodników" />
        </>
      )}
    </figure>
  )
}

function Boisko({ mecz, trwa, onZapis }: Props) {
  const wzor = useId()
  const [wybrane, setWybrane] = useState<number | null>(null)
  const moznaZapisac = !trwa && !mecz.moj && !mecz.rozliczony && mecz.sklad.length < mecz.pojemnosc

  return (
    <>
      <div className="bo-tytul">
        <h3 className="h3">Skład meczu</h3>
        <span>Numery według kolejności zapisów</span>
      </div>
      <Parkiet sklad={mecz.sklad} wzor={wzor} moznaZapisac={moznaZapisac} onPokaz={setWybrane} />
      {mecz.rezerwa.length > 0 && (
        <div className="bo-rezerwa">
          <h4>Rezerwa</h4>
          <ol aria-label="Rezerwa">
            {mecz.rezerwa.map((z, i) => (
              <li key={z.id} className={z.ja ? "bo-ja" : ""}>
                <b>R{i + 1}</b><span>{z.nazwa}{z.ja && <strong> · Ty</strong>}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {wybrane !== null && (
        <OknoMiejsca
          mecz={mecz} wzor={wzor} wybrane={wybrane}
          onZapis={moznaZapisac ? onZapis : undefined} onZamknij={() => setWybrane(null)}
        />
      )}
    </>
  )
}

// Odliczanie na bilecie zmienia się co sekundę. Sam parkiet zależy tylko od składu i dostępności zapisu.
type ParkietProps = {
  sklad: ZawodnikWSkladzie[]
  wzor: string
  moznaZapisac: boolean
  onPokaz: (i: number) => void
}

const Parkiet = memo(function Parkiet({ sklad, wzor, moznaZapisac, onPokaz }: ParkietProps) {
  return (
    <>
      <WzorKoszulki id={wzor} />
      <div className="bo-scena" role="group" aria-label={`Zajęte miejsca: ${sklad.length} z 12`}>
        {[0, 3, 6, 9].map((poczatek) => (
          <div className="bo-rzad" key={poczatek}>
            {[poczatek, poczatek + 1, poczatek + 2].map((i) => {
              const z = sklad[i]
              const numer = i + 1
              const otwieraZapis = !z && moznaZapisac
              return (
                <button
                  key={z?.id ?? numer}
                  type="button"
                  className={`bo-miejsce ${!z ? "bo-wolne" : z.ja ? "bo-ja" : ""}`}
                  disabled={!z && !moznaZapisac}
                  aria-haspopup={z || otwieraZapis ? "dialog" : undefined}
                  aria-label={`Miejsce ${numer}. ${z ? (z.ja ? "Ty, " : "") + z.nazwa : otwieraZapis ? "Wolne. Otwórz zapis na mecz" : "Wolne"}`}
                  onClick={() => onPokaz(i)}
                >
                  <Koszulka wzor={wzor} numer={numer} wolna={!z} />
                  {z?.ja && <span className="bo-ty">Ty</span>}
                  <span className="bo-podpis">
                    {z ? <Nazwa nazwa={z.nazwa} /> : <>{otwieraZapis && <Plus size={14} />}Wolne</>}
                  </span>
                </button>
              )
            })}
          </div>
        ))}
        <span className="bo-marka" aria-hidden="true">ESCO VOLLEY</span>
      </div>
    </>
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
  const zawodnik = mecz.sklad[wybrane]

  useEffect(() => { okno.current?.showModal() }, [])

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
            <Koszulka wzor={wzor} numer={wybrane + 1} />
            <h3 className="h2" id={wzor + "-tytul"}>{zawodnik.nazwa}</h3>
            <p>{zawodnik.ja && "Ty · "}Miejsce {wybrane + 1} w składzie</p>
          </>
        ) : (
          <>
            <h3 className="h2" id={wzor + "-tytul"}>Zapis na mecz</h3>
            <p>O miejscu decyduje kolejność zapisów. Składka za mecz wynosi {zl(mecz.skladka)} zł.</p>
            <button type="button" className="tgl tgl-in" disabled={!onZapis} onClick={() => { okno.current?.close(); onZapis?.() }}>
              Zapisz się
            </button>
          </>
        )}
      </div>
    </dialog>
  )
}

// Na wąskim boisku druga linia zaczyna się od nazwiska. Pełny tekst jest też w oknie po dotknięciu.
function Nazwa({ nazwa }: { nazwa: string }) {
  const [imie, ...reszta] = nazwa.split(/\s+/)
  return (
    <span className="bo-nazwa">
      <span>{imie}</span>{reszta.length > 0 && <> <span>{reszta.join(" ")}</span></>}
    </span>
  )
}

/**
 * Lista składu: miejsca 1…pojemność (wolne jako „Wolne miejsce”), potem nagłówek i rezerwa R1…Rn.
 * Dwie kolumny wypełniane z góry na dół (jak w prototypie). `platnosci` — przy rozegranym meczu
 * obok nazwiska znaczek „Opłacone” / „Niezapłacone”; `mvp` — id lidera głosowania (podpis „MVP meczu”). Używana w karcie pulpitu i w szczegółach meczu.
 */
export function ListaSkladu({ mecz, etykieta, platnosci = false, mvp = null }: { mecz: MeczPulpitu; etykieta: string; platnosci?: boolean; mvp?: string | null }) {
  const wiersze: { klucz: string; n: string; z: ZawodnikWSkladzie | null; cls: string; jc: string; naglowek?: string; rez?: boolean }[] = []
  for (let k = 0; k < mecz.pojemnosc; k++) {
    const z = mecz.sklad[k] ?? null
    wiersze.push({ klucz: "s" + k, n: String(k + 1), z, cls: !z ? "emp" : z.ja ? "me" : "", jc: !z ? "free" : z.ja ? "me" : "pl" })
  }
  if (mecz.rezerwa.length) wiersze.push({ klucz: "hd", n: "", z: null, cls: "hd", jc: "", naglowek: `${mecz.rezerwa.length} ${odmiana(mecz.rezerwa.length, "osoba", "osoby", "osób")}` })
  mecz.rezerwa.forEach((z, j) => wiersze.push({ klucz: "r" + j, n: "R" + (j + 1), z, cls: "res", jc: "res", rez: true }))

  return (
    <div className="rlist" role="list" aria-label={etykieta} style={{ gridTemplateRows: `repeat(${Math.max(8, Math.ceil(wiersze.length / 2))},44px)` }}>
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
                <span className="av sm"><span className="avi">{inicjaly(w.z.nazwa)}</span></span>
                <span className="trn"><b>{w.z.nazwa}</b>{w.z.ja ? <small>{mvp === w.z.id && !w.rez ? "Ty · MVP meczu" : "Ty"}</small> : mvp === w.z.id && !w.rez ? <small>MVP meczu</small> : null}</span>
                {platnosci && !w.rez ? (
                  w.z.zaplacone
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
