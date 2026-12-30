"use client"

/**
 * KreatorMeczu — kreator nowego meczu na ekranie Mecze admina (AdminNowyMecz z prototypu)
 *
 * Co to jest: pięć kroków na bazie prototypu Claude Design (Admin.dc.html, zakładka „Mecze”, „Nowy mecz”):
 * Szablon → Termin (data, godziny i powtarzanie w jednym kroku — uwagi z testów, krótszy kreator) →
 * Składka i skład → Miejsce → Podsumowanie (pola do poprawienia, skład, terminy i informacja o powiadomieniu).
 * Eksportuje: KreatorMeczu, nowyKreator(dane), wDates, typ StanKreatora.
 * Używany przez: app/admin/mecze/mecze-admina-ekran.tsx w oknie „Nowy mecz”.
 * Uwagi:
 * - Szablony liczy serwer z ostatnich meczów (bez tabeli szablonów — decyzja Mateusza), więc
 *   przycisku „Zapisz jako szablon” z prototypu nie ma. Wybór szablonu ustawia też datę na
 *   najbliższy taki dzień tygodnia.
 * - „Stały skład” = zawodnicy z players.is_core_roster wg core_order (pierwsze `limit` miejsc to
 *   skład, reszta rezerwa); „Niestandardowy” pozwala dobrać osoby i ułożyć kolejność przeciąganiem.
 * - Ostrzeżenie o zajętej hali w kroku Termin stoi poza polami: na telefonie przewijają się same pola,
 *   więc zostaje widoczne nad stopką.
 * - Kreator nie potwierdza gotówki. Przy tworzeniu meczu składkę może pokryć depozyt.
 * - Każdy termin to osobny mecz z tym samym składem (zapis w lib/admin-mecze.ts, dodajMecze).
 * - Kto zgłosił okres nieobecności (ZawodnikKreatora.nieobecny), nie trafia do meczów w tych dniach; jego miejsce
 *   zajmuje następny z listy. Kroki 3 i 5 mówią, kogo i kiedy to dotyczy. Decyduje serwer (dodajMecze), a dopisać
 *   taką osobę mimo to można potem w składzie meczu.
 * - „Popraw nazwę hali” w kroku Miejsce zmienia nazwę wybranej hali we wszystkich meczach
 *   (onZmienHale → /api/admin/mecze/hala). Hale to tylko tekst matches.location, bez osobnej tabeli.
 */
import { useEffect, useRef, useState } from "react"
import { ArrowRight, Bell, GripVertical, Pencil, Plus, Search, X } from "lucide-react"
import { PrzyciskAkcji, type Faza } from "@/components/vm/przycisk-akcji"
import { Awatar, Segmenty } from "@/components/vm/ui"
import { WD, addDays, addM, dzienTyg, dfull } from "@/components/vm/mecz-format"
import type { DaneMeczowAdmina } from "@/lib/admin-mecze"
import { FormularzMeczu, PoleLiczby, Wybierak, bezKolka, czasZly, mdl, norm, plural, rozbijHale, skladkaZla, zajeteDaty, type PolaMeczu } from "./formularz-meczu"

type Czestosc = "one" | "w1" | "w2" | "m1"
const FREQ: { id: Czestosc; l: string; d: number }[] = [{ id: "one", l: "Jednorazowo", d: 0 }, { id: "w1", l: "Co tydzień", d: 7 }, { id: "w2", l: "Co 2 tygodnie", d: 14 }, { id: "m1", l: "Co miesiąc", d: -1 }]
const STEPS = ["Szablon", "Termin", "Składka i skład", "Miejsce", "Podsumowanie"]

export type StanKreatora = {
  step: number
  max: number
  tpl: string | null
  f: PolaMeczu & { freq: Czestosc; count: string }
  mode: "std" | "cus"
  sel: string[] | null
  cq: string
  dragI: string | null
  overI: string | null
}

const najblizszy = (dzis: string, dzien: number) => { let d = addDays(dzis, 1); while (dzienTyg(d) !== dzien) d = addDays(d, 1); return d }

