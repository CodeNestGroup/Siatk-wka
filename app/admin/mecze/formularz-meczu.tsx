"use client"

/**
 * Formularz meczu i wspólne elementy ekranu Mecze admina
 *
 * Co to jest: części z prototypu Claude Design (Admin.dc.html, zakładka „Mecze”) używane i w edycji
 * meczu, i w kreatorze nowego meczu: lista wyboru z szukaniem (Wybierak), pole liczby z −/+
 * (PoleLiczby), pola meczu z listą składu (FormularzMeczu) i okno potwierdzenia (OknoPotwierdzenia).
 * Eksportuje: Wybierak, PoleLiczby, FormularzMeczu, OknoPotwierdzenia, typy PolaMeczu/OsobaFormularza/
 * Potwierdzenie, pomocnicze norm, plural, dfull, mdl, rozbijHale, polaPoprawne.
 * Używany przez: app/admin/mecze/mecze-admina-ekran.tsx, app/admin/mecze/kreator-meczu.tsx.
 * Uwagi:
 * - Szukanie jak w prototypie: każde wpisane słowo musi zaczynać któreś słowo opcji (bez ogonków).
 * - Hala to tekst `location`; „Dodaj halę” skleja nazwę i adres jako „Nazwa, adres”, a lista
 *   rozdziela je z powrotem na pierwszym przecinku (bez tabeli hal w bazie — decyzja Mateusza).
 * - Nowa osoba nie ma potwierdzonej gotówki. Dopiero kliknięcie dodaje ją do listy wpłat.
 * - Przełącznik płatności jest tylko po rozpoczęciu meczu i tylko w składzie; opłaconych z depozytu
 *   nie da się przełączyć (serwer i tak ich nie zmienia).
 */
import { useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowRight, Check, ChevronDown, Info, Plus, Search, X } from "lucide-react"
import { Awatar, PrzyciskGlowny, useBlokadaPrzewijania } from "@/components/vm/ui"
import { MONG, WD, WDS, fmtD, zl } from "@/components/vm/mecz-format"
import type { ZawodnikKreatora } from "@/lib/admin-mecze"

export const norm = (s: string) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l")
export const plural = (n: number, a: string, b: string, c: string) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c)
export const dfull = (iso: string) => { const d = new Date(iso + "T12:00:00"); return d.getDate() + " " + MONG[d.getMonth()] + " " + d.getFullYear() }
export const mdl = (iso: string) => WDS[new Date(iso + "T12:00:00").getDay()] + " " + fmtD(iso)
export const rozbijHale = (s: string): [string, string] => { const i = s.indexOf(", "); return i > 0 ? [s.slice(0, i), s.slice(i + 2)] : [s, ""] }

export type PolaMeczu = { tytul: string; data: string; start: string; koniec: string; hala: string; skladka: string; pojemnosc: string }
export type OsobaFormularza = { id: string; nazwa: string; zDepozytu?: boolean }

const zlote = (n: number) => zl(n) + " zł"
export const czasZly = (p: PolaMeczu) => !!(p.start && p.koniec && p.koniec <= p.start)
export const skladkaZla = (p: PolaMeczu) => p.skladka.trim() === "" || !(Number(p.skladka) >= 0)
export const polaPoprawne = (p: PolaMeczu) => {
  const c = parseInt(p.pojemnosc, 10)
  return c >= 2 && c <= 40 && !!p.data && !!p.start && !!p.koniec && !czasZly(p) && !skladkaZla(p) && !!p.hala.trim()
}

// ───────── Wybierak: lista z szukaniem (w miejscu, jako pole albo pod przyciskiem) ─────────

type Opcja = { id: string; t: string; d?: string; tag?: string }

