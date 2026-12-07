"use client"

/**
 * Zawodnicy — ekran (nowy wygląd)
 *
 * Co to jest: zakładka „Zawodnicy” z prototypu (Main.dc.html, widok „zaw”): duża karta zalogowanego
 * zawodnika (statystyki, ostatnie 10 meczów, koszulka z inicjałami) i siatka pozostałych; klik
 * w kartę otwiera okno ze szczegółami zawodnika.
 * Eksportuje: ZawodnicyEkran({ dane }).
 * Używany przez: app/zawodnicy/page.tsx.
 * Uwagi:
 * - Dane liczy serwer (lib/zawodnicy.ts); ekran tylko rysuje.
 * - Duża karta = zalogowany (jak w prototypie); gdy nie jest aktywny — pierwszy z listy.
 * - „Edytuj profil” prowadzi do /settings (Ustawienia w nowym wyglądzie jeszcze nie ma).
 */
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { ChevronRight, Pencil, Star, X } from "lucide-react"
import type { ListaZawodnikow, Zawodnik } from "@/lib/zawodnicy"
import { Awatar, useBlokadaPrzewijania } from "@/components/vm/ui"

const odm = (n: number, a: string, b: string, c: string) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c)
const inicjaly = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join("").toUpperCase()
const proc = (z: Zawodnik, rozegrane: number) => (rozegrane ? Math.round((z.mecze / rozegrane) * 100) + "%" : "—")
const tag = (z: Zawodnik) => (z.pozycja != null ? "#" + z.pozycja : "")

function Szczegoly({ z, rozegrane, ja, idTytulu, tytulJakoH2 }: { z: Zawodnik; rozegrane: number; ja: boolean; idTytulu: string; tytulJakoH2?: boolean }) {
  const staty = [
    { l: "Mecze", v: String(z.mecze) },
    { l: "Frekwencja", v: proc(z, rozegrane) },
    { l: "MVP", v: String(z.mvp) },
    ...(ja && z.oplacone != null ? [{ l: "Opłacone", v: `${z.oplacone}/${z.mecze}` }] : []),
  ]
  const obecnych = z.ostatnie.filter(Boolean).length
  const Tytul = tytulJakoH2 ? "h2" : "h3"
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 16, minWidth: 0, paddingRight: tytulJakoH2 ? 44 : 0 }}>
        <Awatar nazwa={z.nazwa} rozmiar="lg" />
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Tytul id={idTytulu} style={{ margin: 0, font: "400 30px/1.15 'Instrument Sans',system-ui,sans-serif", letterSpacing: "-.015em" }}>{z.nazwa}</Tytul>
            <span className="tg2">{tag(z)}</span>
          </div>
          <div className="mut3" style={{ fontSize: 14 }}>{z.pozycja != null ? `Stały skład, pozycja #${z.pozycja}` : "Zawodnik spoza stałego składu"}</div>
        </div>
      </div>
      <dl className="zst">
        {staty.map((t) => (
          <div key={t.l}><dt className="mut3" style={{ fontSize: 13 }}>{t.l}</dt><dd className="num" style={{ margin: "4px 0 0", fontSize: 32, lineHeight: 1 }}>{t.v}</dd></div>
        ))}
      </dl>
      {z.ostatnie.length ? (
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span className="mut3" style={{ fontSize: 13 }}>{z.ostatnie.length === 10 ? "Ostatnie 10 meczów" : `Rozegrane mecze (${z.ostatnie.length})`}</span>
          <span role="img" aria-label={`Obecność w ostatnich ${z.ostatnie.length} meczach: ${obecnych} z ${z.ostatnie.length}`} style={{ display: "flex", gap: 5 }}>
            {z.ostatnie.map((v, k) => (
              <span key={k} style={{ width: 16, height: 16, borderRadius: 4, background: v ? "var(--ink)" : "transparent", border: `1.5px solid ${v ? "var(--ink)" : "var(--ln2)"}` }} />
            ))}
          </span>
        </div>
      ) : null}
    </>
  )
}

function Koszulka({ z, ja }: { z: Zawodnik; ja: boolean }) {
  return (
    <figure className="zfig" aria-hidden="true">
      <div className="zjw">
        <svg viewBox="0 0 240 220" style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }}>
          <path d="M40 150L120 110L200 150L120 190Z" style={{ fill: "var(--sf)" }} />
          <path d="M40 150L120 190L120 212L40 172Z" style={{ fill: "var(--ln)" }} />
          <path d="M120 190L200 150L200 172L120 212Z" style={{ fill: "var(--ln2)" }} />
          <ellipse cx="120" cy="157" rx="50" ry="12" style={{ fill: "rgba(6,12,44,.22)" }} />
          <g className={`bj ${ja ? "me" : "pl"}`} transform="translate(64.8 59.1) scale(4.6)">
            <path className="jb" d="M7.5 2.5L3 4.6L1 9L4.6 10.6L5.6 9.4V21.5H18.4V9.4L19.4 10.6L23 9L21 4.6L16.5 2.5C15.7 4.6 14.1 5.5 12 5.5C9.9 5.5 8.3 4.6 7.5 2.5Z" />
            <text className="jn" x="12" y="17.8" style={{ fontSize: 7 }}>{inicjaly(z.nazwa)}</text>
          </g>
        </svg>
      </div>
    </figure>
  )
}