export function nowyKreator(dane: DaneMeczowAdmina): StanKreatora {
  const t = dane.szablony[0]
  return {
    step: 1, max: 1, tpl: t?.id ?? null,
    f: {
      tytul: "", data: t ? najblizszy(dane.dzis, t.dzien) : addDays(dane.dzis, 1),
      start: t?.start ?? "19:00", koniec: t?.koniec ?? "21:00", hala: t?.hala ?? dane.hale[0] ?? "Hala Sportowa ESCO Jaworze",
      skladka: String(t?.skladka ?? 25), pojemnosc: String(t?.pojemnosc ?? 12), freq: "one", count: "4",
    },
    mode: "std", sel: null, cq: "", dragI: null, overI: null,
  }
}

export function wDates(f: StanKreatora["f"]) {
  const fr = FREQ.find((x) => x.id === f.freq) ?? FREQ[0]
  const n = fr.id === "one" ? 1 : Math.min(26, Math.max(1, parseInt(f.count, 10) || 1))
  const out: string[] = []
  for (let k = 0; k < n; k++) out.push(fr.d > 0 ? addDays(f.data, fr.d * k) : fr.d < 0 ? addM(f.data, k) : f.data)
  return out
}

export function KreatorMeczu({ w, setW, dane, faza, onAnuluj, onDodaj, onZmienHale }: {
  w: StanKreatora
  setW: (fn: (w: StanKreatora) => StanKreatora) => void
  dane: DaneMeczowAdmina
  faza: Faza
  onAnuluj: () => void
  onDodaj: (body: Record<string, unknown>) => void
  onZmienHale: (stara: string, nowa: string, gotowe: () => void) => void
}) {
  const kroki = useRef<HTMLOListElement>(null)
  useEffect(() => {
    kroki.current?.closest(".dlg")?.scrollTo(0, 0)
    kroki.current?.querySelector<HTMLButtonElement>('[aria-current="step"]')?.focus({ preventScroll: true })
  }, [w.step])
  const f = w.f
  const nazwa = (id: string) => dane.zawodnicy.find((z) => z.id === id)?.nazwa ?? "Zawodnik"
  const staly = dane.zawodnicy.filter((z) => z.kolejka).map((z) => z.id)
  const sel = w.mode === "cus" ? w.sel ?? staly : staly
  const capN = parseInt(f.pojemnosc, 10) || 2
  const dates = wDates(f), nD = dates.length
  const fr = FREQ.find((x) => x.id === f.freq) ?? FREQ[0]
  const zajete = zajeteDaty(dane.mecze, f)
  const konflikt = dates.some((d) => zajete.has(d))
  // Po pojawieniu się ostrzeżenia pole z fokusem może wypaść poza niższy obszar przewijania.
  useEffect(() => {
    if (w.step !== 2 || !konflikt || !window.matchMedia("(max-width: 900px)").matches) return
    const pole = document.activeElement
    if (pole?.closest(".ma-termin .wzb")) pole.scrollIntoView({ block: "nearest" })
  }, [w.step, konflikt])

  // Przeliczamy całą serię od nowa, także przy powtarzaniu co miesiąc.
  const propozycja = konflikt ? Array.from({ length: 52 }, (_, i) => addDays(f.data, 7 * (i + 1)))
    .find((data) => wDates({ ...f, data }).every((d) => !zajete.has(d))) : undefined

  const ws = (p: Partial<StanKreatora>) => setW((x) => ({ ...x, ...p }))
  const wf = (p: Partial<StanKreatora["f"]>, keepTpl = false) => setW((x) => ({ ...x, f: { ...x.f, ...p }, tpl: keepTpl ? x.tpl : null }))
  const ustawSklad = (ids: string[]) => ws({ sel: ids, mode: "cus" })

  const ok = (k: number): boolean => {
    const cap = parseInt(f.pojemnosc, 10), cnt = parseInt(f.count, 10)
    if (k === 2) return !!(f.data && f.start && f.koniec && f.koniec > f.start) && (f.freq === "one" || (cnt >= 2 && cnt <= 26))
    if (k === 3) return !skladkaZla(f) && cap >= 2 && cap <= 40
    if (k === 4) return !!f.hala.trim()
    if (k === 5) return !konflikt && [2, 3, 4].every(ok)
    return true
  }
  const dalej = () => {
    if (!ok(w.step)) return
    if (w.step < 5) { ws({ step: w.step + 1, max: Math.max(w.max, w.step + 1) }); return }
    onDodaj({ tytul: f.tytul.trim(), daty: dates, start: f.start, koniec: f.koniec, hala: f.hala, skladka: Number(f.skladka), pojemnosc: Number(f.pojemnosc), osoby: sel })
  }

  const ostrzezenie = konflikt && (
    <div className="ma-konflikt" role="status">
      <strong>Hala jest już zajęta · {rozbijHale(f.hala)[0]}</strong>
      <span>{dates.filter((d) => zajete.has(d)).map(mdl).join(", ")}. Zmień termin, godziny lub halę.</span>
      {propozycja && <button type="button" className="lk" onClick={() => wf({ data: propozycja }, true)}>
        {nD > 1 ? "Przesuń serię od " : "Przenieś na "}{dfull(propozycja)}
      </button>}
    </div>
  )
  // Wsteczny mecz bywa potrzebny (zaległe rozliczenie), dlatego tylko ostrzegamy.
  const miniony = f.data < dane.dzis && (
    <div className="ma-konflikt" role="status">
      <strong>Ta data już minęła · {dfull(f.data)}</strong>
      <span>Mecz trafi od razu do rozliczenia, a zawodnicy nie będą mogli się na niego zapisać.</span>
    </div>
  )
  const listaTerminow = (
    <div className="fl">
      <span>{nD === 1 ? "Jeden mecz: " + dfull(dates[0]) : `${nD} ${plural(nD, "mecz", "mecze", "meczów")}, ${fr.l.toLowerCase()}, do ${dfull(dates[nD - 1])}`}</span>
      <div className="pills" aria-label="Terminy">{dates.map((d) => <span className="chip" data-zajety={zajete.has(d)} key={d}>{mdl(d)}</span>)}</div>
      {w.step === 5 && ostrzezenie}
      {miniony}
    </div>
  )
  const pominieci = sel.map((id) => {
    const okresy = dane.zawodnicy.find((z) => z.id === id)?.nieobecny ?? []
    return { id, daty: dates.filter((d) => okresy.some((o) => d >= o.od && d <= o.do)) }
  }).filter((p) => p.daty.length > 0)
  const powiadomieni = sel.length - pominieci.filter((p) => p.daty.length === nD).length
  const nieobecni = pominieci.length > 0 && (
    <div className="ma-konflikt" role="status">
      <strong>Zgłoszona nieobecność · {pominieci.length}</strong>
      {pominieci.map((p) => <span key={p.id}>{nazwa(p.id)}: {nD > 1 && p.daty.length === nD ? "wszystkie terminy" : p.daty.map(mdl).join(", ")}</span>)}
      <span className="mut3">W tych terminach nie trafią do składu, wejdzie następna osoba z listy.</span>
    </div>
  )
  const czestosc = <Segmenty etykieta="Powtarzanie" opcje={FREQ.map((x) => ({ id: x.id, l: x.l }))} wartosc={f.freq} onZmiana={(id) => wf({ freq: id, count: id === "one" ? f.count : String(Math.max(2, parseInt(f.count, 10) || 4)) }, true)} />
  const liczbaTerminow = <PoleLiczby wartosc={f.count} onZmiana={(v) => wf({ count: v }, true)} min={2} max={26} etykieta="Liczba terminów" />

  // Krok 3, skład niestandardowy
  const cq = norm(w.cq).trim()
  const dostepni = dane.zawodnicy.filter((z) => !sel.includes(z.id) && (!cq || norm(z.nazwa).includes(cq)))
  const przenies = (i: string | null, j: string) => {
    if (i === null || i === j) { ws({ dragI: null, overI: null }); return }
    const from = sel.indexOf(i), to = sel.indexOf(j), bez = sel.filter((x) => x !== i), jk = bez.indexOf(j)
    bez.splice(from >= 0 && from < to ? jk + 1 : jk, 0, i)
    ws({ sel: bez, mode: "cus", dragI: null, overI: null })
  }

  return (
    <section className={`ed ma-kreator${w.step === 2 ? " ma-termin" : ""}`} aria-label="Kreator meczu" inert={faza !== ""}>
      <ol ref={kroki} data-krok={`${w.step} z ${STEPS.length} · ${STEPS[w.step - 1]}`} className="stp" aria-label="Kroki kreatora">
        {STEPS.map((l, k) => (
          <li key={l} className={`sti ${w.step === k + 1 ? "on" : k + 1 < w.step ? "dn" : ""}`}>
            <button type="button" className="stb" aria-label={`Krok ${k + 1} z ${STEPS.length} · ${l}`} disabled={k + 1 > w.max} aria-current={w.step === k + 1 ? "step" : undefined} onClick={() => { if (k + 1 <= w.max) ws({ step: k + 1 }) }}>
              <span className="stn">{k + 1}</span><span className="stl">{l}</span>
            </button>
          </li>
        ))}
      </ol>

      {w.step === 1 ? (
        <div className="wzb">
          <div className="fl">
            <span>Szablon</span>
            <Wybierak
              tryb="inline" aria="Szablony" wybrana={w.tpl ?? ""} pierwsza={{ id: "", t: "Bez szablonu" }}
              opcje={dane.szablony.map((t) => ({ id: t.id, t: `${WD[t.dzien]}, mecz ${t.start}`, d: `${t.start}–${t.koniec}, ${rozbijHale(t.hala)[0]}, ${t.skladka} zł, ${t.pojemnosc} ${plural(t.pojemnosc, "miejsce", "miejsca", "miejsc")}` }))}
              ph="Szukaj szablonu" brak="Żaden szablon nie pasuje do wpisanego tekstu."
              onWybierz={(id) => {
                const t = dane.szablony.find((x) => x.id === id)
                setW((x) => ({ ...x, tpl: id || null, f: t ? { ...x.f, start: t.start, koniec: t.koniec, hala: t.hala, skladka: String(t.skladka), pojemnosc: String(t.pojemnosc), data: dzienTyg(x.f.data) === t.dzien ? x.f.data : najblizszy(dane.dzis, t.dzien) } : x.f }))
              }}
            />
          </div>
          <label className="fl">Tytuł (opcjonalnie)<input className="in" value={f.tytul} maxLength={80} onChange={(e) => wf({ tytul: e.target.value }, true)} placeholder="Np. Turniej noworoczny" /></label>
        </div>
      ) : null}

      {w.step === 2 ? (
        <div className="wzb">
          <div className="edf f3">
            <label className="fl">Data<input className="in" type="date" value={f.data} onChange={(e) => { if (e.target.value) wf({ data: e.target.value }, true) }} /></label>
            <label className="fl">Początek<input className="in" type="time" value={f.start} onChange={(e) => wf({ start: e.target.value })} /></label>
            <div className="fl">
              <label htmlFor="wz-end">Koniec</label>
              <input id="wz-end" className={`in ${czasZly(f) ? "err" : ""}`} type="time" value={f.koniec} onChange={(e) => wf({ koniec: e.target.value })} aria-invalid={czasZly(f)} />
              {czasZly(f) ? <span className="fe" role="alert">Koniec musi być po początku.</span> : null}
            </div>
          </div>
          <div className="r2">
            <div className="fl"><span>Powtarzanie</span>{czestosc}</div>
            {f.freq !== "one" ? <div className="fl"><span>Liczba terminów</span>{liczbaTerminow}</div> : null}
          </div>
          {listaTerminow}
        </div>
      ) : null}

      {w.step === 2 && ostrzezenie}

      {w.step === 3 ? (
        <div className="wzb">
          <div className="edf f4">
            <label className="fl">Składka (zł)<input className={`in ${skladkaZla(f) ? "err" : ""}`} type="number" min={0} inputMode="numeric" onWheel={bezKolka} value={f.skladka} onChange={(e) => wf({ skladka: e.target.value })} /></label>
            <div className="fl"><span>Limit miejsc</span><PoleLiczby wartosc={f.pojemnosc} onZmiana={(v) => wf({ pojemnosc: v })} min={2} max={40} etykieta="Limit miejsc" /></div>
          </div>
          <div className="fl">
            <span>Skład</span>
            <Segmenty etykieta="Skład" opcje={[{ id: "std", l: "Stały skład" }, { id: "cus", l: "Niestandardowy" }]} wartosc={w.mode} onZmiana={(id) => ws(id === "cus" ? { mode: "cus", sel: w.sel ?? staly } : { mode: "std" })} />
          </div>
          {nieobecni}
          {w.mode === "std" ? (
            <div className="pkc">
              <div className="pkh"><span className="lbl">Stały skład</span><span className="mut3">{Math.min(staly.length, capN)} w składzie{staly.length > capN ? `, ${staly.length - capN} na rezerwie` : ""}</span></div>
              <div className="rlist full" role="list">
                {staly.map((id, k) => (
                  <div role="listitem" className={`trw ${k < capN ? "" : "res"}`} key={id}><span className={`tno ${k < capN ? "" : "res"}`}>{k < capN ? k + 1 : "R" + (k - capN + 1)}</span><Awatar nazwa={nazwa(id)} rozmiar="sm" /><span className="trn"><b>{nazwa(id)}</b></span></div>
                ))}
              </div>
              {staly.length === 0 ? <p className="mut3 emp">Stały skład jest pusty — ustaw go na ekranie Zawodnicy (karta zawodnika → Edytuj → Kolejka powołań) albo wybierz „Niestandardowy”. Możesz też przejść dalej, wtedy zawodnicy zapiszą się sami.</p> : null}
            </div>
          ) : (
            <div className="pk">
              <div className="pkc">
                <div className="pkh"><span className="lbl">Do wyboru</span><span className="mut3 tn">{dostepni.length}</span></div>
                <label className="sq sm"><Search className="i i18" aria-hidden="true" /><input value={w.cq} onChange={(e) => ws({ cq: e.target.value })} placeholder="Szukaj zawodnika" aria-label="Szukaj zawodnika" autoComplete="off" /></label>
                <div role="list" className="pkl">
                  {dostepni.map((z) => (
                    <button type="button" className="pkr" key={z.id} onClick={() => ustawSklad(sel.concat([z.id]))}>
                      <Awatar nazwa={z.nazwa} rozmiar="sm" />
                      <span className="trn"><b>{z.nazwa}</b><small>{z.kolejka ? "Kolejka: #" + z.kolejka : "Pozostali aktywni"}</small></span>
                      <Plus className="i i18" aria-hidden="true" />
                    </button>
                  ))}
                  {dostepni.length === 0 ? <p className="poe">Nikt nie pasuje do wpisanego tekstu albo wszyscy są już w składzie.</p> : null}
                </div>
              </div>
              <div className="pkc">
                <div className="pkh">
                  <span className="lbl">Skład</span><span className="mut3 tn">{Math.min(sel.length, capN)}/{capN}</span><span className="sp" />
                  <button type="button" className="lk" onClick={() => ustawSklad(staly.slice())}>Wstaw stały skład</button>
                  <button type="button" className="lk" onClick={() => ustawSklad([])}>Wyczyść</button>
                </div>
                <div role="list" className="pkl">
                  {sel.map((id, k) => (
                    <div key={id} style={{ display: "contents" }}>
                      {k === capN ? <div className="pkhd">Rezerwa <span className="tn">{sel.length - capN}</span></div> : null}
                      <div
                        role="listitem" draggable
                        className={`pkr2 ${k < capN ? "" : "res"} ${w.dragI === id ? "drag" : ""} ${w.overI === id && w.dragI !== id ? "over" : ""}`}
                        onDragStart={(e) => { try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id) } catch { /* przeglądarka bez dataTransfer */ } ws({ dragI: id }) }}
                        onDragOver={(e) => { e.preventDefault(); if (w.overI !== id) ws({ overI: id }) }}
                        onDrop={(e) => { e.preventDefault(); przenies(w.dragI, id) }}
                        onDragEnd={() => ws({ dragI: null, overI: null })}
                      >
                        <span className="grip"><GripVertical className="i" aria-hidden="true" /></span>
                        <span className={`tno ${k < capN ? "" : "res"}`}>{k < capN ? k + 1 : "R" + (k - capN + 1)}</span>
                        <button type="button" className="pkn" onClick={() => ustawSklad(sel.filter((x) => x !== id))} aria-label={`Usuń ze składu: ${nazwa(id)}`}>
                          <span className="trn"><b>{nazwa(id)}</b></span><X className="i i18" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {sel.length === 0 ? <p className="poe">Dodaj zawodników z listy „Do wyboru”. Możesz też zostawić pusty skład, wtedy zapiszą się sami.</p> : null}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {w.step === 4 ? (
        <div className="wzb">
          <div className="fl">
            <span>Hala</span>
            <Wybierak
              tryb="inline" aria="Hale" wybrana={f.hala}
              opcje={(dane.hale.includes(f.hala) || !f.hala ? dane.hale : [f.hala, ...dane.hale]).map((h) => { const [t, d] = rozbijHale(h); return { id: h, t, d } })}
              ph="Szukaj hali po nazwie albo adresie" brak="Żadna hala nie pasuje. Dodaj ją przyciskiem powyżej."
              onWybierz={(id) => wf({ hala: id })}
              dodaj={{ l: "Dodaj halę", onZapisz: (n, a) => wf({ hala: a ? n + ", " + a : n }) }}
            />
          </div>
          {ostrzezenie}
          {dane.hale.includes(f.hala) ? (
            <PoprawHale key={f.hala} hala={f.hala} faza={faza} onZapisz={(nowa, gotowe) => onZmienHale(f.hala, nowa, () => { wf({ hala: nowa }); gotowe() })} />
          ) : null}
        </div>
      ) : null}

      {w.step === 5 ? (
        <>
          <FormularzMeczu
            pola={f} osoby={sel.map((id) => ({ id, nazwa: nazwa(id) }))}
            zawodnicy={dane.zawodnicy} hale={dane.hale} pre="w"
            onPola={(p) => wf(p, !("start" in p || "koniec" in p || "hala" in p || "skladka" in p || "pojemnosc" in p))}
            onOsoby={ustawSklad}
          />
          <div className="eds">
            <div className="edsh"><h3 className="h3">Powtarzanie</h3></div>
            <div className="r2">{czestosc}{f.freq !== "one" ? liczbaTerminow : null}</div>
            {listaTerminow}
            {nieobecni}
            <p className="nf"><Bell className="i i18" aria-hidden="true" />{sel.length ? `Po dodaniu wyślemy powiadomienie do osób ze składu i rezerwy (${powiadomieni}), które mają je włączone.` : "Skład jest pusty, więc nikt nie dostanie powiadomienia. O zapisach daj znać w ogłoszeniu."}</p>
          </div>
        </>
      ) : null}

      <div className="edft">
        <button type="button" className="b2" onClick={() => { if (w.step > 1) ws({ step: w.step - 1 }); else onAnuluj() }}>{w.step > 1 ? "Wstecz" : "Anuluj"}</button>
        <span className="sp" />
        <PrzyciskAkcji faza={faza} ikona={ArrowRight} gotowe="Dodano" disabled={!ok(w.step) || faza !== ""} onClick={dalej}>
          {w.step < 5 ? "Dalej" : nD === 1 ? "Dodaj mecz" : `Dodaj ${nD} ${plural(nD, "mecz", "mecze", "meczów")}`}
        </PrzyciskAkcji>
      </div>
    </section>
  )
}

/** „Popraw nazwę hali”: literówka w nazwie lub adresie znika ze wszystkich meczów naraz. */
function PoprawHale({ hala, faza, onZapisz }: { hala: string; faza: Faza; onZapisz: (nowa: string, gotowe: () => void) => void }) {
  const [edycja, setEdycja] = useState<{ n: string; a: string } | null>(null)
  if (!edycja) {
    return (
      <button type="button" className="lk" onClick={() => { const [n, a] = rozbijHale(hala); setEdycja({ n, a }) }}>
        <Pencil className="i i18" aria-hidden="true" /> Popraw nazwę tej hali
      </button>
    )
  }
  const nowa = edycja.a.trim() ? `${edycja.n.trim()}, ${edycja.a.trim()}` : edycja.n.trim()
  return (
    <div className="pad">
      <label className="fl">Nazwa hali<input className="in" autoFocus maxLength={80} value={edycja.n} onChange={(e) => setEdycja({ ...edycja, n: e.target.value })} /></label>
      <label className="fl">Adres<input className="in" maxLength={78} value={edycja.a} onChange={(e) => setEdycja({ ...edycja, a: e.target.value })} /></label>
      <p className="mut3 padf" style={{ justifyContent: "flex-start" }}>Nowa nazwa pojawi się we wszystkich meczach z tą halą, także rozegranych.</p>
      <div className="padf">
        <button type="button" className="b2 sm" onClick={() => setEdycja(null)}>Anuluj</button>
        <PrzyciskAkcji className="sm bez" faza={faza} gotowe="Poprawiono" disabled={!edycja.n.trim() || nowa === hala} onClick={() => onZapisz(nowa, () => setEdycja(null))}>Zapisz nazwę</PrzyciskAkcji>
      </div>
    </div>
  )
}
