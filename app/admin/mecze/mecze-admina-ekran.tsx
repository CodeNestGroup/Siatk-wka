"use client"

/**
 * MeczeAdminaEkran — ekran „Mecze” w panelu admina (/admin/mecze)
 *
 * Co to jest: terminarz z podziałem na miesiące, szczegóły meczu w zakładkach,
 * edycja danych w miejscu i pięcioetapowy kreator w oknie.
 * Eksportuje: MeczeAdminaEkran. Props: `poczatkowe` (DaneMeczowAdmina z lib/admin-mecze.ts),
 * `mecz` (id do otwarcia), `edycja` (od razu w edycji), `filtr` (z adresu strony).
 * Używany przez: app/admin/mecze/page.tsx.
 * Uwagi:
 * - Zmiany w formularzu idą przez okno potwierdzenia (jak w prototypie): zapis pokazuje listę zmian
 *   i kto dostanie powiadomienie; odrzucenie niezapisanych zmian też pyta.
 * - Po zapisie API odsyła świeże dane, a router.refresh() z components/vm/siec.tsx odświeża licznik „Do rozliczenia”
 *   przy zakładce w AppShell.
 * - Szkic zachowuje odcisk z chwili otwarcia. Po konflikcie admin może sprawdzić swoje
 *   zmiany przed odrzuceniem szkicu i ponownym wczytaniem meczu.
 * - Wysyłamy tylko zmienione decyzje o gotówce, bo samo dopisanie osoby nie oznacza wpłaty.
 * - „Zapisz i rozlicz”: gdy zmieniły się tylko wpłaty, jedno okno zapisuje je razem z rozliczeniem.
 *   Okno wypisuje nazwiska bez wpłaty, bo rozliczenia nie da się cofnąć.
 * - Na telefonie szczegóły zastępują listę, a powrót odtwarza pozycję przewijania.
 * - Losowanie i przypięcia dotyczą zapisanego składu, więc są dostępne poza edycją.
 * - Odwołanie / usunięcie (prośba Mateusza, żeby było wiadomo, gdzie klikać): ikonki po najechaniu na mecz
 *   na liście, przyciski w edycji meczu i w pasku „Zaznacz kilka”.
 *   W pasku oba przyciski są zawsze — nieaktywny mówi w podpowiedzi, czemu (np. mecz już rozegrany).
 *   Dozwolone wg moznaUsunacMecz / status „up”; resztę (głosy MVP, zgłoszone wpłaty) sprawdza serwer.
 * - Pod składem: kto zgłosił nieobecność (MeczAdmina.nieobecni) — tylko do wglądu, zgłasza zawodnik.
 *   Dopisanie takiej osoby usuwa zgłoszenie — „Sprawdź zmiany” o tym uprzedza, tak jak o potwierdzonej
 *   gotówce, która blokuje usunięcie ze składu (reguły serwera w lib/admin-mecze.ts).
 */