export function ZawodnicyEkran({ dane }: { dane: ListaZawodnikow }) {
  const { zawodnicy, rozegrane, ja } = dane
  const duzy = zawodnicy.find((z) => z.id === ja) ?? zawodnicy[0] ?? null
  const reszta = zawodnicy.filter((z) => z !== duzy)
  const [otwarty, setOtwarty] = useState<Zawodnik | null>(null)
  const zamknij = useRef<HTMLButtonElement>(null)
  useBlokadaPrzewijania(!!otwarty)

  useEffect(() => {
    if (!otwarty) return
    const poprzedni = document.activeElement as HTMLElement | null
    const t = setTimeout(() => zamknij.current?.focus({ preventScroll: true }), 40)
    return () => { clearTimeout(t); poprzedni?.focus?.({ preventScroll: true }) }
  }, [otwarty])

  return (
    <>
      <div className="vhd"><h2 className="h2">Zawodnicy</h2></div>

      {duzy ? (
        <section className="card" aria-labelledby="zbn" style={{ marginBottom: 16, padding: 28, display: "flex", flexWrap: "wrap", gap: "24px 40px" }}>
          <div style={{ flex: "999 1 420px", minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
            <Szczegoly z={duzy} rozegrane={rozegrane} ja={duzy.id === ja} idTytulu="zbn" />
            {duzy.id === ja ? (
              <div><Link href="/settings" className="b2"><Pencil className="i" aria-hidden="true" />Edytuj profil</Link></div>
            ) : null}
          </div>
          <Koszulka z={duzy} ja={duzy.id === ja} />
        </section>
      ) : null}

      {reszta.length ? (
        <div role="list" className="zgrid">
          {reszta.map((z) => (
            <div key={z.id} role="listitem" className="card zc">
              <button type="button" className="zcb" onClick={() => setOtwarty(z)} aria-label={`Szczegóły zawodnika: ${z.nazwa}`}>
                <Awatar nazwa={z.nazwa} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span className="zcn">{z.nazwa}</span>
                    {z.mvpOstatniego ? <Star className="i" role="img" aria-label="MVP ostatniego meczu" /> : null}
                  </span>
                  <span className="mut3" style={{ display: "block", fontSize: 13 }}>
                    {rozegrane ? `${z.mecze} z ${rozegrane} ${odm(rozegrane, "meczu", "meczów", "meczów")}, ${proc(z, rozegrane)}` : "Brak rozegranych meczów"}
                  </span>
                </span>
                <span className="tg2">{tag(z)}</span>
                <ChevronRight className="i i18 zca" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {!duzy ? (
        <div className="card" style={{ padding: "40px 24px", display: "flex", flexDirection: "column", alignItems: "center", gap: 12, textAlign: "center" }}>
          <svg viewBox="0 0 120 90" aria-hidden="true" style={{ width: 120, height: 90 }}>
            <path d="M60 10 100 32 60 54 20 32Z" style={{ fill: "var(--sk)", stroke: "var(--edge)" }} />
            <path d="M20 32 60 54V84L20 62Z" style={{ fill: "var(--ln)" }} />
            <path d="M100 32 60 54V84L100 62Z" style={{ fill: "var(--ln2)" }} />
            <path d="M20 32 60 54 100 32" style={{ fill: "none", stroke: "var(--tx3)", strokeWidth: 1.2 }} />
          </svg>
          <p style={{ margin: 0 }}>Brak aktywnych zawodników.</p>
        </div>
      ) : null}

      {otwarty ? (
        <div className="ov" role="dialog" aria-modal="true" aria-labelledby="zpn" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setOtwarty(null) } }}>
          <button type="button" className="ovb" aria-label="Zamknij okno zawodnika" tabIndex={-1} onClick={() => setOtwarty(null)} />
          <div className="dlg zpd">
            <button ref={zamknij} type="button" className="xb xbc" onClick={() => setOtwarty(null)} aria-label="Zamknij okno (Esc)" title="Zamknij (Esc)">
              <X className="i i24" aria-hidden="true" />
            </button>
            <div className="zpw">
              <div style={{ flex: "999 1 340px", minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
                <Szczegoly z={otwarty} rozegrane={rozegrane} ja={otwarty.id === ja} idTytulu="zpn" tytulJakoH2 />
              </div>
              <Koszulka z={otwarty} ja={otwarty.id === ja} />
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
