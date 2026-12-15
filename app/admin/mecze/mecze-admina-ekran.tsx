"use client"

/**
 * MeczeAdminaEkran — ekran „Mecze” w panelu admina (/admin/mecze)
 *
 * Co to jest: po lewej lista meczów w sekcjach „Do rozliczenia” → „Nadchodzące” → „Rozegrane i odwołane”
 * z nagłówkami miesięcy (filtr statusu, szukanie, „Zaznacz kilka” z odwołaniem /
 * usunięciem), po prawej szczegóły wybranego meczu z edycją pól, składu i płatności oraz
 * rozliczeniem i losowaniem drużyn, albo kreator nowego meczu (kreator-meczu.tsx) — 1:1 z prototypu Claude Design
 * (Admin.dc.html, zakładka „Mecze”).
 * Eksportuje: MeczeAdminaEkran. Props: `poczatkowe` (DaneMeczowAdmina z lib/admin-mecze.ts),
 * `mecz` (id do otwarcia), `edycja` (od razu w edycji), `filtr` (z adresu strony).
 * Używany przez: app/admin/mecze/page.tsx.
 * Uwagi:
 * - Zmiany w formularzu idą przez okno potwierdzenia (jak w prototypie): zapis pokazuje listę zmian
 *   i kto dostanie powiadomienie; odrzucenie niezapisanych zmian też pyta.
 * - Po zapisie API odsyła świeże dane, a router.refresh() odświeża licznik „Do rozliczenia”
 *   przy zakładce w AppShell.
 * - Szkic zachowuje odcisk z chwili otwarcia. Po konflikcie admin może sprawdzić swoje
 *   zmiany przed odrzuceniem szkicu i ponownym wczytaniem meczu.
 * - Wysyłamy tylko zmienione decyzje o gotówce, bo samo dopisanie osoby nie oznacza wpłaty.
 * - Na telefonie (jedna kolumna) wybór meczu przewija do jego szczegółów.
 * - Losowanie i przypięcia dotyczą zapisanego składu, więc są dostępne poza edycją.
 * - Odwołanie / usunięcie (prośba Mateusza, żeby było wiadomo, gdzie klikać): ikonki po najechaniu na mecz
 *   na liście (na telefonie przy wybranym meczu), przyciski w stopce „Edytuj” i w pasku „Zaznacz kilka”.
 *   W pasku oba przyciski są zawsze — nieaktywny mówi w podpowiedzi, czemu (np. mecz już rozegrany).
 *   Dozwolone wg moznaUsunacMecz / status „up”; resztę (głosy MVP, zgłoszone wpłaty) sprawdza serwer.
 * - Pod składem: kto zgłosił nieobecność (MeczAdmina.nieobecni) — tylko do wglądu, zgłasza zawodnik.
 *   Dopisanie takiej osoby usuwa zgłoszenie — „Sprawdź zmiany” o tym uprzedza, tak jak o potwierdzonej
 *   gotówce, która blokuje usunięcie ze składu (reguły serwera w lib/admin-mecze.ts).
 */
import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Ban, ChevronRight, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { PrzyciskGlowny, useToast } from "@/components/vm/ui"
import { MON, WD, WDS, fmtD, krotkieMiejsce, zl } from "@/components/vm/mecz-format"
import type { DaneMeczowAdmina, MeczAdmina, StatusMeczu } from "@/lib/admin-mecze"
import { LosowanieDruzyn } from "./losowanie-druzyn"
import { KreatorMeczu, nowyKreator, type StanKreatora } from "./kreator-meczu"
import { FormularzMeczu, OknoPotwierdzenia, mdl, norm, plural, polaPoprawne, type PolaMeczu, type Potwierdzenie } from "./formularz-meczu"

type Filtr = "all" | StatusMeczu
const FILTRY: Filtr[] = ["all", "up", "due", "done", "cancel"]
const MST: Record<Filtr, { l: string; one: string; c: string }> = {
  all: { l: "Wszystkie", one: "", c: "" },
  up: { l: "Nadchodzące", one: "Nadchodzący", c: "var(--ink)" },
  due: { l: "Do rozliczenia", one: "Do rozliczenia", c: "var(--bad)" },
  done: { l: "Rozegrane", one: "Rozliczony", c: "var(--ok)" },
  cancel: { l: "Odwołane", one: "Odwołany", c: "#8F99C6" },
}
// Na liście odznaka tylko przy odwołanym — status „do rozliczenia / rozegrany” mówi już nagłówek sekcji.
const ODZNAKA: Partial<Record<StatusMeczu, [string, string]>> = { cancel: ["bd-off", "Odwołany"] }

type Szkic = { id: string; odciskZapisow: string; pola: PolaMeczu; osoby: string[]; gotowka: string[] }
type Okno = { k: "mconflict"; blad: string } | { k: "msettle" | "mcancel" | "mdelete" | "mreview" | "mdiscard" | "bcancel" | "bdelete" | "wdiscard"; ids?: string[]; next?: string | null; exit?: boolean; kreator?: boolean }