export function Wybierak({
  tryb, opcje, wybrana, pierwsza, ph, brak, aria, onWybierz, zostaw = false, etykieta = "", podpis = "", dodaj, przycisk,
}: {
  tryb: "inline" | "pole" | "przycisk"
  opcje: Opcja[]
  wybrana?: string
  pierwsza?: Opcja
  ph: string
  brak: string
  aria: string
  onWybierz: (id: string) => void
  zostaw?: boolean
  etykieta?: string
  podpis?: string
  dodaj?: { l: string; onZapisz: (nazwa: string, adres: string) => void }
  przycisk?: ReactNode
}) {
  const [otwarte, setOtwarte] = useState(false)
  const [q, setQ] = useState("")
  const [akt, setAkt] = useState<number | null>(null)
  const [nowa, setNowa] = useState<{ n: string; a: string } | null>(null)
  const pole = useRef<HTMLInputElement>(null)
  const pokaz = tryb === "inline" || otwarte

  const slowa = norm(q).trim().split(/\s+/).filter(Boolean)
  const trafia = (o: Opcja) => { const tw = norm([o.t, o.d, o.tag].join(" ")).split(/[^a-z0-9.#]+/).filter(Boolean); return slowa.every((w) => tw.some((t) => t.startsWith(w))) }
  const wiersze = (slowa.length || !pierwsza ? [] : [pierwsza]).concat(opcje.filter(trafia))
  const aktywny = Math.min(akt ?? Math.max(wiersze.findIndex((o) => o.id === (wybrana ?? "")), 0), Math.max(wiersze.length - 1, 0))

  useEffect(() => { if (otwarte) setTimeout(() => pole.current?.focus(), 0) }, [otwarte])

  const zamknij = () => { setOtwarte(false); setNowa(null) }
  const wybierz = (o?: Opcja) => {
    if (!o) return
    onWybierz(o.id)
    if (zostaw) { setQ(""); setAkt(0) } else if (tryb !== "inline") zamknij()
  }
  const przelacz = () => { if (otwarte) { zamknij(); return } setQ(""); setAkt(null); setNowa(null); setOtwarte(true) }

  const panel = (
    <div className="pkp">
      <label className="pkq">
        <Search className="i i18" aria-hidden="true" />
        <input
          ref={pole} value={q} placeholder={ph} aria-label={ph} autoComplete="off"
          onChange={(e) => { setQ(e.target.value); setAkt(0) }}
          onKeyDown={(e) => {
            const n = Math.max(wiersze.length, 1)
            if (e.key === "ArrowDown") { e.preventDefault(); setAkt((aktywny + 1) % n) }
            else if (e.key === "ArrowUp") { e.preventDefault(); setAkt((aktywny - 1 + n) % n) }
            else if (e.key === "Enter") { e.preventDefault(); wybierz(wiersze[aktywny]) }
            else if (e.key === "Escape" && tryb !== "inline") { e.preventDefault(); e.stopPropagation(); zamknij() }
          }}
        />
      </label>
      {dodaj && !nowa ? (
        <button type="button" className="po add" onClick={() => setNowa({ n: q.trim(), a: "" })}>
          <Plus className="i i18" aria-hidden="true" /><span className="poi"><b>{dodaj.l}</b></span>
        </button>
      ) : null}
      {dodaj && nowa ? (
        <div className="pad">
          <label className="fl">Nazwa hali<input className="in" autoFocus value={nowa.n} onChange={(e) => setNowa({ ...nowa, n: e.target.value })} placeholder="Np. Hala Sportowa ESCO" /></label>
          <label className="fl">Adres<input className="in" value={nowa.a} onChange={(e) => setNowa({ ...nowa, a: e.target.value })} placeholder="Np. ul. Sportowa 10, Jaworze" /></label>
          <div className="padf">
            <button type="button" className="b2 sm" onClick={() => setNowa(null)}>Anuluj</button>
            <PrzyciskGlowny className="sm bez" ikona={Check} disabled={!nowa.n.trim()} onClick={() => { dodaj.onZapisz(nowa.n.trim(), nowa.a.trim()); setNowa(null); setQ(""); if (tryb !== "inline") zamknij() }}>Zapisz halę</PrzyciskGlowny>
          </div>
        </div>
      ) : null}
      <div className="pol" role="listbox" aria-label={aria}>
        {wiersze.map((o, k) => (
          <button
            key={o.id || "_"} type="button" role="option" aria-selected={o.id === wybrana}
            className={`po ${o.id === wybrana ? "on" : ""} ${k === aktywny ? "act" : ""}`}
            onClick={() => wybierz(o)} onMouseEnter={() => setAkt(k)}
          >
            <span className="poi"><b>{o.t}</b>{o.d ? <small>{o.d}</small> : null}</span>
            {o.tag ? <span className="tg2">{o.tag}</span> : null}
            <Check className="i i18 pock" aria-hidden="true" />
          </button>
        ))}
        {wiersze.length === 0 ? <p className="poe">{brak}</p> : null}
      </div>
    </div>
  )

  if (tryb === "inline") return <div className="pkx">{panel}</div>
  return (
    <div className={`cb ${tryb === "przycisk" ? "rt" : ""} ${pokaz ? "open" : ""}`}>
      {tryb === "pole" ? (
        <button type="button" className="cbt" aria-haspopup="listbox" aria-expanded={otwarte} aria-label={`${aria}: ${etykieta}`} onClick={przelacz}>
          <span className="cbv"><b>{etykieta}</b>{podpis ? <small>{podpis}</small> : null}</span>
          <ChevronDown className="i i18 cbc" aria-hidden="true" />
        </button>
      ) : (
        <button type="button" className="b2 sm" aria-haspopup="listbox" aria-expanded={otwarte} onClick={przelacz}>{przycisk}</button>
      )}
      {otwarte ? (
        <>
          <button type="button" className="pkov" tabIndex={-1} aria-label="Zamknij listę" onClick={zamknij} />
          <div className={`pop ${tryb === "przycisk" ? "rt" : ""}`}>{panel}</div>
        </>
      ) : null}
    </div>
  )
}

// ───────── Pole liczby z przyciskami −/+ ─────────

export function PoleLiczby({ wartosc, onZmiana, min, max, etykieta }: { wartosc: string; onZmiana: (v: string) => void; min: number; max: number; etykieta: string }) {
  const n = parseInt(wartosc, 10)
  const ok = !isNaN(n) && n >= min && n <= max
  const baza = isNaN(n) ? min : n
  const ustaw = (v: number) => onZmiana(String(Math.min(max, Math.max(min, v))))
  return (
    <div className={`nfd ${ok ? "" : "err"}`}>
      <button type="button" className="ib" onClick={() => ustaw(baza - 1)} disabled={baza <= min} aria-label={`${etykieta}: mniej`}>−</button>
      <input
        className="nfi" type="number" inputMode="numeric" value={wartosc} aria-label={etykieta} aria-invalid={!ok}
        onChange={(e) => onZmiana(String(e.target.value).replace(/\D/g, "").slice(0, 3))}
        onBlur={() => ustaw(isNaN(n) ? min : n)}
        onWheel={(e) => { if (document.activeElement === e.currentTarget) ustaw(baza + (e.deltaY < 0 ? 1 : -1)) }}
      />
      <button type="button" className="ib" onClick={() => ustaw(baza + 1)} disabled={baza >= max} aria-label={`${etykieta}: więcej`}>+</button>
    </div>
  )
}

// ───────── Pola meczu + skład (podgląd albo edycja) ─────────

export function FormularzMeczu({
  pola, osoby, gotowka, edycja, po, zawodnicy, hale, pre, onPola, onOsoby, onPlatnosc,
}: {
  pola: PolaMeczu
  osoby: OsobaFormularza[]
  gotowka: string[]
  edycja: boolean
  po: boolean // mecz już się zaczął — w składzie widać płatności
  zawodnicy: ZawodnikKreatora[]
  hale: string[]
  pre: string
  onPola?: (p: Partial<PolaMeczu>) => void
  onOsoby?: (ids: string[]) => void
  onPlatnosc?: (id: string) => void
}) {
  const capN = parseInt(pola.pojemnosc, 10) || 0
  const sklad = osoby.slice(0, capN), rezerwa = osoby.slice(capN)
  const ids = osoby.map((o) => o.id)
  const zaplacone = (o: OsobaFormularza) => !!o.zDepozytu || gotowka.includes(o.id)
  const paidN = sklad.filter(zaplacone).length
  const [hala, adres] = rozbijHale(pola.hala)
  const listaHal = hale.includes(pola.hala) || !pola.hala ? hale : [pola.hala, ...hale]
  const dostepni = zawodnicy.filter((z) => !ids.includes(z.id))
  const zle = czasZly(pola)

  const wiersz = (o: OsobaFormularza, n: string, res: boolean) => {
    const zap = zaplacone(o)
    return (
      <div role="listitem" className={`trw ${res ? "res" : ""}`} key={o.id}>
        <span className={`tno ${res ? "res" : ""}`}>{n}</span>
        <Awatar nazwa={o.nazwa} rozmiar="sm" />
        <span className="trn"><b>{o.nazwa}</b></span>
        {po && !res ? (
          edycja && !o.zDepozytu
            ? <button type="button" className={`chip pay ${zap ? "ok" : "no"}`} aria-pressed={zap} aria-label={`Wpłata gotówką — ${o.nazwa}`} onClick={() => onPlatnosc?.(o.id)}>{zap ? "Zapłacone" : "Niezapłacone"}</button>
            : <span className={`chip pay ro ${zap ? "ok" : "no"}`} title={o.zDepozytu ? "Opłacone z depozytu" : undefined}>{zap ? "Zapłacone" : "Niezapłacone"}</span>
        ) : null}
        {edycja ? (
          <button type="button" className="ib sm" onClick={() => onOsoby?.(ids.filter((x) => x !== o.id))} aria-label={`Wypisz ze składu: ${o.nazwa}`}>
            <X className="i i18" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    )
  }

  return (
    <>
      {edycja ? (
        <div className="edf f4">
          <label className="fl s4">Tytuł<input className="in" value={pola.tytul} onChange={(e) => onPola?.({ tytul: e.target.value })} placeholder="Bez tytułu" maxLength={80} /></label>
          <label className="fl s2">Data<input className="in" type="date" value={pola.data} onChange={(e) => { if (e.target.value) onPola?.({ data: e.target.value }) }} /></label>
          <label className="fl">Początek<input className="in" type="time" value={pola.start} onChange={(e) => onPola?.({ start: e.target.value })} /></label>
          <div className="fl">
            <label htmlFor={`${pre}-end`}>Koniec</label>
            <input id={`${pre}-end`} className={`in ${zle ? "err" : ""}`} type="time" value={pola.koniec} onChange={(e) => onPola?.({ koniec: e.target.value })} aria-invalid={zle} />
            {zle ? <span className="fe" role="alert">Koniec musi być po początku.</span> : null}
          </div>
          <div className="fl s2">
            <span id={`${pre}-hl`}>Hala</span>
            <Wybierak
              tryb="pole" aria="Hala" etykieta={hala || "Wybierz halę"} podpis={adres} wybrana={pola.hala}
              opcje={listaHal.map((h) => { const [t, d] = rozbijHale(h); return { id: h, t, d } })}
              ph="Szukaj hali po nazwie albo adresie" brak="Żadna hala nie pasuje. Dodaj ją przyciskiem powyżej."
              onWybierz={(id) => onPola?.({ hala: id })}
              dodaj={{ l: "Dodaj halę", onZapisz: (n, a) => onPola?.({ hala: a ? n + ", " + a : n }) }}
            />
          </div>
          <label className="fl">Składka (zł)<input className={`in ${skladkaZla(pola) ? "err" : ""}`} type="number" min={0} inputMode="numeric" value={pola.skladka} onChange={(e) => onPola?.({ skladka: e.target.value })} /></label>
          <div className="fl"><span>Limit miejsc</span><PoleLiczby wartosc={pola.pojemnosc} onZmiana={(v) => onPola?.({ pojemnosc: v })} min={2} max={40} etykieta="Limit miejsc" /></div>
        </div>
      ) : (
        <div className="edf f4">
          <div className="fl s4"><span>Tytuł</span><span className={`fv ${pola.tytul ? "" : "mut3"}`}><span className="fvt">{pola.tytul || "Bez tytułu"}</span></span></div>
          <div className="fl s2"><span>Data</span><span className="fv"><span className="fvt">{WD[new Date(pola.data + "T12:00:00").getDay()] + ", " + dfull(pola.data)}</span></span></div>
          <div className="fl"><span>Początek</span><span className="fv"><span className="fvt">{pola.start}</span></span></div>
          <div className="fl"><span>Koniec</span><span className="fv"><span className="fvt">{pola.koniec}</span></span></div>
          <div className="fl s2"><span>Hala</span><span className="fv"><span className="fvt">{hala}</span>{adres ? <span className="fvs">{adres}</span> : null}</span></div>
          <div className="fl"><span>Składka</span><span className="fv"><span className="fvt">{zlote(Number(pola.skladka) || 0)}</span></span></div>
          <div className="fl"><span>Limit miejsc</span><span className="fv"><span className="fvt">{capN + " " + plural(capN, "miejsce", "miejsca", "miejsc")}</span></span></div>
        </div>
      )}
      <div className="eds">
        <div className="edsh">
          <h3 className="h3">Skład</h3>
          <span className="num">{sklad.length}<span className="mut3">/{capN || pola.pojemnosc}</span></span>
          <span className="mut3 sqt">{po ? `Zapłaciło ${paidN} z ${sklad.length}` : rezerwa.length ? `Rezerwa: ${rezerwa.length}` : ""}</span>
          <span className="sp" />
          {edycja ? (
            <Wybierak
              tryb="przycisk" aria="Zawodnicy do dodania" zostaw
              przycisk={<><Plus className="i i18" aria-hidden="true" /> Dodaj zawodnika</>}
              opcje={dostepni.map((z) => ({ id: z.id, t: z.nazwa, tag: z.kolejka ? "#" + z.kolejka : "Pozostali" }))}
              ph="Szukaj zawodnika" brak={dostepni.length ? "Nikt nie pasuje do wpisanego tekstu." : "Wszyscy aktywni są już w składzie."}
              onWybierz={(id) => onOsoby?.(ids.concat([id]))}
            />
          ) : null}
        </div>
        <div className="rlist full" role="list" aria-label="Skład">
          {sklad.map((o, k) => wiersz(o, String(k + 1), false))}
          {rezerwa.length ? <div role="listitem" className="trw hd"><span className="rsh">Rezerwa</span><span className="rshn">{rezerwa.length}</span></div> : null}
          {rezerwa.map((o, k) => wiersz(o, "R" + (k + 1), true))}
        </div>
        {osoby.length === 0 ? <p className="mut3 emp">Skład jest pusty.</p> : null}
      </div>
    </>
  )
}

// ───────── Okno potwierdzenia ─────────

export type Potwierdzenie = {
  kicker: string
  tytul: string
  linie?: string[]
  diff?: { l: string; a?: string; b: string }[]
  pole?: { l: string; ph: string }
  uwaga?: string
  nie: string
  tak: string
  niebezpieczne?: boolean
  onTak: (pole: string) => void
}

export function OknoPotwierdzenia({ dane, onZamknij, zajety }: { dane: Potwierdzenie | null; onZamknij: () => void; zajety: boolean }) {
  const [pole, setPole] = useState("")
  const nie = useRef<HTMLButtonElement>(null)
  useBlokadaPrzewijania(!!dane)
  // Rodzic buduje `dane` przy każdym renderze — efekt zależy od treści, nie od obiektu,
  // inaczej każde wpisane słowo powodu czyściłoby pole.
  const klucz = dane ? dane.kicker + "|" + dane.tytul : ""
  useEffect(() => {
    if (!klucz) return
    setPole("")
    const poprzedni = document.activeElement as HTMLElement | null
    const t = setTimeout(() => nie.current?.focus({ preventScroll: true }), 40)
    return () => { clearTimeout(t); poprzedni?.focus?.({ preventScroll: true }) }
  }, [klucz])
  if (!dane) return null
  return (
    <div className="ov" role="alertdialog" aria-modal="true" aria-labelledby="dgh" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onZamknij() } }}>
      <button type="button" className="ovb" aria-label="Zamknij okno" tabIndex={-1} onClick={onZamknij} />
      <section className="card dlg dgd">
        <p className="tkl">{dane.kicker}</p>
        <h2 id="dgh" className="dgt">{dane.tytul}</h2>
        {(dane.linie ?? []).map((l, i) => <p className="dgl" key={i}>{l}</p>)}
        {dane.diff?.length ? (
          <dl className="dfl">
            {dane.diff.map((d, i) => (
              <div className="dfr" key={i}><dt>{d.l}</dt><dd>{d.a ? <><s>{d.a}</s><ArrowRight className="i i18" aria-hidden="true" /></> : null}<b>{d.b}</b></dd></div>
            ))}
          </dl>
        ) : null}
        {dane.pole ? <label className="fl" style={{ marginTop: 16 }}>{dane.pole.l}<input className="in" value={pole} maxLength={300} onChange={(e) => setPole(e.target.value)} placeholder={dane.pole.ph} /></label> : null}
        {dane.uwaga ? <p className="nf" style={{ marginTop: 16 }}><Info className="i i18" aria-hidden="true" />{dane.uwaga}</p> : null}
        <div className="dft">
          <button ref={nie} type="button" className="b2" onClick={onZamknij}>{dane.nie}</button>
          <PrzyciskGlowny className={dane.niebezpieczne ? "dng" : ""} disabled={zajety} onClick={() => dane.onTak(pole)}>{dane.tak}</PrzyciskGlowny>
        </div>
      </section>
    </div>
  )
}
