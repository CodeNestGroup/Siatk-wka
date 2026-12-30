"use client"

/**
 * Finanse zawodnika — ekran (nowy wygląd)
 *
 * Co to jest: zakładka „Finanse” z prototypu (Main.dc.html, widok „fin”): wybór okresu, kafelki
 * (do zapłaty / zapłacone / depozyt), wykres wpłat z monet, sposoby płatności z kopiowaniem,
 * historia wpłat z przyciskiem „Zapłać” i okno płatności z „Oznacz jako wysłane” (przy gotówce „Zapłacono gotówką”).
 * Eksportuje: FinanseEkran({ poczatkowe, dzisSerwera, poczatkowoZaplac, nazwa }); `nazwa` trafia do tytułu przelewu.
 * Używany przez: app/finanse/page.tsx.
 * Uwagi:
 * - Statusy liczy serwer (lib/finanse.ts); ekran tylko filtruje po okresie i rysuje.
 * - „Oznacz jako wysłane” jest tylko, gdy baza ma kolumny z supabase/zgloszenie-wplaty-migration.sql
 *   (`zgloszenia`); bez nich okno pokazuje same dane do wpłaty.
 * - Jedno okno płatności obsługuje jeden mecz albo kilka naraz: lista wszystkich nieopłaconych (także spoza okresu)
 *   z zaznaczaniem i sumą. Zgłoszenie idzie w całości do /api/finanse/zgloszenie. „Zapłać wszystko” zaznacza je od razu.
 * - Otwarte okno płatności jest w adresie jako ?zaplac=<id meczu> (link z terminarza i szczegółów).
 * - Dzień „dziś” bierzemy z serwera (Europe/Warsaw), żeby zakresy nie zależały od zegara telefonu.
 * - Po zgłoszeniu wpłaty (i jej cofnięciu) widać zmianę: kwoty w kafelkach dojeżdżają do nowej wartości, wiersz
 *   w historii się podświetla, a na wykres spada moneta. To sam ruch — kwoty zawsze liczy się z danych serwera.
 * - Nie ma (jeszcze): potwierdzeń wpłat w PDF z prototypu — nie ma z czego ich wystawiać.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Check, ChevronDown, CircleCheck, CircleX, Clock, Copy, Download, X } from "lucide-react"
import type { Finanse, KodSposobu, Wplata } from "@/lib/finanse"
import { odmiana } from "@/lib/odmiana"
import { useWstecz } from "@/components/vm/use-wstecz"
import { PrzyciskAkcji, PrzyciskOdRazu, useAkcja, type Faza } from "@/components/vm/przycisk-akcji"
import { PrzyciskGlowny, tabWOknie, useBlokadaPrzewijania, useToast } from "@/components/vm/ui"
import { MON, WD, addM, fmtD, fmtDR, pad2, zlote as zl } from "@/components/vm/mecz-format"
import { useSwiezeDane } from "@/components/vm/use-swieze-dane"

const MONN = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"]
const NAZWA_SPOSOBU: Record<KodSposobu, string> = { blik: "BLIK", przelew: "przelew", gotowka: "gotówka" }
const dl = (iso: string, dzis: string) => WD[new Date(iso + "T12:00:00").getDay()] + " " + fmtDR(iso, dzis)
const fR = (iso: string) => { const d = new Date(iso + "T12:00:00"); return d.getDate() + " " + MON[d.getMonth()] }

const bezRuchu = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Uruchamia ruch dopiero, gdy element widać: na telefonie kafelki bywają nad ekranem, a zmiana ma nie przepaść. */
function gdyWidac(el: Element, ruch: () => void) {
  const io = new IntersectionObserver((w) => { if (w.some((x) => x.isIntersecting)) { io.disconnect(); ruch() } }, { threshold: 0.5 })
  io.observe(el)
  return () => io.disconnect()
}

/** Kwota, która dojeżdża od poprzedniej wartości do nowej. Przy wejściu stoi: licząc od zera, pokazywałaby
 *  komuś z zaległością „0 zł do zapłaty”. Czytnik dostaje od razu wynik. */
function Kwota({ v }: { v: number }) {
  const el = useRef<HTMLSpanElement>(null)
  const pokazana = useRef(v)
  useLayoutEffect(() => {
    const e = el.current, od = pokazana.current
    if (!e || od === v) return
    if (bezRuchu()) { pokazana.current = v; return }
    let klatka = 0
    e.textContent = zl(Math.round(od * 100) / 100)
    const odepnij = gdyWidac(e, () => {
      const start = performance.now()
      const krok = (t: number) => {
        const u = Math.min(1, Math.max(0, (t - start) / 900))
        pokazana.current = u < 1 ? od + (v - od) * (1 - (1 - u) ** 3) : v
        e.textContent = zl(u < 1 ? Math.round(pokazana.current) : v)
        if (u < 1) klatka = requestAnimationFrame(krok)
      }
      klatka = requestAnimationFrame(krok)
    })
    return () => { odepnij(); cancelAnimationFrame(klatka) }
  }, [v])
  return <><span className="sr">{zl(v)}</span><span ref={el} aria-hidden="true">{zl(v)}</span></>
}