const mlabel = (m: MeczAdmina) => m.tytul || WD[new Date(m.data + "T12:00:00").getDay()] + " " + fmtD(m.data)
const powodTxt = (m: MeczAdmina) => m.powod ?? ""
const zlote = (n: number) => zl(n) + " zł"
const szkicZ = (m: MeczAdmina): Szkic => ({
  id: m.id, odciskZapisow: m.odciskZapisow,
  pola: { tytul: m.tytul, data: m.data, start: m.start, koniec: m.koniec, hala: m.miejsce, skladka: String(m.skladka), pojemnosc: String(m.pojemnosc) },
  osoby: m.osoby.map((o) => o.id),
  gotowka: m.osoby.filter((o) => o.zaplacone && !o.zDepozytu).map((o) => o.id),
})

// Lista w sekcjach: wcześniej dwa sklejone bloki (nadchodzące rosnąco, reszta malejąco) bez roku —
// po 11.01 od razu było 15.12, a nierozliczony mecz ginął w historii.
const MIESIACE = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"]
type Sekcja = { k: "due" | "up" | "past"; mecze: MeczAdmina[] }
function sekcje(lista: MeczAdmina[]): Sekcja[] {
  const rosnaco = (a: MeczAdmina, b: MeczAdmina) => (a.data + a.start < b.data + b.start ? -1 : 1)
  const s: Sekcja[] = [
    { k: "due", mecze: lista.filter((m) => m.status === "due").sort(rosnaco) },
    { k: "up", mecze: lista.filter((m) => m.status === "up").sort(rosnaco) },
    { k: "past", mecze: lista.filter((m) => m.status === "done" || m.status === "cancel").sort((a, b) => -rosnaco(a, b)) },
  ]
  return s.filter((x) => x.mecze.length)
}
/** Kolejne mecze sekcji pogrupowane po miesiącu („grudzień 2026”). */
function poMiesiacach(mecze: MeczAdmina[]) {
  const g: { mies: string; mecze: MeczAdmina[] }[] = []
  for (const m of mecze) {
    const mies = MIESIACE[Number(m.data.slice(5, 7)) - 1] + " " + m.data.slice(0, 4)
    if (g[g.length - 1]?.mies === mies) g[g.length - 1].mecze.push(m)
    else g.push({ mies, mecze: [m] })
  }
  return g
}