import { useMemo, useRef, useState } from "react"
import { Ban, CalendarDays, ChevronLeft, Pencil, Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react"
import { useNiezapisane } from "@/components/vm/use-niezapisane"
import { useAkcja } from "@/components/vm/przycisk-akcji"
import { Okno as Dialog, PrzyciskGlowny, useToast } from "@/components/vm/ui"
import { WD, WDS, addDays, fmtD, krotkieMiejsce, zlote, dfull } from "@/components/vm/mecz-format"
import type { DaneMeczowAdmina, MeczAdmina, StatusMeczu } from "@/lib/admin-mecze"
import { DodawanieZawodnikow, Rozliczenie, SkladAdmina } from "./sklad-admina"
import { LosowanieDruzyn } from "./losowanie-druzyn"
import { useWstecz } from "@/components/vm/use-wstecz"
import { useSwiezeDane } from "@/components/vm/use-swieze-dane"
import { KreatorMeczu, nowyKreator, type StanKreatora } from "./kreator-meczu"
import { FormularzMeczu, OknoPotwierdzenia, zajeteDaty, mdl, norm, plural, polaPoprawne, type PolaMeczu, type Potwierdzenie } from "./formularz-meczu"

type Zakladka = "Skład i rezerwa" | "Drużyny" | "Rozliczenie"
const ZAKLADKI: Zakladka[] = ["Skład i rezerwa", "Drużyny", "Rozliczenie"]
type Filtr = "all" | "past" | StatusMeczu
const FILTRY: Filtr[] = ["up", "due", "past", "done", "cancel", "all"]
const MST: Record<Filtr, { l: string; one: string; c: string }> = {
  past: { l: "Archiwum", one: "", c: "" },
  all: { l: "Wszystkie", one: "", c: "" },
  up: { l: "Nadchodzące", one: "Nadchodzący", c: "var(--ink)" },
  due: { l: "Do rozliczenia", one: "Do rozliczenia", c: "var(--bad)" },
  done: { l: "Rozegrane", one: "Rozliczony", c: "var(--ok)" },
  cancel: { l: "Odwołane", one: "Odwołany", c: "#8F99C6" },
}
const wFiltrze = (m: MeczAdmina, f: Filtr) => f === "all" || m.status === f || (f === "past" && (m.status === "done" || m.status === "cancel"))
const filtrMeczu = (m: MeczAdmina) => wFiltrze(m, "past") ? "past" : m.status

function opisWiersza(m: MeczAdmina) {
  const sklad = m.osoby.slice(0, m.pojemnosc)
  if (m.status === "due") {
    const brak = sklad.filter((o) => !o.zaplacone).length
    return brak && m.skladka ? `Brak wpłat · ${brak}` : "Do rozliczenia"
  }
  if (m.status !== "up") return MST[m.status].one
  const rezerwa = m.osoby.length - sklad.length, wolne = m.pojemnosc - sklad.length
  if (sklad.some((o) => o.druzyna)) {
    if (sklad.some((o) => !o.druzyna)) return "Sprawdź drużyny"
    return "Drużyny gotowe" + (rezerwa ? " · R" + rezerwa : "")
  }
  if (rezerwa) return "Rezerwa · " + rezerwa
  return wolne ? wolne + " " + plural(wolne, "wolne miejsce", "wolne miejsca", "wolnych miejsc") : "Komplet"
}

type Szkic = { id: string; odciskZapisow: string; pola: PolaMeczu; osoby: string[]; gotowka: string[] }
type Okno = { k: "mconflict"; blad: string; rozliczenie: boolean } | { k: "wypisz"; id: string } | { k: "msettle" | "mcancel" | "mdelete" | "mreview" | "mdiscard" | "bcancel" | "bdelete" | "wdiscard"; ids?: string[]; next?: string | null; powrot?: boolean; kreator?: boolean; adres?: string }

const mlabel = (m: MeczAdmina) => m.tytul || WD[new Date(m.data + "T12:00:00").getDay()] + " " + fmtD(m.data)
const powodTxt = (m: MeczAdmina) => m.powod ?? ""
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
  const pokaz = useToast()
  const [dane, setDane] = useSwiezeDane(poczatkowe)
  const wskazany = poczatkowe.mecze.find((m) => m.id === mecz)
  const [mf, setMf] = useState<Filtr>(() => {
    if (FILTRY.includes(filtr as Filtr) && (!wskazany || wFiltrze(wskazany, filtr as Filtr))) return filtr as Filtr
    if (wskazany) return filtrMeczu(wskazany)
    if (poczatkowe.mecze.some((m) => m.status === "up")) return "up"
    return poczatkowe.mecze.some((m) => m.status === "due") ? "due" : poczatkowe.mecze.length ? "past" : "up"
  })
  const [mobilne, setMobilne] = useState(!!wskazany)
  const pozycja = useRef(0)
  const [zakladka, setZakladka] = useState<Zakladka | null>(null)
  const [dodawanie, setDodawanie] = useState(false)
  const [mq, setMq] = useState("")
  const [bulk, setBulk] = useState(false)
  const [chk, setChk] = useState<string[]>([])
  const [msel, setMsel] = useState<string | null>(() =>
    wskazany?.id ?? sekcje(poczatkowe.mecze.filter((m) => wFiltrze(m, mf)))[0]?.mecze[0]?.id ?? null)
  const [medit, setMedit] = useState(edycja && !!wskazany && !wFiltrze(wskazany, "past"))
  const [draft, setDraft] = useState<Szkic | null>(null)
  const [kreator, setKreatorStan] = useState<StanKreatora | null>(null)
  const setKreator = (fn: (w: StanKreatora) => StanKreatora) => setKreatorStan((w) => (w ? fn(w) : w))
  const [dlg, setDlg] = useState<Okno | null>(null)
  const akcja = useAkcja()
  const zajety = akcja.zajety
  const tloZablokowane = !!kreator || !!dlg || dodawanie || zajety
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
      rows.push({ l: nazwy.get(id) ?? "Zawodnik", b: oplacono ? "potwierdzenie wpłaty" : "cofnięcie wpłaty" })
    }
    if (potwierdzonaGotowka.length || cofnietaGotowka.length) fields.push("płatności")
    const odbiorcy = wszyscy ? ludzie : ludzie.filter((id) =>
      przed.includes(id) !== d.osoby.includes(id) ||
      (m.status === "up" && (przed.indexOf(id) < m.pojemnosc) !== (d.osoby.indexOf(id) < Number(p.pojemnosc))))
    const note = odbiorcy.length ? `Zmiana dotyczy ${odbiorcy.length} ${plural(odbiorcy.length, "osoby", "osób", "osób")}. Powiadomienie dojdzie do tych, które mają je włączone.` : "Ta zmiana nie wysyła powiadomień."
    const wypisaniZDep = m.osoby.filter((o) => o.zDepozytu && !d.osoby.includes(o.id)).length
    // Te same reguły co na serwerze (lib/admin-mecze.ts) — uprzedzamy, zanim admin zatwierdzi.
    const skladPo = d.osoby.slice(0, Number(p.pojemnosc) || 0)
    const wypadaGotowka = m.status === "due" ? gotowkaPrzed.filter((id) => przed.slice(0, m.pojemnosc).includes(id) && !skladPo.includes(id)) : []
    const wracaja = m.nieobecni.filter((o) => d.osoby.includes(o.id) && !przed.includes(o.id))
    const pobranie = skladPo.some((id) => !przed.includes(id) && !d.gotowka.includes(id))
    const uwagi = (pobranie && m.status === "due" ? " Przy dopisaniu bez potwierdzenia wpłaty aplikacja pobierze składkę z depozytu, jeśli wystarczy środków." : "")
      + (wypisaniZDep ? " Wypisanym osobom, które zapłaciły z depozytu, kwota wróci na depozyt." : "")
      + (wracaja.length ? ` Dopisanie usunie zgłoszoną nieobecność: ${wracaja.map((o) => o.nazwa).join(", ")}.` : "")
      + (wypadaGotowka.length ? ` Nie da się tego zapisać: ${wypadaGotowka.map((id) => nazwy.get(id) ?? "Zawodnik").join(", ")} ma potwierdzoną wpłatę. Najpierw cofnij wpłatę i zapisz, potem zmień skład.` : "")
    return { rows, fields, potwierdzonaGotowka, cofnietaGotowka, blokadaGotowki: wypadaGotowka.length > 0, note: note + uwagi }
  }
  const df = m0 && draft?.id === m0.id ? mDiff(m0, draft) : null
  const dirty = !!df?.rows.length
  // O przerwanie kreatora pytamy tylko wtedy, gdy jest co stracić: samo otwarcie i przejrzenie kroków nic nie zmienia.
  const wpisane = (w: StanKreatora) => JSON.stringify([w.f, w.tpl, w.mode, w.sel])
  const kreatorZmieniony = !!kreator && wpisane(kreator) !== wpisane(nowyKreator(dane))
  const przejdzDo = useNiezapisane(dirty || kreatorZmieniony, (adres) => setDlg(kreator ? { k: "wdiscard", adres } : { k: "mdiscard", adres }))
  // Rozliczyć od razu można tylko same wpłaty; skład, składkę i termin najpierw zapisuje zwykły zapis.
  const tylkoWplaty = m0?.status === "due" && df?.fields.length === 1 && df.fields[0] === "płatności"

  // ───── Akcje ─────
  async function wyslij(url: string, method: string, body: unknown, ok: (j: Record<string, unknown>) => void) {
    akcja.start()
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      const rozliczenie = url.endsWith("/rozlicz")
      if ((method === "PATCH" || rozliczenie) && r.status === 409) {
        setDlg({ k: "mconflict", blad: j.blad || "Dane meczu zmieniły się w międzyczasie.", rozliczenie })
        return
      }
      if (!r.ok) { pokaz("err", j.blad || "Nie udało się zapisać zmian."); await akcja.blad(); return }
      await akcja.potwierdz() // okno zamyka się dopiero po potwierdzeniu na przycisku
      if (!j.dane) return window.location.reload() // zapis się udał, nie udał się tylko odczyt świeżych danych
      setDane(j.dane)
      ok(j)
    } catch {
      pokaz("err", "Brak połączenia. Spróbuj ponownie.")
      await akcja.blad()
    } finally {
      akcja.koniec()
    }
  }

  function otworz(id: string) {
    if (!mobilne) pozycja.current = window.scrollY
    if (id !== msel) {
      setMsel(id); setZakladka(null); setMedit(false); setDraft(null)
    }
    setMobilne(true)
    requestAnimationFrame(() => {
      if (window.matchMedia("(max-width: 900px)").matches) window.scrollTo(0, 0)
      prawa.current?.scrollTo(0, 0)
    })
  }
  const zaznacz = (id: string, tak: boolean) => setChk((c) => (tak ? c.concat([id]) : c.filter((x) => x !== id)))

  function wybierz(id: string) {
    if (dirty && msel !== id) { setDlg({ k: "mdiscard", next: id }); return }
    otworz(id)
  }
  function powrot() {
    setMobilne(false); setMedit(false); setDraft(null)
    requestAnimationFrame(() => window.scrollTo(0, pozycja.current))
  }
  const naListe = () => { if (dlg || dodawanie || zajety) return; if (dirty) setDlg({ k: "mdiscard", powrot: true }); else powrot() }
  // Na telefonie szczegóły zajmują cały ekran: „wstecz” wraca do listy i pyta o niezapisane dane.
  useWstecz(mobilne && !kreator && !!m0, naListe, { ekran: "(max-width: 900px)" })
  function otworzKreator() {
    if (dirty) { setDlg({ k: "mdiscard", kreator: true }); return }
    setKreatorStan(nowyKreator(dane)); setMedit(false); setDraft(null)
  }
  function wyjdzZEdycji() {
    if (dirty) { setDlg({ k: "mdiscard" }); return }
    setMedit(false); setDraft(null)
  }
  const zmienSzkic = (p: Partial<Szkic>) => { if (!m0) return; setDraft((d) => ({ ...(d && d.id === m0.id ? d : szkicZ(m0)), ...p })) }

  function zmienOsoby(osoby: string[]) {
    if (!m0 || !cur) return
    const glowny = osoby.slice(0, m0.pojemnosc)
    zmienSzkic({ osoby, gotowka: cur.gotowka.filter((id) => glowny.includes(id) || m0.osoby.some((o) => o.id === id)) })
  }

  // ───── Lista ─────
  const q = norm(mq).trim()
  const trafia = (m: MeczAdmina) => !q || q.split(/\s+/).every((w) => norm([mlabel(m), fmtD(m.data), mdl(m.data), m.miejsce, m.tytul, m.powod ?? ""].join(" ")).includes(w))
  const grupy = sekcje(dane.mecze.filter((m) => wFiltrze(m, mf) && trafia(m)))
  const tytulSekcji = (k: Sekcja["k"]) => k === "due" ? "Do rozliczenia" : k === "up" ? "Nadchodzące" : mf === "done" ? "Rozegrane" : mf === "cancel" ? "Odwołane" : "Rozegrane i odwołane"
  function filtruj(f: Filtr) {
    setMf(f); setChk([])
    const pierwszy = sekcje(dane.mecze.filter((m) => wFiltrze(m, f) && trafia(m)))[0]?.mecze[0]
    if (!m0 || !wFiltrze(m0, f) || !trafia(m0)) {
      setMsel(pierwszy?.id ?? null); setZakladka(null); setMedit(false); setDraft(null)
      prawa.current?.scrollTo(0, 0)
    }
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
      const nadchodzace = ids.some((id) => dane.mecze.some((m) => m.id === id && m.status === "up" && m.osoby.length))
      return {
        kicker: jeden ? "Mecz " + fmtD(jeden.data) : "Zaznaczone mecze: " + n,
        tytul: jeden ? `${del ? "Usunąć" : "Odwołać"} mecz ${fmtD(jeden.data)}?` : del ? "Usunąć zaznaczone mecze?" : "Odwołać zaznaczone mecze?",
        linie: del
          ? ["Usunięte zostaną też zapisy i powiązane ogłoszenia."].concat(nadchodzace ? ["Zapisani na nadchodzące mecze dostaną powiadomienie, jeśli mają je włączone."] : [], rozegrane ? ["Rozegrane mecze znikną też z frekwencji i statystyk sezonu."] : [], ["Tej operacji nie można cofnąć."])
          : ["Powiadomienie z powodem dojdzie do zapisanych, którzy mają je włączone.", jeden ? "Składka za ten termin nie będzie naliczana." : "Składki za te terminy nie będą naliczane."],
        pole: del ? undefined : { l: "Powód (zobaczą go zawodnicy)", ph: "Np. przerwa świąteczna" },
        nie: "Zostaw", tak: (del ? "Usuń " : "Odwołaj ") + (jeden ? "mecz" : "mecze"), gotowe: del ? "Usunięto" : "Odwołano", usuwa: del, niebezpieczne: true,
        onTak: (powod) => wyslij("/api/admin/mecze/zbiorczo", "POST", { akcja: del ? "usun" : "odwolaj", ids, powod }, () => {
          setDlg(null); setChk((c) => c.filter((x) => !ids.includes(x)))
          if (msel && ids.includes(msel)) { setMsel(null); setMobilne(false); setMedit(false); setDraft(null) }
          pokaz("ok", del ? `Usunięto ${n} ${plural(n, "mecz", "mecze", "meczów")}.` : `Odwołano ${n} ${plural(n, "mecz", "mecze", "meczów")}. Powiadomienie dojdzie do osób, które mają je włączone.`)
        }),
      }
    }
    if (dlg.k === "wdiscard") {
      return {
        kicker: "Nowy mecz", tytul: "Przerwać dodawanie meczu?", linie: ["Wpisane dane nie zostaną zapisane."], nie: "Wróć do kreatora", tak: "Przerwij", niebezpieczne: true,
        onTak: () => { setDlg(null); setKreatorStan(null); if (dlg.adres) przejdzDo(dlg.adres) },
      }
    }
    if (!m0 || !cur) return null
    const kicker = mlabel(m0)
    const sklad = m0.osoby.slice(0, m0.pojemnosc)
    switch (dlg.k) {
      case "wypisz": {
        const rezerwa = cur.osoby.indexOf(dlg.id) >= m0.pojemnosc
        const awans = cur.osoby[m0.pojemnosc]
        const skutek = rezerwa ? "Pozostałe osoby zachowają kolejność w rezerwie."
          : awans ? `${nazwy.get(awans)} awansuje z R1 do składu głównego.` : "Zwolni się jedno miejsce w składzie."
        return {
          kicker: nazwy.get(dlg.id) ?? kicker, tytul: rezerwa ? "Wypisać z rezerwy?" : "Wypisać ze składu?",
          linie: [skutek], uwaga: !rezerwa && sklad.some((o) => o.druzyna) ? "Po zapisie sprawdź podział drużyn." : undefined,
          nie: "Anuluj", tak: "Wypisz zawodnika", niebezpieczne: true,
          onTak: () => { zmienOsoby(cur.osoby.filter((x) => x !== dlg.id)); setDlg(null) },
        }
      }
      case "mconflict":
        return {
          kicker, tytul: dlg.rozliczenie ? "Nie rozliczono meczu" : "Nie zapisano zmian", linie: [dlg.blad],
          uwaga: dirty ? "Odświeżenie zastąpi niezapisane zmiany aktualnymi danymi meczu." : undefined,
          nie: dirty ? "Wróć do szkicu" : "Zamknij", tak: "Odśwież mecz",
          onTak: () => window.location.assign(`/admin/mecze?mecz=${m0.id}${dlg.rozliczenie ? "" : "&edycja=1"}&filtr=${mf}`),
        }
      case "mreview": {
        const df = mDiff(m0, cur)
        return {
          kicker, tytul: "Sprawdź zmiany przed zapisem", diff: df.rows, uwaga: df.note, nie: "Wróć do edycji", tak: "Zapisz zmiany",
          onTak: () => wyslij(`/api/admin/mecze/${m0.id}`, "PATCH", {
            ...cur.pola, skladka: Number(cur.pola.skladka), pojemnosc: Number(cur.pola.pojemnosc),
            osoby: cur.osoby, odciskZapisow: cur.odciskZapisow,
            potwierdzonaGotowka: df.potwierdzonaGotowka, cofnietaGotowka: df.cofnietaGotowka,
          }, (j) => {
            const zapisany = (j.dane as DaneMeczowAdmina).mecze.find((m) => m.id === m0.id)
            if (zapisany && !wFiltrze(zapisany, mf)) {
              setMf(filtrMeczu(zapisany)); setChk([]); setZakladka(null)
            }
            const urlop = (j.nieobecniWSkladzie as string[] | undefined) ?? []
            zamknijEdycje(); pokaz("ok", `Zapisano zmiany w meczu ${fmtD(cur.pola.data)}.` + (urlop.length ? ` Nieobecność w tym dniu zgłosili wcześniej: ${urlop.join(", ")}.` : ""))
          }),
        }
      }
      case "mdiscard":
        return {
          kicker, tytul: "Odrzucić niezapisane zmiany?", linie: [`Zmiany w meczu ${fmtD(m0.data)} nie zostały zapisane. Jeśli przejdziesz dalej, przepadną.`],
          nie: "Wróć do edycji", tak: "Odrzuć zmiany", niebezpieczne: true,
          onTak: () => { zamknijEdycje(); if (dlg.adres) przejdzDo(dlg.adres); else if (dlg.kreator) setKreatorStan(nowyKreator(dane)); else if (dlg.next) otworz(dlg.next); else if (dlg.powrot) powrot() },
        }
      case "msettle": {
        const dep = sklad.filter((o) => o.zDepozytu).length, zGotowki = sklad.filter((o) => !o.zDepozytu && cur.gotowka.includes(o.id)).length
        const bez = m0.skladka > 0 ? sklad.filter((o) => !o.zDepozytu && !cur.gotowka.includes(o.id)) : []
        return {
          kicker, tytul: `${dirty ? "Zapisać wpłaty i rozliczyć" : "Rozliczyć"} mecz ${fmtD(m0.data)}?`,
          diff: dirty ? df?.rows : undefined,
          linie: [
            `Wpływ do kasy: ${zlote(zGotowki * m0.skladka)} (wpłaty: ${zGotowki + dep} z ${sklad.length} ${plural(sklad.length, "osoby", "osób", "osób")}${dep ? `, w tym ${dep} z depozytu` : ""}).`,
            bez.length ? `Bez wpłaty (${bez.length}): ${bez.map((o) => o.nazwa).join(", ")}. Zaległe ${zlote(bez.length * m0.skladka)} zostanie w Finansach, w sekcji Do załatwienia.`
              : m0.skladka > 0 ? "Wszyscy zapłacili." : "Mecz był bez składki.",
          ],
          uwaga: "Po rozliczeniu danych meczu nie można już zmieniać.", nie: "Zostaw", tak: dirty ? "Zapisz i rozlicz" : "Rozlicz mecz", gotowe: "Rozliczono",
          onTak: () => wyslij(`/api/admin/mecze/${m0.id}/rozlicz`, "POST", {
            odciskZapisow: cur.odciskZapisow, potwierdzonaGotowka: df?.potwierdzonaGotowka ?? [], cofnietaGotowka: df?.cofnietaGotowka ?? [],
          }, (j) => {
            zamknijEdycje(); setMf("past"); setChk([]); setZakladka("Rozliczenie"); pokaz("ok", `Mecz ${fmtD(m0.data)} został rozliczony. Do kasy wpłynęło ${zlote(Number(j.wplyw) || 0)}.`)
          }),
        }
      }
      case "mcancel": {
        const n = m0.osoby.length
        return {
          kicker, tytul: `Odwołać mecz ${fmtD(m0.data)}?`,
          linie: [`Zapisanych osób: ${n}. Powiadomienie z powodem dojdzie do tych, które mają je włączone.`, "Składka za ten termin nie będzie naliczana."],
          pole: { l: "Powód (zobaczą go zawodnicy)", ph: "Np. hala zamknięta z powodu awarii" }, nie: "Zostaw", tak: "Odwołaj mecz", gotowe: "Odwołano", niebezpieczne: true,
          onTak: (powod) => wyslij("/api/admin/mecze/zbiorczo", "POST", { akcja: "odwolaj", ids: [m0.id], powod }, () => {
            zamknijEdycje(); setMf("past"); setChk([]); setZakladka("Rozliczenie"); pokaz("ok", `Mecz ${fmtD(m0.data)} został odwołany. Powiadomienie dojdzie do osób, które mają je włączone.`)
          }),
        }
      }
      case "mdelete": {
        const n = m0.osoby.length
        return {
          kicker, tytul: `Usunąć mecz ${fmtD(m0.data)}?`, linie: [`Usunięte zostaną też zapisy (${n}) i powiązane ogłoszenia.`].concat(m0.status === "up" && n ? ["Zapisani dostaną powiadomienie, jeśli mają je włączone."] : [], m0.status === "due" ? ["Mecz już się odbył — zniknie też z frekwencji i statystyk sezonu."] : [], ["Tej operacji nie można cofnąć."]),
          nie: "Zostaw", tak: "Usuń mecz", gotowe: "Usunięto", usuwa: true, niebezpieczne: true,
          onTak: () => wyslij("/api/admin/mecze/zbiorczo", "POST", { akcja: "usun", ids: [m0.id] }, () => {
            zamknijEdycje(); setMsel(null); setMobilne(false); pokaz("ok", `Usunięto mecz ${fmtD(m0.data)}.`)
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
  const aktywna = st === "cancel" ? "Skład i rezerwa" : zakladka ?? (st === "due" ? "Rozliczenie" : "Skład i rezerwa")
  const terminZmieniony = m0 && cur && (cur.pola.data !== m0.data || cur.pola.hala !== m0.miejsce ||
    cur.pola.start !== m0.start || cur.pola.koniec !== m0.koniec)
  const zajete = m0 && cur && !zablokowany ? zajeteDaty(dane.mecze, cur.pola, m0.id) : null
  const kolizja = !!(cur && zajete?.has(cur.pola.data))
  const propozycja = kolizja && medit && cur && st === "up"
    ? Array.from({ length: 52 }, (_, i) => addDays(cur.pola.data, 7 * (i + 1))).find((data) => !zajete?.has(data))
    : undefined
  const ileDue = ile("due")
  const widok = mobilne && m0 ? "ma-szczegoly" : "ma-terminarz"
  const zamknijKreator = () => {
    if (zajety || dlg) return
    if (kreatorZmieniony) setDlg({ k: "wdiscard" })
    else setKreatorStan(null)
  }

  return (
    <>
      <div className={`ma-bar ma-top ${widok}`} inert={tloZablokowane}>
        <h1 id="mlh" className="h2">Mecze</h1>
        <PrzyciskGlowny ikona={Plus} disabled={zajety} onClick={otworzKreator}>Nowy mecz</PrzyciskGlowny>
      </div>
      <div className={`ck2 ma-grid ${widok}`} inert={tloZablokowane}>
        <section className="card lc" aria-labelledby="mlh">
          <div className="ma-filtry" role="group" aria-label="Filtr meczów">
            <button type="button" disabled={dirty} aria-pressed={mf === "up"} onClick={() => filtruj("up")}>Nadchodzące {ile("up")}</button>
            <button type="button" disabled={dirty} aria-pressed={mf === "past"} onClick={() => filtruj("past")}>Archiwum</button>
            <label title="Wszystkie filtry">
              <SlidersHorizontal className="i" aria-hidden="true" />
              <select aria-label="Wszystkie filtry meczów" value={mf} disabled={dirty} onChange={(e) => filtruj(e.target.value as Filtr)}>
                {FILTRY.map((f) => <option key={f} value={f}>{MST[f].l} ({ile(f)})</option>)}
              </select>
            </label>
          </div>
          {(ileDue > 0 || mf === "due") && <button type="button" disabled={dirty} className="ma-due" aria-pressed={mf === "due"} onClick={() => filtruj("due")}>
            Do rozliczenia · {ileDue}
          </button>}
          {["all", "done", "cancel"].includes(mf) && <span className="ma-licznik">{MST[mf].l} · {ile(mf)}</span>}
          <div className="lcf">
            <label className="sq">
              <Search className="i i18" aria-hidden="true" />
              <input type="search" value={mq} onChange={(e) => { setMq(e.target.value); setChk([]) }} placeholder="Szukaj meczu" aria-label="Szukaj meczu" autoComplete="off" />
            </label>
            <button type="button" className="lk" disabled={dirty} aria-pressed={bulk} onClick={() => { setBulk((v) => !v); setChk([]) }}>{bulk ? "Zakończ zaznaczanie" : "Zaznacz kilka"}</button>
          </div>
          <div className="mls" aria-label="Lista meczów">
            {grupy.map((g) => (
              <section key={g.k} className="mgr" aria-label={tytulSekcji(g.k)}>
                {mf === "all" && <h3 id={"mg-" + g.k} className={`mgh ${g.k === "due" ? "due" : ""}`}>{tytulSekcji(g.k)}<span className="scn">{g.mecze.length}</span></h3>}
                {g.k === "due" ? <p className="mgo">Te mecze już się odbyły. Sprawdź, kto zapłacił, i kliknij „Rozlicz mecz”.</p> : null}
                {poMiesiacach(g.mecze).map((gm) => (
                  <div className="ma-month" key={gm.mies}>
                    <h3 className="ma-miesiac"><CalendarDays className="i" aria-hidden="true" />
                      {gm.mies[0].toUpperCase() + gm.mies.slice(1)}
                      <small>{gm.mecze.length} {plural(gm.mecze.length, "mecz", "mecze", "meczów")}</small>
                    </h3>
                    <div role="list">
                      {gm.mecze.map((m) => {
                        const dt = new Date(m.data + "T12:00:00"), on = m.id === msel
                        return (
                          <div role="listitem" className="mli" key={m.id}>
                            {bulk ? <input type="checkbox" className="mcb" checked={chk.includes(m.id)} onChange={(e) => zaznacz(m.id, e.target.checked)} aria-label={`Zaznacz mecz ${fmtD(m.data)}`} /> : null}
                            <button type="button" className={`mrw ${on ? "on" : ""} ${m.status === "cancel" ? "cx" : ""}`} aria-current={on ? "true" : undefined} aria-pressed={bulk ? chk.includes(m.id) : undefined} onClick={() => (bulk ? zaznacz(m.id, !chk.includes(m.id)) : wybierz(m.id))}>
                              <span className="mdn"><span className="num">{dt.getDate()}</span><span className="mdw">{WDS[dt.getDay()]}</span></span>
                              <span className="mtt"><b>{mlabel(m)}</b><small>{m.start}–{m.koniec} · {krotkieMiejsce(m.miejsce)}</small>
                                <span className="ma-stan" data-stan={m.status}>{opisWiersza(m)}</span>
                              </span>
                              {m.status !== "cancel" && <span className="ma-licznik">{Math.min(m.pojemnosc, m.osoby.length)}/{m.pojemnosc}</span>}
                            </button>
                            {!dirty && !bulk && (m.status === "up" || moznaUsunacMecz(m)) ? (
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
          {bulk && !dirty && zaznaczone.length > 0 ? (
            <div className="blk">
              <span style={{ fontWeight: 500 }}>Zaznaczono: {zaznaczone.length}</span>
              <span className="sp" />
              <button type="button" className="b2 sm" disabled={!moznaOdwolacZazn} title={moznaOdwolacZazn ? undefined : "Odwołać można tylko nadchodzące mecze"} onClick={() => setDlg({ k: "bcancel" })}>Odwołaj</button>
              <button type="button" className="b2 sm dng" disabled={!moznaUsunacZazn} title={moznaUsunacZazn ? undefined : "Wśród zaznaczonych jest mecz rozliczony albo z wpłatami — takiego nie można usunąć"} onClick={() => setDlg({ k: "bdelete" })}>Usuń</button>
            </div>
          ) : null}
        </section>

        <div className="rc" ref={prawa}>
          {m0 && cur && st ? (
            <section className="card ed" aria-labelledby="mdh">
              <button type="button" className="lk ma-wroc" onClick={naListe}>
                <ChevronLeft className="i" aria-hidden="true" /> Terminarz
              </button>
              <header className="ma-bar ma-header">
                <div>
                  <p className="ma-data">{WD[new Date(m0.data + "T12:00:00").getDay()]}, {dfull(m0.data)}</p>
                  <h2 id="mdh" className="h2 sm">{medit ? "Edytuj mecz" : mlabel(m0)}</h2>
                  {!medit && <p className="mut">{m0.start}–{m0.koniec} · {m0.miejsce} · {zlote(m0.skladka)}/os.</p>}
                </div>
                {zablokowany
                  ? <span className="sst"><span className="ofld" style={{ background: MST[st].c }} aria-hidden="true" />{MST[st].one}</span>
                  : !medit && <button type="button" className="b2 sm" disabled={dirty} onClick={() => { setMedit(true); setDraft(null) }}>
                      <Pencil className="i" aria-hidden="true" /> Edytuj mecz
                    </button>}
              </header>
              {st === "cancel" && <div className="ma-bar">
                <p className="note">{powodTxt(m0) || "Mecz został odwołany."}</p>
                {moznaUsunac && <button type="button" className="b2 sm dng" onClick={() => setDlg({ k: "mdelete" })}>Usuń mecz</button>}
              </div>}
              {kolizja && <div role="alert" className="ma-konflikt">
                <span>W tej hali jest już inny mecz o tej godzinie.</span>
                {medit && propozycja && <button type="button" className="lk" onClick={() => zmienSzkic({ pola: { ...cur.pola, data: propozycja } })}>
                  Przenieś na {dfull(propozycja)}
                </button>}
              </div>}
              {medit ? (
                <>
                  <FormularzMeczu pola={cur.pola} hale={dane.hale} pre="m"
                    onPola={(p) => zmienSzkic({ pola: { ...cur.pola, ...p } })} />
                  {polaPoprawne(cur.pola) && <p className="mut">Skład główny · {Math.min(cur.osoby.length, Number(cur.pola.pojemnosc))}/{cur.pola.pojemnosc} · Rezerwa · {Math.max(0, cur.osoby.length - Number(cur.pola.pojemnosc))}</p>}
                  {df?.blokadaGotowki && <p className="ma-konflikt" role="alert">
                    Nowy limit przenosi do rezerwy osobę z potwierdzoną wpłatą. Najpierw cofnij i zapisz wpłatę w zakładce „Rozliczenie”.
                  </p>}
                  <div className="ma-akcje">
                    {st === "up" && <button type="button" className="lk" disabled={dirty} onClick={() => setDlg({ k: "mcancel" })}>Odwołaj mecz</button>}
                    {moznaUsunac && <button type="button" className="lk" disabled={dirty} onClick={() => setDlg({ k: "mdelete" })}>Usuń mecz</button>}
                  </div>
                </>
              ) : (
                <>
                  {st !== "cancel" && <div className="ma-tabs" role="group" aria-label="Szczegóły meczu">
                    {ZAKLADKI.map((z) => (
                      <button key={z} type="button" aria-pressed={aktywna === z} disabled={dirty && z === "Drużyny"} title={dirty && z === "Drużyny" ? "Najpierw zapisz zmiany lub je cofnij" : undefined}
                        onClick={() => setZakladka(z)}>{z}</button>
                    ))}
                  </div>}
                  {aktywna === "Skład i rezerwa" && (
                    <SkladAdmina mecz={m0} ids={cur.osoby} nazwy={nazwy} edytowalny={!zablokowany}
                      onDodaj={() => setDodawanie(true)}
                      onWypisz={(id) => {
                        if (st === "due" && m0.osoby.some((o) => o.id === id && o.zaplacone && !o.zDepozytu)) {
                          pokaz("info", "Najpierw cofnij wpłatę w zakładce Rozliczenie i zapisz zmiany.")
                          return
                        }
                        setDlg({ k: "wypisz", id })
                      }} />
                  )}
                  {aktywna === "Skład i rezerwa" && st === "due" &&
                    cur.osoby.slice(0, m0.pojemnosc).some((id) => !m0.osoby.some((o) => o.id === id)) &&
                    <p className="note">Jeśli nowa osoba już zapłaciła, zaznacz to w zakładce „Rozliczenie” przed zapisem.</p>}
                  {aktywna === "Drużyny" && (
                    st === "done" && !m0.osoby.slice(0, m0.pojemnosc).some((o) => o.druzyna)
                      ? <p className="mut">Nie opublikowano drużyn na ten mecz.</p>
                      : <LosowanieDruzyn key={m0.id + m0.odciskZapisow} mecz={m0} faza={akcja.faza}
                          onZapisz={(akcja, sklad, zolci, poZapisie) => wyslij(`/api/admin/mecze/${m0.id}/druzyny`, "POST", { akcja, sklad, zolci }, () => {
                            poZapisie()
                            pokaz("ok", akcja === "opublikuj" ? "Zawodnicy widzą już opublikowane drużyny." : "Wyczyszczono drużyny i przypięcia.")
                          })} />
                  )}
                  {aktywna === "Rozliczenie" && <Rozliczenie mecz={m0} ids={cur.osoby} nazwy={nazwy} gotowka={cur.gotowka} dirty={dirty} tylkoWplaty={tylkoWplaty}
                    onWplata={(id) => zmienSzkic({ gotowka: cur.gotowka.includes(id) ? cur.gotowka.filter((x) => x !== id) : [...cur.gotowka, id] })}
                    onRozlicz={() => setDlg({ k: "msettle" })} />}
                </>
              )}
              {(medit || dirty) && (
                <div className={"edft" + (tylkoWplaty && aktywna === "Rozliczenie" ? " ma-rozl" : "")}>
                  {dirty && df && <span className="mut3" role="status">Niezapisane zmiany · {df.fields.join(", ")}</span>}
                  <span className="sp" />
                  {dirty && <button type="button" className="b2 sm" onClick={() => setDraft(null)}>Cofnij</button>}
                  {medit && <button type="button" className="b2 sm" onClick={wyjdzZEdycji}>Anuluj</button>}
                  {tylkoWplaty && aktywna === "Rozliczenie" ? <>
                    <button type="button" className="b2 sm" onClick={() => setDlg({ k: "mreview" })}>Tylko zapisz</button>
                    <PrzyciskGlowny className="sm" onClick={() => setDlg({ k: "msettle" })}>Zapisz i rozlicz</PrzyciskGlowny>
                  </> : <PrzyciskGlowny className="sm" disabled={!dirty || df?.blokadaGotowki || !!(kolizja && terminZmieniony) || !polaPoprawne(cur.pola)} onClick={() => setDlg({ k: "mreview" })}>
                    Sprawdź zmiany
                  </PrzyciskGlowny>}
                </div>
              )}
            </section>
          ) : <p className="card ed mut">Wybierz mecz z terminarza lub dodaj nowe spotkanie.</p>}
        </div>
      </div>
      {dodawanie && m0 && cur && <DodawanieZawodnikow mecz={m0} ids={cur.osoby} nazwy={nazwy}
        zawodnicy={dane.zawodnicy} onZamknij={() => setDodawanie(false)}
        onDodaj={(osoby) => { zmienOsoby(osoby); setDodawanie(false) }} />}
      <Dialog otwarte={!!kreator} tytul="Nowy mecz" szerokosc={900} onZamknij={zamknijKreator}>
        {kreator && (
          <KreatorMeczu
            w={kreator} setW={setKreator} dane={dane} faza={akcja.faza}
            onAnuluj={zamknijKreator}
            onZmienHale={(stara, nowa, gotowe) => wyslij("/api/admin/mecze/hala", "POST", { stara, nowa }, (j) => {
              const n = Number(j.zmienione) || 0
              gotowe()
              pokaz("ok", `Poprawiono nazwę hali w ${n} ${plural(n, "meczu", "meczach", "meczach")}.`)
            })}
            onDodaj={(body) => wyslij("/api/admin/mecze", "POST", body, (j) => {
              const ids = (j.ids as string[]) ?? [], n = ids.length, pom = Number(j.pominieci) || 0, d0 = String(body.daty && (body.daty as string[])[0])
              setKreatorStan(null); setMq(""); setBulk(false); setChk([])
              const pierwszy = (j.dane as DaneMeczowAdmina).mecze.find((m) => m.id === ids[0])
              if (pierwszy) { setMf(filtrMeczu(pierwszy)); otworz(pierwszy.id) }
              pokaz("ok", (n === 1 ? `Dodano spotkanie ${fmtD(d0)}` : `Dodano ${n} ${plural(n, "spotkanie", "spotkania", "spotkań")} od ${fmtD(d0)}`) + ". Powiadomienie dojdzie do osób, które mają je włączone." + (pom ? ` Pominięto nieobecnych: ${pom}.` : ""))
            })}
          />
        )}
      </Dialog>
      <OknoPotwierdzenia dane={okno()} onZamknij={() => setDlg(null)} faza={akcja.faza} />
    </>
  )
}

/** Usunąć można nadchodzący, odwołany albo rozegrany nierozliczony mecz bez wpłat i składek z depozytu.
 *  Zgłoszone wpłaty i głosy MVP sprawdza dopiero serwer (usunMecze) — wtedy pokaże komunikat. */
function moznaUsunacMecz(m: MeczAdmina) {
  return m.status === "up" || m.status === "cancel" || (m.status === "due" && !m.osoby.some((o) => o.zaplacone || o.zDepozytu))
}