type Okres = { tryb: "m1" | "q1" | "sezon" | "wlasne"; sezon?: string; od?: string; do?: string }

export function FinanseEkran({ poczatkowe, dzisSerwera, poczatkowoZaplac, nazwa }: { poczatkowe: Finanse; dzisSerwera: string; poczatkowoZaplac: string | null; nazwa: string }) {
  const toast = useToast()
  const DZIS = dzisSerwera
  const [dane, setDane] = useSwiezeDane(poczatkowe)
  const aktywny = dane.sezony.find((s) => s.aktywny) ?? null
  const poprzedni = dane.sezony.find((s) => !s.aktywny) ?? null
  const [okres, setOkres] = useState<Okres>(aktywny ? { tryb: "sezon", sezon: aktywny.id } : { tryb: "q1" })
  const [okresOtwarty, setOkresOtwarty] = useState(false)
  const [klucz, setKlucz] = useState(0) // przełącza animację monet przy zmianie okresu
  const [najechany, setNajechany] = useState<number | null>(null)
  const [platnosc, setPlatnosc] = useState<string[] | null>(() => (poczatkowoZaplac && poczatkowe.wplaty.some((w) => w.idMeczu === poczatkowoZaplac && w.status === "nieoplacone") ? [poczatkowoZaplac] : null))
  const przyciskOkresu = useRef<HTMLButtonElement>(null)

  // Wpłata, której status właśnie się zmienił: po odświeżeniu danych pokazujemy to na wierszu i monecie.
  const zmieniona = useRef<{ ids: string[]; cofnieta: boolean } | null>(null)
  useEffect(() => {
    const z = zmieniona.current
    zmieniona.current = null
    if (!z || bezRuchu()) return
    const kolor = `color-mix(in srgb, var(${z.cofnieta ? "--tx3" : "--ok"}) 24%, transparent)`
    const odepnij = z.ids.flatMap((id) => {
      const wiersz = document.querySelector(`[data-wiersz="${CSS.escape(id)}"]`)
      const moneta = document.querySelector(`[data-moneta="${CSS.escape(id)}"]`)
      return [
        wiersz && gdyWidac(wiersz, () => {
          wiersz.animate({ backgroundColor: [kolor, kolor, "transparent"] }, { duration: 1800, easing: "ease-out" })
          wiersz.querySelector("svg")?.animate({ transform: ["scale(.3)", "scale(1.5)", "none"] }, { duration: 500, easing: "ease-out" })
        }),
        moneta && gdyWidac(moneta, () => moneta.animate(
          z.cofnieta
            ? { transform: ["translateY(-10px)", "none"], opacity: [0.2, 1] }
            : { transform: ["translateY(-90px) rotate(-12deg)", "none", "translateY(-12px) rotate(3deg)", "none", "translateY(-3px)", "none"], opacity: [0, 1, 1, 1, 1, 1], offset: [0, 0.5, 0.66, 0.82, 0.91, 1] },
          { duration: z.cofnieta ? 350 : 950, easing: "ease-in-out" },
        )),
      ]
    })
    return () => odepnij.forEach((f) => f && f())
  }, [dane])

  // null = zamknij. Do adresu trafia tylko pojedynczy mecz (?zaplac=<id>).
  function otworzPlatnosc(ids: string[] | null) {
    setPlatnosc(ids)
    const id = ids?.length === 1 ? ids[0] : null
    const url = new URL(window.location.href)
    if (id) url.searchParams.set("zaplac", id)
    else url.searchParams.delete("zaplac")
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash)
  }

  // ── Okres ──
  const zakres = (o: Okres): { od: string; do: string } => {
    if (o.tryb === "m1") return { od: addM(DZIS, -1), do: DZIS }
    if (o.tryb === "q1") return { od: addM(DZIS, -3), do: DZIS }
    if (o.tryb === "sezon") {
      const s = dane.sezony.find((x) => x.id === o.sezon)
      return s ? { od: s.od, do: s.do ?? DZIS } : { od: "", do: "" }
    }
    return { od: o.od ?? "", do: o.do ?? "" }
  }
  const z = zakres(okres)
  // Bez danych do płatności okno nie miałoby czego pokazać; informuje o tym karta „Sposób płatności”.
  const mozeZaplacic = dane.sposoby.length > 0
  const zlyZakres = !z.od || !z.do || z.od > z.do
  const OPCJE: { id: string; l: string; d: string; o: Okres }[] = [
    { id: "m1", l: "Miesiąc", d: fR(addM(DZIS, -1)) + " – " + fR(DZIS), o: { tryb: "m1" } },
    { id: "q1", l: "Kwartał", d: fR(addM(DZIS, -3)) + " – " + fR(DZIS), o: { tryb: "q1" } },
    ...(aktywny ? [{ id: "s0", l: "Ten sezon", d: "od " + fR(aktywny.od) + " " + aktywny.od.slice(0, 4), o: { tryb: "sezon" as const, sezon: aktywny.id } }] : []),
    ...(poprzedni ? [{ id: "s1", l: "Poprzedni sezon", d: fR(poprzedni.od) + " – " + (poprzedni.do ? fR(poprzedni.do) + " " + poprzedni.do.slice(0, 4) : ""), o: { tryb: "sezon" as const, sezon: poprzedni.id } }] : []),
    { id: "cu", l: "Własne daty", d: okres.od && okres.do ? fmtD(okres.od) + "–" + fmtD(okres.do) : "od – do", o: { tryb: "wlasne", od: okres.od ?? addM(DZIS, -1), do: okres.do ?? DZIS } },
  ]
  const biezaca = okres.tryb === "sezon" ? (okres.sezon === aktywny?.id ? "s0" : "s1") : { m1: "m1", q1: "q1", wlasne: "cu" }[okres.tryb]
  const krotko = { m1: "miesiąc", q1: "kwartał", s0: "ten sezon", s1: "poprzedni sezon", cu: "własne daty" }[biezaca] ?? ""
  const etykietaOkresu = okres.tryb === "sezon"
    ? dane.sezony.find((x) => x.id === okres.sezon)?.nazwa ?? "Sezon"
    : zlyZakres ? "Niepoprawny zakres dat" : fmtD(z.od) + "–" + fmtD(z.do) + "." + z.do.slice(0, 4)
  function wybierzOkres(o: Okres) {
    setOkres(o)
    setNajechany(null)
    setKlucz((k) => k + 1)
  }
  function zamknijOkres(wroc: boolean) {
    setOkresOtwarty(false)
    if (wroc) window.setTimeout(() => przyciskOkresu.current?.focus(), 0)
  }

  // ── Dane w okresie ──
  const wOkresie = zlyZakres ? [] : dane.wplaty.filter((w) => (okres.tryb === "sezon" ? w.sezon === okres.sezon : w.data >= z.od && w.data <= z.do))
  const suma = (f: (w: Wplata) => boolean) => wOkresie.filter(f).reduce((a, w) => a + w.kwota, 0)
  const wyslane = suma((w) => w.status === "wyslane")
  const oplacone = suma((w) => w.status === "oplacone")
  const ileZaplaconych = wOkresie.filter((w) => w.status !== "nieoplacone").length

  // Wykres: w obrębie jednego miesiąca — kolumna na mecz; dłużej — kolumna na miesiąc.
  const rosnaco = wOkresie.slice().reverse()
  let kubelki: { l: string; nazwa: string; L: Wplata[] }[] = []
  if (rosnaco.length && !zlyZakres) {
    // Sezon: wszystkie miesiące od startu sezonu (także bez wpłat), jak w prototypie.
    const od = z.od
    const doo = z.do
    if (od.slice(0, 7) === doo.slice(0, 7)) kubelki = rosnaco.map((w) => ({ l: fmtD(w.data), nazwa: dl(w.data, DZIS), L: [w] }))
    else {
      const koniec = (doo < DZIS ? doo : DZIS).slice(0, 7)
      let y = +od.slice(0, 4)
      let m = +od.slice(5, 7)
      while (`${y}-${pad2(m)}` <= koniec) {
        const ym = `${y}-${pad2(m)}`
        kubelki.push({ l: MON[m - 1], nazwa: MONN[m - 1] + " " + y, L: rosnaco.filter((w) => w.data.slice(0, 7) === ym) })
        if (m === 12) { y++; m = 1 } else m++
      }
    }
  }
  const slupki = kubelki.map((b) => {
    const wplacono = b.L.filter((w) => w.status !== "nieoplacone").reduce((a, w) => a + w.kwota, 0)
    const zalega = b.L.filter((w) => w.status === "nieoplacone").reduce((a, w) => a + w.kwota, 0)
    const monety = [...b.L.filter((w) => w.status !== "nieoplacone").map((w) => ({ id: w.idMeczu, cls: w.status === "wyslane" ? "sent" : "" })), ...b.L.filter((w) => w.status === "nieoplacone").map((w) => ({ id: w.idMeczu, cls: "due" }))]
    return { ...b, wplacono, zalega, monety }
  })
  const jedenMiesiac = kubelki.length > 0 && kubelki.every((b) => b.L.length === 1) && kubelki[0].l.includes(".")

  // ── Zgłoszenie wpłaty ──
  const wplata = useAkcja()
  // Wszystkie zaległości, także spoza wybranego okresu, od najstarszej.
  const nieoplacone = dane.wplaty.filter((w) => w.status === "nieoplacone").reverse()
  async function zglos(mecze: string[], wplacane: { sposob: KodSposobu; kwota: number } | null) {
    const r = await fetch("/api/finanse/zgloszenie", { method: wplacane ? "POST" : "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mecze, ...wplacane }) })
      .catch(() => { throw new Error("Brak połączenia. Odśwież stronę i sprawdź, czy zmiana się zapisała, zanim spróbujesz ponownie.") })
    const j = (await r.json().catch(() => null)) as (Finanse & { blad?: string }) | null
    if (!r.ok || !j || j.blad) throw new Error(j?.blad ?? "Nie udało się zapisać zgłoszenia wpłaty.")
    return j
  }

  function csv() {
    const esc = (s: string) => (/[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s)
    const linie = [["Data", "Mecz", "Kwota (zł)", "Status", "Sposób"].join(";")]
    for (const w of wOkresie) linie.push([w.data, w.tytul ?? dl(w.data, DZIS), String(w.kwota).replace(".", ","), opisStatusu(w), w.zDepozytu ? "depozyt" : w.sposob ? NAZWA_SPOSOBU[w.sposob] : ""].map(esc).join(";"))
    // BOM, żeby Excel otworzył polskie znaki poprawnie; średnik — polski Excel.
    const url = URL.createObjectURL(new Blob(["﻿" + linie.join("\r\n")], { type: "text/csv;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `platnosci-${zlyZakres ? DZIS : z.od + "_" + z.do}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function kopiuj(etykieta: string, wartosc: string, zeSpacjami = false) {
    try {
      await navigator.clipboard.writeText(zeSpacjami ? wartosc : wartosc.replace(/\s/g, ""))
      toast("ok", "Skopiowano: " + etykieta.toLowerCase() + ".")
      return true
    } catch {
      toast("err", "Nie udało się skopiować. Zaznacz i skopiuj ręcznie.")
      return false
    }
  }

  // Zaległości liczymy zawsze w całości. Po starcie nowego sezonu dług ze starego znikał, a ekran pisał „Wszystkie składki są opłacone”.
  const doZaplaty = sumaWplat(nieoplacone)
  const spozaOkresu = nieoplacone.filter((w) => !wOkresie.includes(w))
  const opisZaleglosci = `${nieoplacone.length} ${odmiana(nieoplacone.length, "mecz", "mecze", "meczów")} bez wpłaty`
    + (spozaOkresu.length ? `, w tym spoza wybranego okresu: ${spozaOkresu.map((w) => fmtDR(w.data, DZIS)).join(", ")}` : "")
  const czekaWplata = dane.wplaty.some((w) => w.status === "wyslane")

  const kafelki = [
    { l: "Do zapłaty", v: doZaplaty, s: doZaplaty ? opisZaleglosci : czekaWplata ? "Czekasz tylko na potwierdzenie wpłaty" : "Wszystkie składki są opłacone", zly: doZaplaty > 0, dobrze: doZaplaty === 0 && wOkresie.length > 0 },
    { l: "Zapłacone", v: oplacone + wyslane, s: `${ileZaplaconych} ${odmiana(ileZaplaconych, "składka", "składki", "składek")}` + (wyslane ? `, w tym ${zl(wyslane)} czeka na potwierdzenie` : ""), zly: false, dobrze: false },
    { l: "Mój depozyt", v: dane.depozyt, s: "Stan na dziś", zly: false, dobrze: false },
  ]

  return (
    <>
      <div className="vhd" style={{ alignItems: "center", justifyContent: "space-between" }}>
        <div><h1 className="h2">Finanse</h1></div>
        <div className="fhr">
          <div className="fpw" onKeyDown={(e) => { if (e.key === "Escape" && okresOtwarty) { e.preventDefault(); e.stopPropagation(); zamknijOkres(true) } }}>
            <button ref={przyciskOkresu} type="button" className="fsel" aria-haspopup="true" aria-expanded={okresOtwarty} onClick={() => setOkresOtwarty((v) => !v)}>
              Okres<span className="rsv">· {krotko}</span><ChevronDown className="i" aria-hidden="true" />
            </button>
            {okresOtwarty ? (
              <>
                <button type="button" className="rngc" tabIndex={-1} aria-label="Zamknij wybór okresu" onClick={() => zamknijOkres(false)} />
                <div className="rpop fpop" role="group" aria-label="Okres wpłat">
                  <p className="rpoh">Okres wpłat</p>
                  {OPCJE.map((x) => (
                    <button key={x.id} type="button" className={`rpi ${x.id === biezaca ? "on" : ""}`} aria-pressed={x.id === biezaca} autoFocus={x.id === biezaca} onClick={() => { wybierzOkres(x.o); zamknijOkres(true) }}>
                      <span className="rpl">{x.l}</span>
                      <span className="rpd">{x.d}</span>
                      {x.id === biezaca ? <Check className="i i18" aria-hidden="true" /> : null}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
          <PrzyciskOdRazu wariant="b2" ikona={Download} gotowe="Pobrano" onWykonaj={csv} disabled={wOkresie.length === 0} title={wOkresie.length === 0 ? "Brak wpłat w wybranym okresie" : undefined}>Pobierz zestawienie CSV</PrzyciskOdRazu>
        </div>
      </div>

      {okres.tryb === "wlasne" ? (
        <div className="fcu">
          <label className="fdl">Od<input className="in" type="date" value={okres.od ?? ""} max={DZIS} onChange={(e) => wybierzOkres({ ...okres, od: e.target.value })} /></label>
          <label className="fdl">Do<input className="in" type="date" value={okres.do ?? ""} max={DZIS} onChange={(e) => wybierzOkres({ ...okres, do: e.target.value })} /></label>
          {okres.od && okres.do && okres.od > okres.do ? <p className="ferr" role="alert">Data „od” jest późniejsza niż data „do”. Zmień jedną z dat.</p> : null}
        </div>
      ) : null}

      <div id="f-due" className="fkaf">
        {kafelki.map((t) => (
          <div key={t.l} className="card fkt">
            <div className="mut fktl">
              {t.l}{t.zly ? <CircleX className="i bad" role="img" aria-label="Zaległość" /> : t.dobrze ? <CircleCheck className="i ok tgl-chk" aria-hidden="true" /> : null}
            </div>
            <div className="num fktv"><Kwota v={t.v} /></div>
            <div className="mut3 fkts">{t.s}</div>
            {t.zly && (nieoplacone.length > 1 || spozaOkresu.length > 0) && mozeZaplacic ? (
              <button type="button" className="b2 sm fktb" onClick={() => otworzPlatnosc(nieoplacone.map((w) => w.idMeczu))}>{nieoplacone.length > 1 ? "Zapłać wszystko" : "Zapłać"}: {zl(sumaWplat(nieoplacone))}</button>
            ) : null}
          </div>
        ))}
      </div>

      <div className="frow">
        <section className="card fchart" aria-labelledby="fch">
          <div className="fchh">
            <h2 id="fch" className="h3">{jedenMiesiac ? "Wpłaty za mecze" : "Wpłaty w miesiącach"}</h2>
            <span className="mut3" style={{ fontSize: 14 }}>{etykietaOkresu}</span>
            <div className="fleg" aria-hidden="true">
              <span><MonetaLegendy />1 moneta = 1 składka</span>
              {slupki.some((b) => b.zalega > 0) ? <span><MonetaLegendy due />Do zapłaty</span> : null}
            </div>
          </div>
          {slupki.length ? (
            <div
              className={`fcoins ${klucz % 2 ? "ka" : "kb"}`}
              role="img"
              aria-label={`Wpłaty, ${etykietaOkresu}: ` + slupki.map((b) => `${b.nazwa} ${zl(b.wplacono)}` + (b.zalega ? `, do zapłaty ${zl(b.zalega)}` : "")).join("; ") + "."}
              onMouseLeave={() => setNajechany(null)}
            >
              {slupki.map((b, k) => (
                <div key={b.nazwa + k} className={`fcs ${najechany === k ? "on" : ""}`} onMouseEnter={() => setNajechany(k)}>
                  <span className="fcv">{zl(b.wplacono + b.zalega)}</span>
                  <div className="cstk">
                    {b.monety.map((c, j) => <Moneta key={j} id={c.id} cls={c.cls} i={k * 2 + j} />)}
                  </div>
                  <span className="fbl">{b.l}</span>
                  {najechany === k ? <span className="ftip">{b.nazwa}: wpłacono {zl(b.wplacono)}{b.zalega ? `, do zapłaty ${zl(b.zalega)}` : ""}</span> : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="fempty">{zlyZakres ? "Wybierz poprawny zakres dat." : "Brak wpłat w wybranym okresie."}</p>
          )}
        </section>

        <section id="f-pay" className="card fmeth" aria-labelledby="fpm">
          <h2 id="fpm" className="h3">Sposób płatności</h2>
          {dane.sposoby.map((w) => (
            <div key={w.id} className="fmi">
              <div className="fmt"><span className="ddt">{w.l}</span><span className="ddd">{w.s}</span></div>
              {w.kopiuj ? <PrzyciskOdRazu wariant="b2" className="sm" gotowe="Skopiowano" onWykonaj={() => kopiuj(w.lab, w.val)} aria-label={`Kopiuj: ${w.lab}`}>Kopiuj</PrzyciskOdRazu> : null}
              <div className="fmv"><span className="mut3" style={{ fontSize: 13 }}>{w.lab}</span><span className="tn" style={{ fontWeight: 500 }}>{w.val}</span></div>
            </div>
          ))}
          {dane.sposoby.length === 0 ? <p className="mut" style={{ margin: 0, fontSize: 14 }}>Dane do płatności poda administrator.</p> : null}
          {dane.sposoby.some((w) => w.id !== "gotowka") ? <p className="mut3" style={{ margin: 0, fontSize: 13 }}>W tytule przelewu należy podać imię i nazwisko oraz datę meczu.</p> : null}
        </section>
      </div>

      <section id="f-hist" className="card" aria-labelledby="fhh" style={{ marginTop: 20 }}>
        <div className="fth"><h2 id="fhh" className="h3">Historia wpłat</h2><span className="mut3" style={{ fontSize: 14 }}>{etykietaOkresu}</span></div>
        <div className="fhw">
          <div role="table" aria-label="Historia wpłat" className="fht">
            <div role="row" className="lbl fhist" style={{ borderBottom: "1px solid var(--ln)" }}>
              <span role="columnheader">Mecz</span><span role="columnheader" style={{ textAlign: "right" }}>Kwota</span><span role="columnheader">Status</span><span role="columnheader">{mozeZaplacic ? "Akcja" : ""}</span>
            </div>
            {wOkresie.map((w, i) => (
              <div key={w.idMeczu} data-wiersz={w.idMeczu} role="row" className="rw fhist" style={{ borderTop: i === 0 ? "0" : "1px solid var(--ln)" }}>
                <span role="cell">{dl(w.data, DZIS)}</span>
                <span role="cell" className="tn" style={{ textAlign: "right" }}>{zl(w.kwota)}</span>
                <span role="cell" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "var(--tx2)" }}>
                  {w.status === "oplacone" ? <CircleCheck className="i ok" aria-hidden="true" /> : w.status === "nieoplacone" ? <CircleX className="i bad" aria-hidden="true" /> : <Clock className="i" aria-hidden="true" style={{ color: "var(--tx3)" }} />}
                  <span>{opisStatusu(w)}</span>
                </span>
                <span role="cell">
                  {w.status === "nieoplacone" && mozeZaplacic ? (
                    <PrzyciskGlowny className="bez" style={{ height: 40 }} onClick={() => otworzPlatnosc([w.idMeczu])} aria-label={`Zapłać za mecz ${dl(w.data, DZIS)}`}>Zapłać</PrzyciskGlowny>
                  ) : null}
                </span>
              </div>
            ))}
            {wOkresie.length === 0 ? <p className="fempty">{zlyZakres ? "Wybierz poprawny zakres dat." : "Brak wpłat w wybranym okresie."}</p> : null}
          </div>
        </div>
      </section>

      {platnosc && nieoplacone.length > 0 && mozeZaplacic ? (
        <OknoPlatnosci dzis={DZIS}
          nieoplacone={nieoplacone}
          zaznaczone={platnosc}
          nazwa={nazwa}
          dane={dane}
          onZamknij={() => otworzPlatnosc(null)}
          faza={wplata.faza}
          onKopiuj={kopiuj}
          onWyslane={async (sposob, wplaty) => {
            const ids = wplaty.map((w) => w.idMeczu), kwota = sumaWplat(wplaty)
            wplata.start()
            try {
              const j = await zglos(ids, { sposob, kwota })
              await wplata.potwierdz() // nowe dane zamykają okno, więc najpierw potwierdzenie
              zmieniona.current = { ids, cofnieta: false }
              setDane(j)
              otworzPlatnosc(null)
              toast("ok", `Zgłoszono wpłatę ${zl(kwota)}` + (ids.length > 1 ? ` za ${ids.length} ${odmiana(ids.length, "mecz", "mecze", "meczów")}.` : "."), {
                cofnij: () => { void zglos(ids, null).then((d) => { zmieniona.current = { ids, cofnieta: true }; setDane(d); toast("info", "Cofnięto zgłoszenie wpłaty.") }).catch((e: Error) => toast("err", e.message)) },
              })
            } catch (e) {
              toast("err", e instanceof Error ? e.message : "Nie udało się zapisać zgłoszenia wpłaty.")
              await wplata.blad()
            } finally {
              wplata.koniec()
            }
          }}
        />
      ) : null}
    </>
  )
}

function opisStatusu(w: Wplata) {
  if (w.status === "nieoplacone") return "Niezapłacone"
  if (w.status === "wyslane") return "Czeka na potwierdzenie administratora"
  const jak = w.zDepozytu ? "z depozytu" : w.sposob ? NAZWA_SPOSOBU[w.sposob] + (w.zgloszono ? ", " + fmtD(w.zgloszono) : "") : ""
  return jak ? "Zapłacone, " + jak : "Zapłacone"
}

const sumaWplat = (w: Wplata[]) => Math.round(w.reduce((a, x) => a + x.kwota, 0) * 100) / 100

/** Tytuł przelewu: po nim admin rozpoznaje wpłatę na wyciągu. Banki ucinają tytuł po 140 znakach, więc długą listę dat skracamy. */
function tytulPrzelewu(nazwa: string, w: Wplata[], dzis: string) {
  const daty = w.map((x) => fmtDR(x.data, dzis)), pre = nazwa ? nazwa + ", " : ""
  const pelny = pre + (w.length === 1 ? "mecz " : "mecze ") + daty.join(", ")
  return pelny.length <= 140 ? pelny : `${pre}${w.length} ${odmiana(w.length, "mecz", "mecze", "meczów")} ${daty[0]}-${daty[daty.length - 1]}`
}

function OknoPlatnosci({ nieoplacone, zaznaczone, nazwa, dane, faza, dzis, onZamknij, onKopiuj, onWyslane }: {
  dzis: string
  nieoplacone: Wplata[]
  zaznaczone: string[]
  nazwa: string
  dane: Finanse
  faza: Faza
  onZamknij: () => void
  onKopiuj: (etykieta: string, wartosc: string, zeSpacjami?: boolean) => Promise<boolean>
  onWyslane: (sposob: KodSposobu, wplaty: Wplata[]) => Promise<void>
}) {
  const zamknij = useRef<HTMLButtonElement>(null)
  const [sposob, setSposob] = useState<KodSposobu | null>(dane.sposoby[0]?.id ?? null)
  const [wybrane, setWybrane] = useState(() => new Set(zaznaczone))
  const placone = nieoplacone.filter((w) => wybrane.has(w.idMeczu))
  const kwota = sumaWplat(placone)
  const tytul = tytulPrzelewu(nazwa, placone, dzis)
  useBlokadaPrzewijania(true)
  useWstecz(true, onZamknij)
  const zamknijRef = useRef(onZamknij)
  zamknijRef.current = onZamknij

  useEffect(() => {
    const poprzedni = document.activeElement as HTMLElement | null
    const t = window.setTimeout(() => zamknij.current?.focus({ preventScroll: true }), 40)
    // Esc na dokumencie — fokus może być na wyłączonym przycisku (patrz szczegoly-meczu.tsx).
    const naKlawisz = (e: KeyboardEvent) => { if (e.key === "Escape") zamknijRef.current() }
    document.addEventListener("keydown", naKlawisz)
    return () => {
      window.clearTimeout(t)
      document.removeEventListener("keydown", naKlawisz)
      poprzedni?.focus?.({ preventScroll: true })
    }
  }, [])

  const s = dane.sposoby.find((x) => x.id === sposob) ?? null
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-labelledby="pp" onKeyDown={tabWOknie}>
      <button type="button" className="ovb" aria-label="Zamknij okno płatności" tabIndex={-1} onClick={onZamknij} />
      <section className="dlg fpd">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <h2 id="pp" className="hh" style={{ fontSize: 28, paddingRight: 48 }}>{placone.length === 1 ? `Płatność za mecz ${dl(placone[0].data, dzis)}` : placone.length ? `Płatność za ${placone.length} ${odmiana(placone.length, "mecz", "mecze", "meczów")}` : "Płatność"}: <span style={{ whiteSpace: "nowrap" }}>{zl(kwota)}</span></h2>
          <button ref={zamknij} type="button" className="xb xbc" onClick={onZamknij} aria-label="Zamknij okno (Esc)" title="Zamknij (Esc)">
            <X className="i i18" aria-hidden="true" />
          </button>
        </div>
        {nieoplacone.length > 1 ? (
          <fieldset className="fpl" disabled={faza !== ""}>
            <legend className="mut3">Za które mecze płacisz?</legend>
            {nieoplacone.map((w) => (
              <label key={w.idMeczu}>
                <input type="checkbox" checked={wybrane.has(w.idMeczu)} onChange={(e) => { const jest = e.target.checked; setWybrane((s) => { const n = new Set(s); if (jest) n.add(w.idMeczu); else n.delete(w.idMeczu); return n }) }} />
                <span>{dl(w.data, dzis)}</span>
                <span className="tn">{zl(w.kwota)}</span>
              </label>
            ))}
          </fieldset>
        ) : null}
        <div role="radiogroup" aria-label="Sposób płatności" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(200px,100%),1fr))", gap: 10 }}>
          {dane.sposoby.map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={sposob === x.id} className={`cat ${sposob === x.id ? "on" : ""}`} style={{ height: "auto", padding: "14px 16px", flexDirection: "column", alignItems: "flex-start", justifyContent: "flex-start", gap: 2, border: "1px solid var(--ln2)", textAlign: "left" }} onClick={() => setSposob(x.id)}>
              <span style={{ fontWeight: 500 }}>{x.l}</span>
              <span style={{ fontSize: 13, opacity: 0.75 }}>{x.s}</span>
            </button>
          ))}
        </div>
        {s ? (
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "14px 16px", borderRadius: 10, background: "var(--sk)" }}>
            <span className="mut" style={{ fontSize: 14 }}>{s.lab}</span>
            <span className="tn" style={{ font: "500 18px Inter,system-ui,sans-serif" }}>{s.val}</span>
            {s.kopiuj ? (
              <PrzyciskOdRazu key={s.id} wariant="lk" ikona={Copy} gotowe="Skopiowano" style={{ marginLeft: "auto" }} onWykonaj={() => onKopiuj(s.lab, s.val)}>Kopiuj</PrzyciskOdRazu>
            ) : null}
          </div>
        ) : null}
        {s?.kopiuj && placone.length ? (
          <div style={{ display: "flex", alignItems: "center", gap: "4px 12px", flexWrap: "wrap", padding: "14px 16px", borderRadius: 10, background: "var(--sk)" }}>
            <span className="mut" style={{ fontSize: 14 }}>Tytuł</span>
            <span style={{ flex: "1 1 200px", fontWeight: 500, overflowWrap: "anywhere" }}>{tytul}</span>
            <PrzyciskOdRazu key={tytul} wariant="lk" ikona={Copy} gotowe="Skopiowano" style={{ marginLeft: "auto" }} onWykonaj={() => onKopiuj("Tytuł przelewu", tytul, true)} aria-label="Kopiuj tytuł przelewu">Kopiuj</PrzyciskOdRazu>
          </div>
        ) : null}
        <p className="mut3" style={{ margin: 0, fontSize: 13 }}>{placone.length > 1 && s?.kopiuj ? "Wyślij całą kwotę jednym przelewem. " : ""}{sposob === "gotowka" ? "Zgłoś dopiero po przekazaniu gotówki. " : ""}Wpłatę potwierdza administrator.</p>
        {dane.zgloszenia && sposob ? (
          <div>
            <PrzyciskAkcji faza={faza} ikona={Check} gotowe="Zgłoszono" disabled={!placone.length} onClick={() => void onWyslane(sposob, placone)}>{sposob === "gotowka" ? "Zapłacono gotówką" : "Oznacz jako wysłane"}</PrzyciskAkcji>
          </div>
        ) : null}
      </section>
    </div>
  )
}

function Moneta({ id, cls, i }: { id: string; cls: string; i: number }) {
  return (
    <svg data-moneta={id} className={`coin ${cls}`} style={{ ["--i" as string]: i }} viewBox="0 0 64 30" aria-hidden="true">
      <ellipse cx="32" cy="20" rx="31" ry="9.5" className="ce" />
      <rect x="1" y="10" width="62" height="10" className="cb" />
      <path d="M1 10V20M63 10V20" className="cs" />
      <ellipse cx="32" cy="10" rx="31" ry="9.5" className="ct" />
      <ellipse cx="32" cy="10" rx="20" ry="5.6" className="cr" />
    </svg>
  )
}

function MonetaLegendy({ due = false }: { due?: boolean }) {
  return (
    <svg className={`lgc ${due ? "due" : ""}`} viewBox="0 0 22 13">
      <ellipse cx="11" cy="8.5" rx="10" ry="4" className="ce" />
      {due ? null : <rect x="1" y="4.5" width="20" height="4" className="cb" />}
      <ellipse cx="11" cy="4.5" rx="10" ry="4" className="ct" />
    </svg>
  )
}
