"use client"

/**
 * Co to jest: dwustronna karta zawodnika w natywnym oknie dialogowym.
 * Eksportuje: KartaZawodnika i przygotujKarte.
 * Używany przez: zakładki Zawodnicy i Statystyki.
 * Uwagi: dialog zatrzymuje fokus i obsługuje Esc. Przełącznik jest poza
 * obracaną warstwą, więc po obrocie nie traci fokusu.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent } from "react"
import { Download, LockKeyhole, Rotate3D, X } from "lucide-react"
import { Awatar, PrzyciskGlowny, useBlokadaPrzewijania } from "./ui"
import { Koszulka, WzorKoszulki } from "./koszulka"
import { pobierzKarte, rysujAwers, ZNAKI, type DaneKarty } from "./awers-karty"

export { przygotujKarte } from "./awers-karty"

function Awers({ karta }: { karta: DaneKarty }) {
  const obraz = useRef<HTMLCanvasElement>(null)
  const wzor = useId()
  useEffect(() => {
    const canvas = obraz.current!
    rysujAwers(canvas, karta, canvas)
    document.fonts.ready.then(() => {
      if (canvas.isConnected) rysujAwers(canvas, karta, canvas)
    })
  }, [karta])

  return (
    <>
      <canvas ref={obraz} aria-hidden="true" />
      <span className="sr">{karta.nazwa}, {karta.okres}. {karta.wyroznione.map((o) => o.nazwa + o.wynik).join(", ") || "Jeszcze bez odznak"}.
        {karta.statystyki.map((s) => s.nazwa + " " + s.wartosc).join(", ")}
      </span>
      <span aria-hidden="true"><Awatar nazwa={karta.nazwa} /></span>
      {karta.numer != null && (
        <span className="kz-numer" role="img" aria-label={`Stały skład, pozycja ${karta.numer}`}>
          <WzorKoszulki id={wzor} />
          <Koszulka wzor={wzor} numer={karta.numer} />
        </span>
      )}
    </>
  )
}

function Rewers({ karta }: { karta: DaneKarty }) {
  return (
    <>
      <h3>{karta.nazwa} · {karta.okres}</h3>
      <dl>
        {karta.statystyki.map(({ nazwa, wartosc }) => (
          <div key={nazwa}><dt>{nazwa}</dt><dd>{wartosc}</dd></div>
        ))}
      </dl>
      <div className="kz-seria">
        <span>Rekord serii <b>{karta.rekord}</b></span>
        <span>Mecze grupy <b>{karta.rozegrane}</b></span>
      </div>
      {karta.ostatnie.length > 0 && (
        <div className="kz-seria">
          Ostatnie mecze
          <span className="kz-mecze" role="img" aria-label={karta.ostatnie.map((gra) => gra ? "obecność" : "brak").join(", ")}>
            {karta.ostatnie.map((gra, i) => <i key={i} className={gra ? "gra" : ""} />)}
          </span>
        </div>
      )}
      <ul aria-label="Odznaki">
        {karta.odznaki.map(({ znak, nazwa, wynik, zdobyta, opis }) => (
          <li key={nazwa} className={zdobyta ? "" : "kz-brak"}>
            {zdobyta ? (
              <svg viewBox="-16 -16 32 32" aria-hidden="true">
                <path d={ZNAKI[znak]} fill="currentColor" fillRule="evenodd" />
              </svg>
            ) : <LockKeyhole aria-hidden="true" />}
            <div>
              <b><span className="sr">{zdobyta ? "Zdobyta" : "Zablokowana"} odznaka </span>{nazwa}{wynik}</b>
              <p>{opis}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

export function KartaZawodnika({ karta, zamknij }: { karta: DaneKarty; zamknij: () => void }) {
  const okno = useRef<HTMLDialogElement>(null)
  const start = useRef<{ id: number; x: number; y: number } | null>(null)
  const [tyl, setTyl] = useState(false)
  const [pobieranie, setPobieranie] = useState(false)
  const [blad, setBlad] = useState(false)
  const id = useId()
  useBlokadaPrzewijania(true)
  useLayoutEffect(() => {
    const dialog = okno.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  async function pobierz() {
    setPobieranie(true)
    setBlad(false)
    try {
      await pobierzKarte(karta, okno.current!)
    } catch {
      setBlad(true)
    } finally {
      setPobieranie(false)
    }
  }

  function obroc() {
    setTyl((v) => !v)
  }

  function pochyl(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - .5
    const y = (e.clientY - r.top) / r.height - .5
    el.style.setProperty("--pochyl", `rotateX(${-y * 10}deg) rotateY(${x * 12}deg)`)
    el.style.setProperty("--blask", `${x * 70}%`)
  }

  function zakoncz(e: PointerEvent<HTMLDivElement>) {
    const p = start.current
    if (!p || e.pointerId !== p.id) return
    start.current = null
    const dx = Math.abs(e.clientX - p.x), dy = Math.abs(e.clientY - p.y)
    if ((dx < 10 && dy < 10) || (dx > 36 && dx > dy)) obroc()
  }

  return (
    <dialog ref={okno} className="kz-okno" aria-label={`Karta zawodnika — ${karta.nazwa}`}
      onCancel={zamknij} onClick={(e) => { if (e.target === e.currentTarget) zamknij() }}>
      <div className="kz-panel">
        <div className="kz-pasek">
          <h2 className="h3">Karta zawodnika</h2>
          <button type="button" className="xb" aria-label="Zamknij kartę" onClick={zamknij}><X aria-hidden="true" /></button>
        </div>
        <div className="kz-scena" id={id} onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          start.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        }} onPointerUp={zakoncz} onPointerCancel={() => { start.current = null }}
          onPointerMove={pochyl} onPointerLeave={(e) => { e.currentTarget.style.removeProperty("--pochyl") }}>
          <div className="kz-pochyl">
            <div className={`kz-obrot${tyl ? " tyl" : ""}`}>
              <div className="kz-strona kz-awers" aria-hidden={tyl}><Awers karta={karta} /></div>
              <div className="kz-strona kz-rewers" aria-hidden={!tyl}><Rewers karta={karta} /></div>
            </div>
          </div>
        </div>
        <button className="b2" type="button" aria-controls={id} aria-pressed={tyl} onClick={obroc}>
          <Rotate3D className="i i20" aria-hidden="true" />{tyl ? "Pokaż przód" : "Pokaż statystyki"}
        </button>
        <PrzyciskGlowny ikona={Download} disabled={pobieranie} onClick={pobierz}>
          {pobieranie ? "Tworzę obrazek…" : "Pobierz jako obrazek"}
        </PrzyciskGlowny>
        {blad && <p className="bad" role="alert">Nie udało się utworzyć obrazka. Spróbuj ponownie.</p>}
      </div>
    </dialog>
  )
}
