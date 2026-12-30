"use client"

/**
 * Ekran Sezon w panelu admina — nowa wersja appki
 *
 * Co to jest: widok 1:1 z prototypu Claude Design (Admin.dc.html, zakładka „Sezon”): aktywny sezon
 * (4 liczby i „Mecz po meczu” — kafelek na każdy mecz), ranking frekwencji z szukaniem,
 * „Najwięcej MVP” (top 3) i archiwum poprzednich sezonów z rozwijanymi szczegółami.
 * Akcje: zmiana nazwy sezonu i „Zakończ sezon” (nowa nazwa + data początku) — każda przez okno potwierdzenia.
 * Eksportuje: SezonAdminaEkran({ poczatkowe }).
 * Używany przez: app/admin/sezon/page.tsx.
 * Uwagi:
 * - Kafelek meczu prowadzi do meczu na ekranie Mecze, osoba z rankingu — do jej karty w Zawodnikach.
 * - Okno ma dwa pola (nazwa + data), więc jest tu własne zamiast OknoPotwierdzenia (to ma jedno pole);
 *   klasy CSS te same (ov, dlg, dgd, dfl, nf, dft).
 * - Bez aktywnego sezonu pokazujemy kartę „Rozpocznij sezon” (to samo okno, bez zamykania starego).
 * - Po zapisie API odsyła świeże dane; router.refresh() z components/vm/siec.tsx odświeża resztę AppShell.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react"
import Link from "next/link"
import { ArrowRight, ChevronDown, Info, Pencil, Search } from "lucide-react"
import { PrzyciskAkcji, useAkcja, type Faza } from "@/components/vm/przycisk-akcji"
import { Awatar, tabWOknie, useBlokadaPrzewijania, useToast } from "@/components/vm/ui"
import { MON, WDS, dzienTyg, fmtD, dfull, kwota as kw } from "@/components/vm/mecz-format"
import { useSwiezeDane } from "@/components/vm/use-swieze-dane"
import type { DaneSezonuAdmina, StatusMeczuSezonu } from "@/lib/admin-sezon"
import { useWstecz } from "@/components/vm/use-wstecz"
import { norm, plural } from "../mecze/formularz-meczu"

const KLASA: Record<StatusMeczuSezonu, string> = { done: "in", due: "due", cancel: "cx", up: "fut" }
// „Sezon 2026/27” → „Sezon 2027/28”, „Sezon 2026” → „Sezon 2027”.
const nastepnaNazwa = (n: string, dzis: string) => {
  const x = n.replace(/([0-9]{4})\/([0-9]{2})/, (_, a, b) => (+a + 1) + "/" + String((+b + 1) % 100).padStart(2, "0"))
  const y = x === n ? n.replace(/[0-9]{4}/, (a) => String(+a + 1)) : x
  return y === n ? "Sezon " + dzis.slice(0, 4) : y
}

type Dlg = { k: "sname" } | { k: "season" }

export function SezonAdminaEkran({ poczatkowe }: { poczatkowe: DaneSezonuAdmina }) {
  const pokaz = useToast()
  const [dane, setDane] = useSwiezeDane(poczatkowe)
  const [rq, setRq] = useState("")
  const [szq, setSzq] = useState("")
  const [szo, setSzo] = useState<string | null>(null)
  const [dlg, setDlg] = useState<Dlg | null>(null)
  const akcja = useAkcja()
  const akt = dane.aktywny

  // ───── Aktywny sezon ─────
  const mecze = akt?.mecze ?? []
  const grane = mecze.filter((m) => m.status === "done" || m.status === "due")
  const playedN = grane.length
  const playedS = Math.max(playedN, 1)
  const odwolane = mecze.filter((m) => m.status === "cancel")
  const upN = mecze.filter((m) => m.status === "up").length
  const nastepny = mecze.find((m) => m.status === "up")
  const sredniaN = playedN ? Math.round(grane.reduce((a, m) => a + m.osob, 0) / playedN) : 0
  const kpis = [
    { l: "Rozegrane mecze", v: String(playedN), s: upN + " " + plural(upN, "mecz zaplanowany", "mecze zaplanowane", "meczów zaplanowanych") },
    { l: "Odwołane", v: String(odwolane.length), s: odwolane.length ? odwolane.map((m) => fmtD(m.data)).join(", ") : "Żadnego" },
    { l: "Średnio na meczu", v: String(sredniaN), s: plural(sredniaN, "osoba", "osoby", "osób") },
    { l: "Wpływy ze składek", v: kw(akt?.skladki ?? 0), s: akt ? "od " + dfull(akt.od) : "" },
  ]
  const miesiace: { key: string; m: string; cells: { id: string; cls: string; t: string; i: number }[] }[] = []
  mecze.forEach((g, i) => {
    const key = g.data.slice(0, 7)
    let mo = miesiace[miesiace.length - 1]
    if (!mo || mo.key !== key) {
      mo = { key, m: MON[+g.data.slice(5, 7) - 1] + (g.data.slice(5, 7) === "01" ? " " + g.data.slice(0, 4) : ""), cells: [] }
      miesiace.push(mo)
    }
    const nx = g === nastepny
    const opis = { done: "rozegrany, " + g.osob + " " + plural(g.osob, "osoba", "osoby", "osób"), due: "do rozliczenia", cancel: "odwołany", up: nx ? "najbliższy mecz" : "zaplanowany" }[g.status]
    mo.cells.push({ id: g.id, cls: nx ? "nx" : KLASA[g.status], t: WDS[dzienTyg(g.data)] + " " + fmtD(g.data) + ": " + opis, i })
  })
  const rank = akt?.ranking ?? []
  const rqN = norm(rq).trim()
  const rankF = rank.map((r, k) => ({ ...r, k })).filter((r) => !rqN || norm(r.nazwa).includes(rqN))
  const mvp = akt?.mvp ?? []

  // ───── Poprzednie sezony ─────
  const szqN = norm(szq).trim()
  const pastF = dane.poprzednie.filter((z) => !szqN || norm([z.nazwa, dfull(z.od), dfull(z.do), z.lider?.nazwa, z.mvp?.nazwa].join(" ")).includes(szqN))

  // ───── Zapis ─────
  async function wyslij(url: string, method: string, body: unknown, ok: (j: Record<string, unknown>) => void) {
    akcja.start()
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { pokaz("err", j.blad || "Nie udało się zapisać zmian."); await akcja.blad(); return }
      await akcja.potwierdz() // okno zamyka się dopiero po potwierdzeniu na przycisku
      if (!j.dane) return window.location.reload() // zapis się udał, nie udał się tylko odczyt świeżych danych
      setDane(j.dane)
      setDlg(null)
      ok(j)
    } catch {
      pokaz("err", "Brak połączenia. Spróbuj ponownie.")
      await akcja.blad()
    } finally {
      akcja.koniec()
    }
  }

  return (
    <>
      <h1 className="sr">Panel admina: Sezon</h1>
      <div className="sz2">
        <div className="szcol">
          {akt ? (
            <section className="card szc2" aria-labelledby="szh">
              <div className="szhd">
                <div className="tk"><p className="tkl">Aktywny sezon</p><h2 id="szh" className="tkh sm">{akt.nazwa}</h2><p className="mut" style={{ margin: "6px 0 0" }}>Trwa od {dfull(akt.od)}</p></div>
                <span className="sp" />
                <div className="eda">
                  <button type="button" className="b2" onClick={() => setDlg({ k: "sname" })}><Pencil className="i" aria-hidden="true" /> Zmień nazwę</button>
                  <button type="button" className="b2 dng" onClick={() => setDlg({ k: "season" })}>Zakończ sezon</button>
                </div>
              </div>
              <dl className="zst z4">
                {kpis.map((k) => <div key={k.l}><dt className="mut3">{k.l}</dt><dd className="num kv">{k.v}</dd><dd className="mut3 ks">{k.s}</dd></div>)}
              </dl>
              <div className="szs">
                <h3 className="h3">Mecz po meczu</h3>
                {mecze.length ? (
                  <>
                    <div className="szg" role="group" aria-label="Mecze sezonu">
                      {miesiace.map((g) => (
                        <div className="szm" key={g.key}>
                          <span className="szl">{g.m}</span>
                          <div className="szr">
                            {/* Bez prefetch: każda kratka to osobny adres, więc ekran wysyłał po zapytaniu na każdy mecz sezonu. */}
                            {g.cells.map((c) => (
                              <Link key={c.id} prefetch={false} href={"/admin/mecze?mecz=" + c.id} className={"szx " + c.cls} style={{ "--i": c.i } as CSSProperties} title={c.t} aria-label={c.t} />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="leg" aria-hidden="true">
                      <span><i className="szx in" />Rozegrany</span><span><i className="szx due" />Do rozliczenia</span><span><i className="szx nx" />Najbliższy</span><span><i className="szx fut" />Zaplanowany</span><span><i className="szx cx" />Odwołany</span>
                    </div>
                  </>
                ) : <p className="mut3" style={{ margin: 0 }}>W tym sezonie nie ma jeszcze meczów.</p>}
              </div>
            </section>
          ) : (
            <section className="card szc2" aria-labelledby="szh">
              <div className="szhd">
                <div className="tk"><p className="tkl">Sezon</p><h2 id="szh" className="tkh sm">Brak aktywnego sezonu</h2><p className="mut" style={{ margin: "6px 0 0" }}>Nowe mecze nie trafią do żadnego sezonu, dopóki go nie rozpoczniesz.</p></div>
                <span className="sp" />
                <div className="eda"><button type="button" className="b1" onClick={() => setDlg({ k: "season" })}>Rozpocznij sezon<span className="bw"><ArrowRight className="i" aria-hidden="true" /></span></button></div>
              </div>
            </section>
          )}

          <section className="card pcd" aria-labelledby="rkh">
            <div className="lch">
              <h3 id="rkh" className="h3">Ranking frekwencji</h3><span className="sp" />
              <label className="sq sm"><Search className="i i18" aria-hidden="true" /><input value={rq} onChange={(e) => setRq(e.target.value)} placeholder="Szukaj zawodnika" aria-label="Szukaj zawodnika" autoComplete="off" /></label>
            </div>
            {playedN && rankF.length ? (
              <div role="list" className="rkl" aria-label="Ranking frekwencji">
                {rankF.map((r) => {
                  const pct = Math.round((r.n / playedS) * 100)
                  return (
                    <div role="listitem" className="rkr" key={r.id}>
                      <span className="tno">{r.k + 1}</span>
                      <Link className="zrb" href={"/admin/zawodnicy?zawodnik=" + r.id}><Awatar nazwa={r.nazwa} rozmiar="sm" /><span className="trn"><b>{r.nazwa}</b></span></Link>
                      <span className="bar rkb" aria-hidden="true"><span style={{ width: pct + "%" }} /></span>
                      <span className="tn rkv">{r.n} z {playedN}</span>
                      <span className="tn mut3 rkp">{pct}%</span>
                    </div>
                  )
                })}
              </div>
            ) : null}
            {playedN && rank.length && !rankF.length ? <p className="mut3 emp">Nikt nie pasuje do wpisanego tekstu.</p> : null}
            {!playedN || !rank.length ? <p className="mut3 emp">Ranking pojawi się po pierwszym rozegranym meczu.</p> : null}
          </section>
        </div>

        <div className="szcol">
          {dane.mvpWlaczone ? <section className="card pcd" aria-labelledby="mvh">
            <h3 id="mvh" className="h3">Najwięcej MVP</h3>
            {mvp.length ? (
              <div role="list">
                {mvp.map((r, k) => (
                  <div role="listitem" className="tdr" key={r.id}>
                    <span className="tno">{k + 1}</span><Awatar nazwa={r.nazwa} rozmiar="sm" /><span className="trn"><b>{r.nazwa}</b></span>
                    <span className="tn mut">{r.n} {plural(r.n, "wyróżnienie", "wyróżnienia", "wyróżnień")}</span>
                  </div>
                ))}
              </div>
            ) : <p className="mut3" style={{ margin: 0 }}>Brak wyróżnień w tym sezonie.</p>}
          </section> : null}

          <section className="card pcd" aria-labelledby="szp">
            <div className="lch"><h3 id="szp" className="h3">Poprzednie sezony</h3></div>
            {/* Bez archiwum wyszukiwarka nie ma czego szukać, a tylko powiększała pustą kartę. */}
            {dane.poprzednie.length ? <label className="sq sm"><Search className="i i18" aria-hidden="true" /><input value={szq} onChange={(e) => setSzq(e.target.value)} placeholder="Szukaj sezonu" aria-label="Szukaj sezonu" autoComplete="off" /></label> : null}
            <div role="list" className="szpl">
              {pastF.map((z) => {
                const on = szo === z.id
                const det = [
                  { l: "Rozegrane mecze", v: String(z.rozegrane) },
                  { l: "Odwołane", v: String(z.odwolane) },
                  { l: "Najwyższa frekwencja", v: z.lider ? z.lider.nazwa + ", " + z.lider.n + " z " + z.rozegrane + " " + plural(z.rozegrane, "meczu", "meczów", "meczów") : "brak" },
                  ...(dane.mvpWlaczone ? [{ l: "Najwięcej MVP", v: z.mvp ? z.mvp.nazwa + ", " + z.mvp.n + " " + plural(z.mvp.n, "wyróżnienie", "wyróżnienia", "wyróżnień") : "brak" }] : []),
                  { l: "Wpływy ze składek", v: kw(z.skladki) },
                ]
                return (
                  <div role="listitem" className={"szp" + (on ? " on" : "")} key={z.id}>
                    <button type="button" className="szpb" aria-expanded={on} onClick={() => setSzo(on ? null : z.id)}>
                      <span className="trn"><b>{z.nazwa}</b><small>{dfull(z.od)} – {dfull(z.do)}</small></span>
                      <span className="tn mut">{z.rozegrane} {plural(z.rozegrane, "mecz", "mecze", "meczów")}</span>
                      <ChevronDown className="i i18 szch" aria-hidden="true" />
                    </button>
                    {on ? <dl className="szd">{det.map((d) => <div key={d.l}><dt>{d.l}</dt><dd>{d.v}</dd></div>)}</dl> : null}
                  </div>
                )
              })}
            </div>
            {!pastF.length ? <p className="mut3 emp">{dane.poprzednie.length ? "Żaden sezon nie pasuje do wpisanego tekstu." : "Nie ma jeszcze zakończonych sezonów."}</p> : null}
          </section>
        </div>
      </div>

      {dlg ? (
        <OknoSezonu
          key={dlg.k}
          dlg={dlg}
          dane={dane}
          faza={akcja.faza}
          onZamknij={() => setDlg(null)}
          onNazwa={(nazwa) => wyslij("/api/admin/sezon", "PATCH", { nazwa }, () => pokaz("ok", "Sezon nazywa się teraz: " + nazwa + "."))}
          onNowy={(nazwa, od) => wyslij("/api/admin/sezon/nowy", "POST", { nazwa, od }, (j) => {
            const n = Number(j.przeniesione) || 0
            pokaz("ok", "Rozpoczęto " + nazwa + "." + (n ? " Przeniesione mecze: " + n + "." : ""))
          })}
        />
      ) : null}
    </>
  )
}