export function MeczeAdminaEkran({ poczatkowe, mecz, edycja, filtr }: { poczatkowe: DaneMeczowAdmina; mecz: string; edycja: boolean; filtr: string }) {
  const router = useRouter()
  const pokaz = useToast()
  const [dane, setDane] = useState(poczatkowe)
  const [mf, setMf] = useState<Filtr>(FILTRY.includes(filtr as Filtr) ? (filtr as Filtr) : "all")
  const [mfo, setMfo] = useState(false)
  const [mq, setMq] = useState("")
  const [bulk, setBulk] = useState(false)
  const [chk, setChk] = useState<string[]>([])
  const [msel, setMsel] = useState<string | null>(() => {
    if (poczatkowe.mecze.some((m) => m.id === mecz)) return mecz
    const f = FILTRY.includes(filtr as Filtr) ? (filtr as Filtr) : "all"
    return sekcje(poczatkowe.mecze.filter((m) => f === "all" || m.status === f))[0]?.mecze[0]?.id ?? null
  })
  const [medit, setMedit] = useState(edycja && poczatkowe.mecze.some((m) => m.id === mecz))
  const [draft, setDraft] = useState<Szkic | null>(null)
  const [kreator, setKreatorStan] = useState<StanKreatora | null>(null)
  const setKreator = (fn: (w: StanKreatora) => StanKreatora) => setKreatorStan((w) => (w ? fn(w) : w))
  const [dlg, setDlg] = useState<Okno | null>(null)
  const [zajety, setZajety] = useState(false)
  const prawa = useRef<HTMLDivElement>(null)

  const nazwy = useMemo(() => {
    const n = new Map<string, string>()
    dane.zawodnicy.forEach((z) => n.set(z.id, z.nazwa))
    dane.mecze.forEach((m) => m.osoby.forEach((o) => n.set(o.id, o.nazwa)))
    return n
  }, [dane])

  const m0 = dane.mecze.find((m) => m.id === msel) ?? null
  const cur = m0 ? (draft && draft.id === m0.id ? draft : szkicZ(m0)) : null

  // ───── Różnice szkicu względem meczu (lista w oknie „Sprawdź zmiany”) ─────
  function mDiff(m: MeczAdmina, d: Szkic) {
    const b = szkicZ(m).pola, p = d.pola
    const rows: { l: string; a?: string; b: string }[] = [], fields: string[] = []
    let wszyscy = false
    const tl = (t: string) => t || "bez tytułu"
    if (p.tytul.trim() !== b.tytul) { rows.push({ l: "Tytuł", a: tl(b.tytul), b: tl(p.tytul.trim()) }); fields.push("tytuł"); wszyscy = true }
    if (p.data !== b.data || p.start !== b.start || p.koniec !== b.koniec) { rows.push({ l: "Termin", a: mdl(b.data) + ", " + b.start + "–" + b.koniec, b: mdl(p.data) + ", " + p.start + "–" + p.koniec }); fields.push("termin"); wszyscy = true }
    if (p.hala !== b.hala) { rows.push({ l: "Hala", a: b.hala, b: p.hala }); fields.push("hala"); wszyscy = true }
    if (Number(p.skladka) !== m.skladka) { rows.push({ l: "Składka", a: zlote(m.skladka), b: zlote(Number(p.skladka) || 0) }); fields.push("składka"); wszyscy = true }
    if (Number(p.pojemnosc) !== m.pojemnosc) { rows.push({ l: "Limit miejsc", a: String(m.pojemnosc), b: p.pojemnosc }); fields.push("limit miejsc") }
    const przed = m.osoby.map((o) => o.id)
    const poz = (lista: string[], cap: number, id: string) => { const k = lista.indexOf(id); return k < 0 ? "poza składem" : k < cap ? "w składzie" : "rezerwa R" + (k - cap + 1) }
    const ludzie = [...new Set(przed.concat(d.osoby))]
    let sq = 0
    ludzie.forEach((id) => { const a = poz(przed, m.pojemnosc, id), c = poz(d.osoby, Number(p.pojemnosc) || 0, id); if (a !== c) { rows.push({ l: nazwy.get(id) ?? "Zawodnik", a, b: c }); sq++ } })
    if (sq) fields.push("skład")
    const gotowkaPrzed = szkicZ(m).gotowka
    const potwierdzonaGotowka: string[] = [], cofnietaGotowka: string[] = []
    for (const id of d.osoby.slice(0, Number(p.pojemnosc))) {
      const oplacono = d.gotowka.includes(id)
      if (gotowkaPrzed.includes(id) === oplacono) continue
      if (oplacono) potwierdzonaGotowka.push(id)
      else cofnietaGotowka.push(id)
      rows.push({ l: nazwy.get(id) ?? "Zawodnik", b: oplacono ? "potwierdzenie wpłaty gotówką" : "cofnięcie wpłaty gotówką" })
    }
    if (potwierdzonaGotowka.length || cofnietaGotowka.length) fields.push("płatności")
    const regs = d.osoby.length
    const note = wszyscy ? `Powiadomienie dostanie ${regs} ${plural(regs, "zapisana osoba", "zapisane osoby", "zapisanych osób")}.` : sq ? `Powiadomienie dostaną osoby, których dotyczy zmiana składu: ${sq}.` : "Ta zmiana nie wysyła powiadomień."
    const wypisaniZDep = m.osoby.filter((o) => o.zDepozytu && !d.osoby.includes(o.id)).length
    // Te same reguły co na serwerze (lib/admin-mecze.ts) — uprzedzamy, zanim admin zatwierdzi.
    const skladPo = d.osoby.slice(0, Number(p.pojemnosc) || 0)
    const wypadaGotowka = m.status === "due" ? gotowkaPrzed.filter((id) => przed.slice(0, m.pojemnosc).includes(id) && !skladPo.includes(id)) : []
    const wracaja = m.nieobecni.filter((o) => d.osoby.includes(o.id) && !przed.includes(o.id))
    const uwagi = (wypisaniZDep ? " Wypisanym osobom, które zapłaciły z depozytu, kwota wróci na depozyt." : "")
      + (wracaja.length ? ` Dopisanie usunie zgłoszoną nieobecność: ${wracaja.map((o) => o.nazwa).join(", ")}.` : "")
      + (wypadaGotowka.length ? ` Nie da się tego zapisać: ${wypadaGotowka.map((id) => nazwy.get(id) ?? "Zawodnik").join(", ")} ma potwierdzoną wpłatę gotówką. Najpierw cofnij wpłatę i zapisz, potem zmień skład.` : "")
    return { rows, fields, potwierdzonaGotowka, cofnietaGotowka, note: note + uwagi }
  }
  const dirty = !!(m0 && draft && draft.id === m0.id && mDiff(m0, draft).rows.length)

  // ───── Akcje ─────
  async function wyslij(url: string, method: string, body: unknown, ok: (j: Record<string, unknown>) => void) {
    setZajety(true)
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      if (method === "PATCH" && r.status === 409) {
        setDlg({ k: "mconflict", blad: j.blad || "Dane meczu zmieniły się w międzyczasie." })
        return
      }
      if (!r.ok) { pokaz("err", j.blad || "Nie udało się zapisać zmian."); return }
      setDane(j.dane)
      ok(j)
      router.refresh()
    } catch {
      pokaz("err", "Brak połączenia. Spróbuj ponownie.")
    } finally {
      setZajety(false)
    }
  }

  const przewinDoSzczegolow = () => requestAnimationFrame(() => { if (window.matchMedia("(max-width: 1180px)").matches) prawa.current?.scrollIntoView({ behavior: "smooth", block: "start" }) })
  function wybierz(id: string) {
    if (kreator) { setDlg({ k: "wdiscard", next: id }); return }
    if (medit && dirty && msel !== id) { setDlg({ k: "mdiscard", next: id }); return }
    setMsel(id); setMedit(false); setDraft(null)
    przewinDoSzczegolow()
  }
  function otworzKreator() {
    if (kreator) return
    if (medit && dirty) { setDlg({ k: "mdiscard", kreator: true }); return }
    setKreatorStan(nowyKreator(dane)); setMedit(false); setDraft(null)
    przewinDoSzczegolow()
  }
  function wyjdzZEdycji() {
    if (dirty) { setDlg({ k: "mdiscard", next: msel, exit: true }); return }
    setMedit(false); setDraft(null)
  }
  const zmienSzkic = (p: Partial<Szkic>) => { if (!m0) return; setDraft((d) => ({ ...(d && d.id === m0.id ? d : szkicZ(m0)), ...p })) }

  // ───── Lista ─────
  const q = norm(mq).trim()
  const trafia = (m: MeczAdmina) => !q || q.split(/\s+/).every((w) => norm([mlabel(m), fmtD(m.data), mdl(m.data), m.miejsce, m.tytul, m.powod ?? ""].join(" ")).includes(w))
  const wFiltrze = (m: MeczAdmina, f: Filtr) => f === "all" || m.status === f
  const grupy = sekcje(dane.mecze.filter((m) => wFiltrze(m, mf) && trafia(m)))
  const rokTeraz = String(new Date().getFullYear())
  const tytulSekcji = (k: Sekcja["k"]) => k === "due" ? "Do rozliczenia" : k === "up" ? "Nadchodzące" : mf === "done" ? "Rozegrane" : mf === "cancel" ? "Odwołane" : "Rozegrane i odwołane"
  const opisWiersza = (m: MeczAdmina) => {
    // W „Do rozliczenia” nie ma nagłówków miesięcy, więc rok starszego meczu idzie do opisu (w kolumnie daty rozpychał wiersz na telefonie).
    const t = (m.status === "due" && m.data.slice(0, 4) !== rokTeraz ? m.data.slice(0, 4) + " · " : "") + `${m.start}–${m.koniec}, ${krotkieMiejsce(m.miejsce)}`
    if (m.status === "cancel") return powodTxt(m) ? "Powód: " + powodTxt(m) : t // „Odwołany” mówi odznaka
    if (m.status === "up") {
      const n = m.osoby.length
      return `${t} · ${Math.min(n, m.pojemnosc)}/${m.pojemnosc}${n > m.pojemnosc ? ` + ${n - m.pojemnosc} rez.` : ""}`
    }
    if (m.status === "due" && m.skladka > 0) {
      const nie = m.osoby.slice(0, m.pojemnosc).filter((o) => !o.zaplacone).length
      return nie ? `${t} · nie zapłaciło: ${nie}` : `${t} · wszyscy zapłacili`
    }
    return t
  }
  const ile = (f: Filtr) => dane.mecze.filter((m) => wFiltrze(m, f)).length
  const zaznaczone = chk.filter((id) => dane.mecze.some((m) => m.id === id))
  const moznaOdwolacZazn = zaznaczone.every((id) => dane.mecze.find((m) => m.id === id)?.status === "up")
  const moznaUsunacZazn = zaznaczone.every((id) => { const m = dane.mecze.find((x) => x.id === id); return !!m && moznaUsunacMecz(m) })

  // ───── Okna potwierdzenia ─────
  function okno(): Potwierdzenie | null {
    if (!dlg) return null
    const zamknijEdycje = () => { setDlg(null); setMedit(false); setDraft(null) }
    if (dlg.k === "bcancel" || dlg.k === "bdelete") {
      // Bez `ids` — zaznaczone w „Zaznacz kilka”; z `ids` — jeden mecz z ikonki na liście.
      const del = dlg.k === "bdelete", ids = dlg.ids ?? zaznaczone, n = ids.length
      const jeden = dlg.ids && n === 1 ? dane.mecze.find((m) => m.id === ids[0]) ?? null : null
      const rozegrane = del && ids.some((id) => dane.mecze.find((m) => m.id === id)?.status === "due")
      return {
        kicker: jeden ? "Mecz " + fmtD(jeden.data) : "Zaznaczone mecze: " + n,
        tytul: jeden ? `${del ? "Usunąć" : "Odwołać"} mecz ${fmtD(jeden.data)}?` : del ? "Usunąć zaznaczone mecze?" : "Odwołać zaznaczone mecze?",
        linie: del
          ? ["Usunięte zostaną też zapisy i powiązane ogłoszenia."].concat(rozegrane ? ["Rozegrane mecze znikną też z frekwencji i statystyk sezonu."] : [], ["Tej operacji nie można cofnąć."])
          : ["Zapisani dostaną powiadomienie z powodem.", jeden ? "Składka za ten termin nie będzie naliczana." : "Składki za te terminy nie będą naliczane."],
        pole: del ? undefined : { l: "Powód (zobaczą go zawodnicy)", ph: "Np. przerwa świąteczna" },
        nie: "Zostaw", tak: (del ? "Usuń " : "Odwołaj ") + (jeden ? "mecz" : "mecze"), niebezpieczne: true,
        onTak: (powod) => wyslij("/api/admin/mecze/zbiorczo", "POST", { akcja: del ? "usun" : "odwolaj", ids, powod }, () => {
          setDlg(null); setChk((c) => c.filter((x) => !ids.includes(x)))
          if (del && msel && ids.includes(msel)) { setMsel(null); setMedit(false); setDraft(null) }
          pokaz("ok", del ? `Usunięto ${n} ${plural(n, "mecz", "mecze", "meczów")}.` : `Odwołano ${n} ${plural(n, "mecz", "mecze", "meczów")}. Zapisani dostali powiadomienie.`)
        }),
      }
    }
    if (dlg.k === "wdiscard") {
      return {
        kicker: "Nowy mecz", tytul: "Przerwać dodawanie meczu?", linie: ["Wpisane dane nie zostaną zapisane."], nie: "Wróć do kreatora", tak: "Przerwij", niebezpieczne: true,
        onTak: () => { setDlg(null); setKreatorStan(null); if (dlg.next) { setMsel(dlg.next); setMedit(false); setDraft(null); przewinDoSzczegolow() } },
      }
    }
    if (!m0 || !cur) return null
    const kicker = mlabel(m0)
    const sklad = m0.osoby.slice(0, m0.pojemnosc)
    switch (dlg.k) {
      case "mconflict":
        return {
          kicker, tytul: "Nie zapisano zmian", linie: [dlg.blad], uwaga: "Odświeżenie zastąpi niezapisane zmiany aktualnymi danymi meczu.",
          nie: "Wróć do szkicu", tak: "Odśwież mecz",
          onTak: () => window.location.assign(`/admin/mecze?mecz=${m0.id}&edycja=1&filtr=${mf}`),
        }
      case "mreview": {
        const df = mDiff(m0, cur)
        return {
          kicker, tytul: "Sprawdź zmiany przed zapisem", diff: df.rows, uwaga: df.note, nie: "Wróć do edycji", tak: "Zapisz zmiany",
          onTak: () => wyslij(`/api/admin/mecze/${m0.id}`, "PATCH", {
            ...cur.pola, skladka: Number(cur.pola.skladka), pojemnosc: Number(cur.pola.pojemnosc),
            osoby: cur.osoby, odciskZapisow: cur.odciskZapisow,
            potwierdzonaGotowka: df.potwierdzonaGotowka, cofnietaGotowka: df.cofnietaGotowka,
          }, () => {
            zamknijEdycje(); pokaz("ok", `Zapisano zmiany w meczu ${fmtD(cur.pola.data)}.`)
          }),
        }
      }
      case "mdiscard":
        return {
          kicker, tytul: "Odrzucić niezapisane zmiany?", linie: [`Zmiany w meczu ${fmtD(m0.data)} nie zostały zapisane. Jeśli przejdziesz dalej, przepadną.`],
          nie: "Wróć do edycji", tak: "Odrzuć zmiany", niebezpieczne: true,
          onTak: () => { zamknijEdycje(); if (dlg.kreator) setKreatorStan(nowyKreator(dane)); else if (!dlg.exit && dlg.next) { setMsel(dlg.next); przewinDoSzczegolow() } },
        }
      case "msettle": {
        const paid = sklad.filter((o) => o.zaplacone), dep = paid.filter((o) => o.zDepozytu).length, un = sklad.length - paid.length
        const gotowka = (paid.length - dep) * m0.skladka
        return {
          kicker, tytul: `Rozliczyć mecz ${fmtD(m0.data)}?`,
          linie: [
            `Wpływ do kasy: ${zlote(gotowka)} (zapłaciło ${paid.length} z ${sklad.length} ${plural(sklad.length, "osoby", "osób", "osób")}${dep ? `, w tym ${dep} z depozytu` : ""}).`,
            un ? `Zaległe składki (${un}, razem ${zlote(un * m0.skladka)}) zostaną w Finansach, w sekcji Do załatwienia.` : "Wszyscy zapłacili.",
          ],
          uwaga: "Po rozliczeniu danych meczu nie można już zmieniać.", nie: "Zostaw", tak: "Rozlicz mecz",
          onTak: () => wyslij(`/api/admin/mecze/${m0.id}/rozlicz`, "POST", {}, (j) => {
            zamknijEdycje(); pokaz("ok", `Mecz ${fmtD(m0.data)} został rozliczony. Do kasy wpłynęło ${zlote(Number(j.wplyw) || 0)}.`)
          }),
        }
      }
      case "mcancel": {
        const n = m0.osoby.length
        return {
          kicker, tytul: `Odwołać mecz ${fmtD(m0.data)}?`,
          linie: [`Zapisanych osób: ${n}. Każda dostanie powiadomienie z powodem odwołania.`, "Składka za ten termin nie będzie naliczana."],
          pole: { l: "Powód (zobaczą go zawodnicy)", ph: "Np. hala zamknięta z powodu awarii" }, nie: "Zostaw", tak: "Odwołaj mecz", niebezpieczne: true,
          onTak: (powod) => wyslij("/api/admin/mecze/zbiorczo", "POST", { akcja: "odwolaj", ids: [m0.id], powod }, () => {
            zamknijEdycje(); pokaz("ok", `Mecz ${fmtD(m0.data)} został odwołany. Zapisani dostali powiadomienie.`)
          }),
        }
      }
      case "mdelete": {
        const n = m0.osoby.length
        return {
          kicker, tytul: `Usunąć mecz ${fmtD(m0.data)}?`, linie: [`Usunięte zostaną też zapisy (${n}) i powiązane ogłoszenia.`].concat(m0.status === "due" ? ["Mecz już się odbył — zniknie też z frekwencji i statystyk sezonu."] : [], ["Tej operacji nie można cofnąć."]),
          nie: "Zostaw", tak: "Usuń mecz", niebezpieczne: true,
          onTak: () => wyslij("/api/admin/mecze/zbiorczo", "POST", { akcja: "usun", ids: [m0.id] }, () => {
            zamknijEdycje(); setMsel(null); pokaz("ok", `Usunięto mecz ${fmtD(m0.data)}.`)
          }),
        }
      }
    }
    return null
  }

  // ───── Szczegóły ─────
  const st = m0?.status
  const moznaUsunac = !!m0 && moznaUsunacMecz(m0)
  const zablokowany = st === "done" || st === "cancel"
  const df = m0 && cur && dirty ? mDiff(m0, cur) : null
  const osobyF = cur ? cur.osoby.map((id) => ({ id, nazwa: nazwy.get(id) ?? "Zawodnik", zDepozytu: m0?.osoby.find((o) => o.id === id)?.zDepozytu })) : []
  const notka = m0 ? (m0.status === "cancel" ? (powodTxt(m0) ? `Powód odwołania: ${powodTxt(m0)}.` : "Mecz został odwołany.") : medit && zablokowany ? "Dane rozliczonego meczu są zablokowane." : "") : ""
  const biezacy = MST[mf]

  return (
    <>
      <h1 className="sr">Panel admina: Mecze</h1>
      <div className="ck2">
        <section className="card lc" aria-labelledby="mlh">
          <div className="lch"><h2 id="mlh" className="h2">Mecze</h2><span className="sp" /><PrzyciskGlowny ikona={Plus} onClick={otworzKreator}>Nowy mecz</PrzyciskGlowny></div>
          <div className="lcf">
            <div className={`ofl ${mfo ? "open" : ""}`}>
              <button type="button" className="oflb" aria-expanded={mfo} aria-controls="mfo" aria-label={`Filtr meczów: ${biezacy.l}. ${mfo ? "Zwiń" : "Rozwiń"} listę`} onClick={() => setMfo((v) => !v)}>
                {biezacy.c ? <span className="ofld" style={{ background: biezacy.c }} aria-hidden="true" /> : null}
                {biezacy.l}
                <span className="scn">{ile(mf)}</span>
                <ChevronRight className="i i18 oflc" aria-hidden="true" />
              </button>
              <div className="ofo" id="mfo" role="group" aria-label="Filtr meczów" aria-hidden={!mfo}>
                {FILTRY.filter((f) => f !== mf).map((f, i) => (
                  <button key={f} type="button" className="ofi" style={{ ["--i" as string]: i }} tabIndex={mfo ? 0 : -1} onClick={() => { setMf(f); setMfo(false); setChk([]) }}>
                    {MST[f].c ? <span className="ofld" style={{ background: MST[f].c }} aria-hidden="true" /> : null}
                    {MST[f].l}
                    <span className="scn">{ile(f)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="lcf">
            <label className="sq">
              <Search className="i i18" aria-hidden="true" />
              <input value={mq} onChange={(e) => setMq(e.target.value)} placeholder="Szukaj meczu" aria-label="Szukaj meczu" autoComplete="off" />
            </label>
            <button type="button" className="lk" aria-pressed={bulk} onClick={() => { setBulk((v) => !v); setChk([]) }}>{bulk ? "Zakończ zaznaczanie" : "Zaznacz kilka"}</button>
          </div>
          <div className="mls" aria-label="Lista meczów">
            {grupy.map((g) => (
              <section key={g.k} className="mgr" aria-labelledby={"mg-" + g.k}>
                <h3 id={"mg-" + g.k} className={`mgh ${g.k === "due" ? "due" : ""}`}>{tytulSekcji(g.k)}<span className="scn">{g.mecze.length}</span></h3>
                {g.k === "due" ? <p className="mgo">Te mecze już się odbyły. Sprawdź, kto zapłacił, i kliknij „Rozlicz mecz”.</p> : null}
                {(g.k === "due" ? [{ mies: "", mecze: g.mecze }] : poMiesiacach(g.mecze)).map((gm) => (
                  <div key={gm.mies || "due"}>
                    {gm.mies ? <h4 className="mgm">{gm.mies}</h4> : null}
                    <div role="list">
            {gm.mecze.map((m) => {
              const dt = new Date(m.data + "T12:00:00"), b = ODZNAKA[m.status], on = !kreator && m.id === msel
              return (
                <div role="listitem" className="mli" key={m.id}>
                  {bulk ? <input type="checkbox" className="mcb" checked={chk.includes(m.id)} onChange={(e) => setChk((c) => (e.target.checked ? c.concat([m.id]) : c.filter((x) => x !== m.id)))} aria-label={`Zaznacz mecz ${fmtD(m.data)}`} /> : null}
                  <button type="button" className={`mrw ${on ? "on" : ""} ${m.status === "cancel" ? "cx" : ""}`} aria-current={on ? "true" : undefined} onClick={() => wybierz(m.id)}>
                    <span className="mdn"><span className="num">{dt.getDate()}</span><span className="mdw">{WDS[dt.getDay()]}, {MON[dt.getMonth()]}</span></span>
                    <span className="mtt"><b>{mlabel(m)}</b><small>{opisWiersza(m)}</small></span>
                    {b ? <span className={`bd ${b[0]}`}>{b[1]}</span> : null}
                  </button>
                  {!bulk && (m.status === "up" || moznaUsunacMecz(m)) ? (
                    <span className="mha">
                      {m.status === "up" ? <button type="button" className="mhb" title="Odwołaj mecz" aria-label={`Odwołaj mecz ${fmtD(m.data)}`} onClick={() => setDlg({ k: "bcancel", ids: [m.id] })}><Ban className="i" aria-hidden="true" /></button> : null}
                      {moznaUsunacMecz(m) ? <button type="button" className="mhb dng" title="Usuń mecz" aria-label={`Usuń mecz ${fmtD(m.data)}`} onClick={() => setDlg({ k: "bdelete", ids: [m.id] })}><Trash2 className="i" aria-hidden="true" /></button> : null}
                    </span>
                  ) : null}
                </div>
              )
            })}
                    </div>
                  </div>
                ))}
              </section>
            ))}
            {grupy.length === 0 ? <p className="mut3 emp">{q ? "Żaden mecz nie pasuje do wpisanego tekstu." : "W tym widoku nie ma meczów."}</p> : null}
          </div>
          {bulk && zaznaczone.length > 0 ? (
            <div className="blk">
              <span style={{ fontWeight: 500 }}>Zaznaczono: {zaznaczone.length}</span>
              <span className="sp" />
              <button type="button" className="b2 sm" disabled={!moznaOdwolacZazn} title={moznaOdwolacZazn ? undefined : "Odwołać można tylko nadchodzące mecze"} onClick={() => setDlg({ k: "bcancel" })}>Odwołaj</button>
              <button type="button" className="b2 sm dng" disabled={!moznaUsunacZazn} title={moznaUsunacZazn ? undefined : "Wśród zaznaczonych jest mecz rozliczony albo z wpłatami — takiego nie można usunąć"} onClick={() => setDlg({ k: "bdelete" })}>Usuń</button>
            </div>
          ) : null}
        </section>

        <div className="rc" ref={prawa}>
          {kreator ? (
            <KreatorMeczu
              w={kreator} setW={setKreator} dane={dane} zajety={zajety}
              onAnuluj={() => setDlg({ k: "wdiscard" })}
              onZmienHale={(stara, nowa, gotowe) => wyslij("/api/admin/mecze/hala", "POST", { stara, nowa }, (j) => {
                const n = Number(j.zmienione) || 0
                gotowe()
                pokaz("ok", `Poprawiono nazwę hali w ${n} ${plural(n, "meczu", "meczach", "meczach")}.`)
              })}
              onDodaj={(body) => wyslij("/api/admin/mecze", "POST", body, (j) => {
                const ids = (j.ids as string[]) ?? [], n = ids.length, d0 = String(body.daty && (body.daty as string[])[0])
                setKreatorStan(null); setMf("up"); setMq(""); if (ids[0]) setMsel(ids[0])
                pokaz("ok", (n === 1 ? `Dodano spotkanie ${fmtD(d0)}` : `Dodano ${n} ${plural(n, "spotkanie", "spotkania", "spotkań")} od ${fmtD(d0)}`) + ". Zawodnicy w składzie dostali powiadomienie.")
              })}
            />
          ) : m0 && cur && st ? (
            <section className="card ed" aria-labelledby="mdh">
              <div className="edh">
                <h2 id="mdh" className="h2 sm">Szczegóły meczu</h2>
                <span className="sst"><span className="ofld" style={{ background: MST[st].c }} aria-hidden="true" />{MST[st].one}</span>
                {medit ? <span className="edc">Edycja</span> : null}
                <span className="sp" />
                {!medit ? (
                  <>
                    {st === "due" ? <PrzyciskGlowny onClick={() => setDlg({ k: "msettle" })}>Rozlicz mecz</PrzyciskGlowny> : null}
                    <button type="button" className="b2" onClick={() => { setMedit(true); setDraft(null) }}><Pencil className="i i18" aria-hidden="true" /> Edytuj</button>
                    {/* Odwołanie i usunięcie: ikonki na liście meczów i stopka „Edytuj” (decyzja Mateusza). */}
                  </>
                ) : (
                  <span className="mut3 edd">{df ? "Zmienione: " + df.fields.join(", ") : "Bez zmian"}</span>
                )}
              </div>
              {notka ? <p className="note">{notka}</p> : null}
              <FormularzMeczu
                pola={cur.pola} osoby={osobyF} gotowka={cur.gotowka}
                edycja={medit && !zablokowany} po={st === "due" || st === "done"} zawodnicy={dane.zawodnicy} hale={dane.hale} pre="m"
                onPola={(p) => zmienSzkic({ pola: { ...cur.pola, ...p } })}
                onOsoby={(ids) => zmienSzkic({
                  osoby: ids,
                  gotowka: cur.gotowka.filter((id) => ids.includes(id) || m0.osoby.some((o) => o.id === id)),
                })}
                onPlatnosc={(id) => zmienSzkic({ gotowka: cur.gotowka.includes(id) ? cur.gotowka.filter((x) => x !== id) : cur.gotowka.concat([id]) })}
              />
              {!medit && (
                <LosowanieDruzyn key={m0.id} mecz={m0} zajety={zajety}
                  onZapisz={(akcja, sklad, poZapisie) => wyslij(`/api/admin/mecze/${m0.id}/druzyny`, "POST", { akcja, sklad }, () => {
                    poZapisie()
                    pokaz("ok", akcja === "losuj" ? "Zapisano drużyny. Podział jest widoczny dla zawodników." : "Wyczyszczono drużyny i przypięcia.")
                  })}
                />
              )}
              {m0.nieobecni.length ? (
                <div className="absn">
                  <span className="lbl">Zgłoszona nieobecność · {m0.nieobecni.length}</span>
                  <ul aria-label="Zawodnicy, którzy zgłosili nieobecność">
                    {m0.nieobecni.map((o) => <li key={o.id} className="bd bd-abs">{o.nazwa}</li>)}
                  </ul>
                </div>
              ) : null}
              {medit ? (
                <div className="edft">
                  {st === "up" ? <button type="button" className="b2" onClick={() => setDlg({ k: "mcancel" })}>Odwołaj mecz</button> : null}
                  {moznaUsunac ? <button type="button" className="b2 dng" onClick={() => setDlg({ k: "mdelete" })}>Usuń mecz</button> : null}
                  <span className="sp" />
                  <button type="button" className="b2" disabled={!dirty} onClick={() => setDraft(null)}>Resetuj</button>
                  <button type="button" className="b2" onClick={wyjdzZEdycji}>Wyjdź</button>
                  <PrzyciskGlowny disabled={!dirty || !polaPoprawne(cur.pola)} onClick={() => setDlg({ k: "mreview" })}>Zapisz zmiany</PrzyciskGlowny>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>
      <OknoPotwierdzenia dane={okno()} onZamknij={() => setDlg(null)} zajety={zajety} />
    </>
  )
}

/** Usunąć można nadchodzący, odwołany albo rozegrany nierozliczony mecz bez wpłat i składek z depozytu.
 *  Zgłoszone wpłaty i głosy MVP sprawdza dopiero serwer (usunMecze) — wtedy pokaże komunikat. */
function moznaUsunacMecz(m: MeczAdmina) {
  return m.status === "up" || m.status === "cancel" || (m.status === "due" && !m.osoby.some((o) => o.zaplacone || o.zDepozytu))
}