function OknoSezonu({ dlg, dane, faza, onZamknij, onNazwa, onNowy }: {
  dlg: Dlg; dane: DaneSezonuAdmina; faza: Faza; onZamknij: () => void
  onNazwa: (nazwa: string) => void; onNowy: (nazwa: string, od: string) => void
}) {
  const akt = dane.aktywny
  const [n, setN] = useState(dlg.k === "sname" ? akt?.nazwa ?? "" : nastepnaNazwa(akt?.nazwa ?? "", dane.dzis))
  const [d, setD] = useState(akt && dane.dzis <= akt.od ? "" : dane.dzis)
  const nie = useRef<HTMLButtonElement>(null)
  useBlokadaPrzewijania(true)
  useWstecz(true, () => { if (!faza) onZamknij() })
  useEffect(() => {
    const poprzedni = document.activeElement as HTMLElement | null
    const t = setTimeout(() => nie.current?.focus({ preventScroll: true }), 40)
    return () => { clearTimeout(t); poprzedni?.focus?.({ preventScroll: true }) }
  }, [])
  const nn = n.trim()

  let kicker = "Sezon", tytul: string, tak: string, dis: boolean, onTak: () => void, niebezp = false
  let linie: string[] = [], diff: { l: string; b: string }[] = [], uwaga = ""
  if (dlg.k === "sname") {
    tytul = "Zmienić nazwę sezonu?"
    linie = ["Nowa nazwa pojawi się w statystykach zawodników i w archiwum sezonów."]
    tak = "Zmień nazwę"
    dis = !nn || nn === akt?.nazwa
    onTak = () => onNazwa(nn)
  } else if (akt) {
    const grane = akt.mecze.filter((m) => m.status === "done" || m.status === "due").length
    const due = akt.mecze.filter((m) => m.status === "due").length
    const przejda = d ? akt.mecze.filter((m) => m.data >= d).length : 0
    tytul = "Zakończyć " + akt.nazwa + "?"
    diff = [
      { l: "Zamykany sezon", b: akt.nazwa + ": " + grane + " " + plural(grane, "rozegrany mecz", "rozegrane mecze", "rozegranych meczów") + ", " + kw(akt.skladki) + " ze składek" },
      ...(d ? [{ l: "Mecze od " + fmtD(d), b: przejda + " " + plural(przejda, "mecz przejdzie", "mecze przejdą", "meczów przejdzie") + " do nowego sezonu" }] : []),
    ]
    linie = due ? ["Mecze do rozliczenia (" + due + ") zostaną w Finansach, w sekcji Do załatwienia."] : []
    uwaga = "Osoby z włączonymi powiadomieniami dowiedzą się o nowym sezonie. Ranking frekwencji zacznie się od zera. Zakończenia sezonu nie można cofnąć."
    tak = "Zakończ i rozpocznij nowy"
    niebezp = true
    dis = !nn || !d || d <= akt.od || nn.toLowerCase() === akt.nazwa.trim().toLowerCase()
    onTak = () => onNowy(nn, d)
  } else {
    tytul = "Rozpocząć nowy sezon?"
    uwaga = "Osoby z włączonymi powiadomieniami dowiedzą się o nowym sezonie."
    tak = "Rozpocznij sezon"
    dis = !nn || !d
    onTak = () => onNowy(nn, d)
  }
  if (dlg.k === "season" && !akt) kicker = "Nowy sezon"

  return (
    <div className="ov" role="alertdialog" aria-modal="true" aria-labelledby="dgh" onKeyDown={(e) => { if (e.key === "Escape" && !faza) { e.stopPropagation(); onZamknij() } else tabWOknie(e) }}>
      <button type="button" className="ovb" aria-label="Zamknij okno" disabled={!!faza} tabIndex={-1} onClick={onZamknij} />
      <section className="card dlg dgd">
        <p className="tkl">{kicker}</p>
        <h2 id="dgh" className="dgt">{tytul}</h2>
        <label className="fl" style={{ marginTop: 16 }}>{dlg.k === "sname" ? "Nazwa sezonu" : "Nazwa nowego sezonu"}
          <input className="in" value={n} maxLength={60} onChange={(e) => setN(e.target.value)} placeholder="Np. Sezon 2026/27" />
        </label>
        {dlg.k === "season" ? (
          <label className="fl" style={{ marginTop: 12 }}>Początek nowego sezonu
            <input className="in" type="date" value={d} min={akt ? akt.od : undefined} onChange={(e) => setD(e.target.value)} />
          </label>
        ) : null}
        {diff.length ? (
          <dl className="dfl">
            {diff.map((x) => <div className="dfr" key={x.l}><dt>{x.l}</dt><dd><b>{x.b}</b></dd></div>)}
          </dl>
        ) : null}
        {linie.map((l, i) => <p className="dgl" key={i}>{l}</p>)}
        {uwaga ? <p className="nf" style={{ marginTop: 16 }}><Info className="i i18" aria-hidden="true" />{uwaga}</p> : null}
        <div className="dft">
          <button ref={nie} type="button" className="b2" disabled={!!faza} onClick={onZamknij}>Zostaw</button>
          <PrzyciskAkcji className={niebezp ? "dng" : ""} faza={faza} gotowe={dlg.k === "sname" ? "Zmieniono" : "Rozpoczęto"} disabled={dis} onClick={onTak}>{tak}</PrzyciskAkcji>
        </div>
      </section>
    </div>
  )
}
