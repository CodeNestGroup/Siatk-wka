"use client"

/**
 * ZawodnicyAdminaEkran — ekran „Zawodnicy” w panelu admina (/admin/zawodnicy)
 *
 * Co to jest: lista kont w trzech widokach — Aktywni (Stały skład #1–12, Rezerwa R1…, Pozostali
 * aktywni), Nieaktywni (z „Przywróć”) i Do akceptacji (Zatwierdź / Odrzuć) — z szukaniem,
 * eksportem CSV, formularzem „Dodaj zawodnika” i kartą zawodnika (karta-zawodnika.tsx);
 * 1:1 z prototypu Claude Design (Admin, zakładka „Zawodnicy”).
 * Eksportuje: ZawodnicyAdminaEkran. Props: `poczatkowe` (DaneZawodnikowAdmina z
 * lib/admin-zawodnicy.ts), `widok` (on/off/pend z adresu strony). ?zawodnik=<id> w adresie otwiera kartę (linki z Finansów i Sezonu, wyszukiwarka).
 * Używany przez: app/admin/zawodnicy/page.tsx.
 * Uwagi:
 * - Stały skład, rezerwa i pozostali: wiersze przeciąga się między sekcjami (use-przeciaganie.ts), są też przyciski
 *   plus i krzyżyk oraz strzałki na uchwycie. Zapis od razu, bez okna: to tylko szablon nowych meczów i łatwo go cofnąć.
 *   Stały skład to zawsze pierwsze 12 miejsc kolejki, więc wstawienie kogoś wyżej spycha dwunastego do rezerwy.
 * - Każda inna zmiana idzie przez okno potwierdzenia (OknoPotwierdzenia z ekranu Mecze), hasło
 *   startowe pokazuje się raz w osobnym oknie (OknoHasla).
 * - Bez „Zaznacz kilka” z prototypu. Kolejkę można też zmienić w edycji karty (Konto → Kolejka powołań). Usuwanie (anonimizacja) jest w karcie zawodnika.
 * - Stan wysyłania trafia też do karty, żeby zamknięcie potwierdzenia nie odblokowało doładowania.
 * - Po zapisie API odsyła świeże dane, a router.refresh() z components/vm/siec.tsx odświeża licznik przy zakładce.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { useSearchParams } from "next/navigation"
import { Check, Download, GripVertical, Plus, Search, X } from "lucide-react"
import { PrzyciskOdRazu, useAkcja } from "@/components/vm/przycisk-akcji"
import { Awatar, PrzyciskGlowny, tabWOknie, useBlokadaPrzewijania, useToast } from "@/components/vm/ui"
import { fmtD, dfull } from "@/components/vm/mecz-format"
import { useSwiezeDane } from "@/components/vm/use-swieze-dane"
import type { DaneZawodnikowAdmina, ZawodnikAdmina } from "@/lib/admin-zawodnicy"
import { useWstecz } from "@/components/vm/use-wstecz"
import { OknoPotwierdzenia, norm, plural, type Potwierdzenie } from "../mecze/formularz-meczu"
import { KartaZawodnika } from "./karta-zawodnika"
import { usePrzeciaganie, type Cel } from "./use-przeciaganie"

type Widok = "on" | "off" | "pend" | "add"
export type Wyslij = (url: string, body: Record<string, unknown>, ok: (j: Record<string, unknown>) => void, method?: string) => Promise<void>

const STALY = 12
const pasuje = (z: ZawodnikAdmina, q: string) => !q || norm(z.nazwa + " " + z.email).includes(q)
const meczeTxt = (n: number) => n + " " + plural(n, "mecz", "mecze", "meczów")

export function OknoHasla({ dane, onZamknij }: { dane: { kto: string; haslo: string } | null; onZamknij: () => void }) {
  const pokaz = useToast()
  useBlokadaPrzewijania(!!dane)
  useWstecz(!!dane, () => {}) // hasło widać tylko raz, więc „wstecz” go nie zamyka
  if (!dane) return null
  const kopiuj = async () => {
    try { await navigator.clipboard.writeText(dane.haslo); pokaz("ok", "Skopiowano hasło."); return true }
    catch { pokaz("err", "Nie udało się skopiować."); return false }
  }
  return (
    <div className="ov" role="alertdialog" aria-modal="true" aria-labelledby="hsh" onKeyDown={tabWOknie}>
      <span className="ovb" aria-hidden="true" />
      <section className="card dlg dgd">
        <p className="tkl">Hasło startowe</p>
        <h2 id="hsh" className="dgt">Hasło dla: {dane.kto}</h2>
        <p className="dgl">Przekaż je zawodnikowi, na przykład osobiście albo SMS-em. Po zamknięciu tego okna nie będzie już widoczne.</p>
        <p className="dgl">Zawodnik może je potem zmienić w Ustawieniach.</p>
        <div className="sec2"><span className="tn">{dane.haslo}</span><span className="sp" /><PrzyciskOdRazu wariant="b2" className="sm" gotowe="Skopiowano" onWykonaj={kopiuj}>Kopiuj</PrzyciskOdRazu></div>
        <div className="dft"><span className="sp" /><PrzyciskGlowny autoFocus ikona={Check} onClick={onZamknij}>Gotowe</PrzyciskGlowny></div>
      </section>
    </div>
  )
}

export function ZawodnicyAdminaEkran({ poczatkowe, widok: widokStart }: { poczatkowe: DaneZawodnikowAdmina; widok: string }) {
  const pokaz = useToast()
  const [dane, setDane] = useSwiezeDane(poczatkowe)
  const [widok, setWidok] = useState<Widok>(widokStart === "off" || widokStart === "pend" ? widokStart : "on")
  const [q, setQ] = useState("")
  // Wynik wyszukiwarki na tym samym ekranie zmienia tylko adres. Zamknięcie karty usuwa z niego ?zawodnik= (useWstecz
  // w karcie), więc ta sama osoba wyszukana drugi raz też się otwiera.
  const zAdresu = useSearchParams().get("zawodnik")
  const [karta, setKarta] = useState(zAdresu)
  useEffect(() => { if (zAdresu) setKarta(zAdresu) }, [zAdresu])
  const [okno, setOkno] = useState<Potwierdzenie | null>(null)
  const [haslo, setHaslo] = useState<{ kto: string; haslo: string } | null>(null)
  const [np, setNp] = useState({ n: "", mail: "", tel: "" })
  const zapis = useAkcja()
  const zajety = zapis.zajety

  const wyslij: Wyslij = async (url, body, ok, method = "POST") => {
    zapis.start()
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { pokaz("err", j.blad || "Nie udało się zapisać zmian."); await zapis.blad(); setOkno(null); return }
      await zapis.potwierdz() // okno zamyka się dopiero po potwierdzeniu na przycisku
      // Zapis się udał, nie udał się tylko odczyt świeżych danych. Hasła tymczasowego nie da się pokazać drugi raz, więc wtedy bez przeładowania.
      if (!j.dane && !j.haslo) return window.location.reload()
      if (j.dane) setDane(j.dane)
      setOkno(null)
      ok(j)
    } catch {
      pokaz("err", "Brak połączenia. Spróbuj ponownie.")
      await zapis.blad()
    } finally {
      zapis.koniec()
    }
  }

  // ───── Kolejka powołań: przestawianie, dodawanie i zdejmowanie ─────
  const [zapisKolejki, setZapisKolejki] = useState(false)
  const [przesuniety, setPrzesuniety] = useState<string | null>(null) // krótkie podświetlenie wiersza
  const doFokusu = useRef<string | null>(null)
  const kolejka = dane.zawodnicy.filter((z) => z.miejsce !== null).sort((a, b) => a.miejsce! - b.miejsce!).map((z) => z.id)

  async function ulozKolejke(ids: string[], id: string) {
    if (zapisKolejki || ids.join() === kolejka.join()) return
    const przedtem = dane
    const k = ids.indexOf(id)
    const gdzie = k < 0 ? "poza składem" : k < STALY ? `stały skład, miejsce ${k + 1}` : `rezerwa, miejsce ${k - STALY + 1}`
    // Wiersz ma zostać tam, gdzie go upuszczono, a nie wracać na czas zapisu.
    setDane((d) => ({ ...d, zawodnicy: d.zawodnicy.map((z) => ({ ...z, miejsce: ids.includes(z.id) ? ids.indexOf(z.id) + 1 : null })) }))
    setPrzesuniety(id)
    setZapisKolejki(true)
    try {
      const r = await fetch("/api/admin/zawodnicy/kolejka", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, przed: kolejka }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.blad || "Nie udało się zapisać kolejności.")
      if (!j.dane) return window.location.reload() // zapis się udał, nie udał się tylko odczyt świeżych danych
      setDane(j.dane)
      pokaz("ok", `${dane.zawodnicy.find((z) => z.id === id)?.nazwa}: ${gdzie}`)
    } catch (e) {
      setDane(przedtem)
      pokaz("err", e instanceof TypeError ? "Brak połączenia. Spróbuj ponownie." : (e as Error).message)
    } finally {
      setZapisKolejki(false)
    }
  }
  function upusc(id: string, cel: Cel) {
    const bez = kolejka.filter((x) => x !== id)
    if (cel.sekcja === "oth") { void ulozKolejke(bez, id); return }
    let k = cel.id ? bez.indexOf(cel.id) + (cel.za ? 1 : 0) : cel.sekcja === "core" ? Math.min(STALY - 1, bez.length) : bez.length
    // Dolna krawędź ostatniego wiersza stałego składu to dalej stały skład, a nie początek rezerwy.
    if (cel.sekcja === "core") k = Math.min(k, STALY - 1)
    void ulozKolejke([...bez.slice(0, k), id, ...bez.slice(k)], id)
  }
  function strzalka(e: KeyboardEvent, id: string) {
    const krok = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0
    if (!krok) return
    e.preventDefault()
    const k = kolejka.indexOf(id), cel = k + krok
    if (zapisKolejki || cel < 0 || cel >= kolejka.length) return
    const ids = kolejka.slice()
    ids[k] = ids[cel]
    ids[cel] = id
    doFokusu.current = id // przejście między sekcjami montuje wiersz od nowa i gubi fokus
    void ulozKolejke(ids, id)
  }
  useEffect(() => {
    if (!doFokusu.current) return
    document.querySelector<HTMLElement>(`[data-zid="${doFokusu.current}"] [data-uchwyt]`)?.focus()
    doFokusu.current = null
  }, [dane])
  useEffect(() => {
    if (!przesuniety) return
    const t = setTimeout(() => setPrzesuniety(null), 1200)
    return () => clearTimeout(t)
  }, [przesuniety, dane])
  const ciag = usePrzeciaganie(upusc, zapisKolejki || zajety)

  const zq = norm(q).trim()
  const wszyscy = dane.zawodnicy
  const aktywni = wszyscy.filter((z) => z.status === "on")
  const nieaktywni = wszyscy.filter((z) => z.status === "off")
  const oczekujacy = wszyscy.filter((z) => z.status === "pend").sort((a, b) => (a.od < b.od ? 1 : -1))
  const wKolejce = aktywni.filter((z) => z.miejsce !== null).sort((a, b) => a.miejsce! - b.miejsce!)
  const sekcje = [
    { l: "Stały skład", cls: "core", lcls: "", rows: wKolejce.filter((z) => z.miejsce! <= STALY), nr: (z: ZawodnikAdmina) => String(z.miejsce), jc: "" },
    { l: "Rezerwa", cls: "res", lcls: "res", rows: wKolejce.filter((z) => z.miejsce! > STALY), nr: (z: ZawodnikAdmina) => "R" + (z.miejsce! - STALY), jc: "res" },
    { l: "Pozostali aktywni", cls: "oth", lcls: "", rows: aktywni.filter((z) => z.miejsce === null).sort((a, b) => a.nazwa.localeCompare(b.nazwa, "pl")), nr: () => "", jc: "free" },
  ].map((g) => ({ ...g, rows: g.rows.filter((z) => pasuje(z, zq)) }))
  const offF = nieaktywni.filter((z) => pasuje(z, zq))
  const pendF = oczekujacy.filter((z) => pasuje(z, zq))
  const widoki = [
    { id: "on" as const, l: "Aktywni", n: aktywni.length, alert: false },
    { id: "off" as const, l: "Nieaktywni", n: nieaktywni.length, alert: false },
    { id: "pend" as const, l: "Do akceptacji", n: oczekujacy.length, alert: true },
  ]
  const npOk = np.n.trim().split(/\s+/).length >= 2 && /.+@.+\..+/.test(np.mail.trim())
  const akcja = (z: ZawodnikAdmina, body: Record<string, unknown>, ok: (j: Record<string, unknown>) => void) => wyslij(`/api/admin/zawodnicy/${z.id}`, body, ok)

  function zatwierdz(z: ZawodnikAdmina) {
    setOkno({
      kicker: "Konto do akceptacji", tytul: `Zatwierdzić konto: ${z.nazwa}?`,
      linie: ["Ta osoba dostanie dostęp do aplikacji i trafi do pozostałych aktywnych."], nie: "Zostaw", tak: "Zatwierdź konto", gotowe: "Zatwierdzono",
      onTak: () => akcja(z, { akcja: "zatwierdz" }, () => pokaz("ok", `Konto ${z.nazwa} zostało zatwierdzone.`)),
    })
  }
  function odrzuc(z: ZawodnikAdmina) {
    setOkno({
      kicker: "Konto do akceptacji", tytul: `Odrzucić prośbę: ${z.nazwa}?`, niebezpieczne: true,
      linie: ["Prośba zostanie usunięta. Ta osoba może później założyć konto ponownie."], nie: "Zostaw", tak: "Odrzuć prośbę", gotowe: "Odrzucono", usuwa: true,
      onTak: () => akcja(z, { akcja: "odrzuc" }, () => pokaz("ok", `Prośba ${z.nazwa} została odrzucona.`)),
    })
  }
  function przywroc(z: ZawodnikAdmina) {
    setOkno({
      kicker: "Nieaktywni", tytul: `Przywrócić konto: ${z.nazwa}?`, linie: ["Zawodnik wróci do pozostałych aktywnych."], nie: "Wróć", tak: "Przywróć konto", gotowe: "Przywrócono",
      onTak: () => akcja(z, { akcja: "aktywuj" }, () => pokaz("ok", `Konto ${z.nazwa} jest znowu aktywne.`)),
    })
  }
  function dodaj() {
    if (!npOk) return
    const n = { nazwa: np.n.trim(), email: np.mail.trim(), telefon: np.tel.trim() }
    setOkno({
      kicker: "Nowy zawodnik", tytul: `Dodać zawodnika: ${n.nazwa}?`,
      diff: [{ l: "E-mail", b: n.email }, { l: "Telefon", b: n.telefon || "nie podano" }, { l: "Miejsce", b: "pozostali aktywni" }],
      uwaga: "Po dodaniu pokażę hasło startowe. Przekaż je zawodnikowi.", nie: "Wróć", tak: "Dodaj zawodnika", gotowe: "Dodano",
      onTak: () => wyslij("/api/admin/zawodnicy", n, (j) => {
        setNp({ n: "", mail: "", tel: "" })
        setWidok("on")
        setHaslo({ kto: n.nazwa, haslo: String(j.haslo) })
      }),
    })
  }
  function csv() {
    // Imię i telefon wpisuje sam zawodnik: „=…” w arkuszu admina uruchomiłoby formułę.
    const pole = (v: string | number) => `"${String(v).replace(/^(?:[=\-@\t\r]|\+(?![\d\s]+$))/, (z) => (typeof v === "string" ? "'" + z : z)).replace(/"/g, '""')}"`
    const status = { on: "aktywny", off: "nieaktywny", pend: "do akceptacji" }
    const linie = [["Imię i nazwisko", "E-mail", "Telefon", "Status", "Rola", "Kolejka", "Mecze w sezonie", "Depozyt (zł)"].map(pole).join(";")]
    for (const z of wszyscy) {
      const kol = z.miejsce === null ? "" : z.miejsce <= STALY ? "#" + z.miejsce : "R" + (z.miejsce - STALY)
      linie.push([z.nazwa, z.email, z.telefon, status[z.status], z.admin ? "administrator" : "zawodnik", kol, z.mecze, String(z.depozyt).replace(".", ",")].map(pole).join(";"))
    }
    const url = URL.createObjectURL(new Blob(["﻿" + linie.join("\r\n")], { type: "text/csv;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = "zawodnicy.csv"
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    pokaz("ok", `Plik zawodnicy.csv (${aktywni.length} aktywnych, ${nieaktywni.length} nieaktywnych) został pobrany.`)
  }

  const pelny = wKolejce.length >= STALY
  const wiersz = (z: ZawodnikAdmina, nr: string, jc: string) => {
    const wKol = z.miejsce !== null
    const cel = ciag.id && ciag.id !== z.id && ciag.cel?.id === z.id && ciag.cel.sekcja !== "oth" ? (ciag.cel.za ? "za" : "przed") : undefined
    return (
      <div role="listitem" className={`zr zr-c${ciag.id === z.id ? " zr-ciag" : ""}${przesuniety === z.id ? " zr-ok" : ""}`} key={z.id} data-zid={z.id} data-cel={cel} onPointerDown={(e) => ciag.chwyc(e, z.id)}>
        {wKol
          ? <button type="button" className="grip" data-uchwyt aria-label={`Przestaw: ${z.nazwa}, miejsce ${nr}. Strzałki w górę i w dół`} title="Przeciągnij" onKeyDown={(e) => strzalka(e, z.id)}><GripVertical className="i" aria-hidden="true" /></button>
          : <span className="grip" data-uchwyt title="Przeciągnij" aria-hidden="true"><GripVertical className="i" /></span>}
        {wKol ? <span className={`tno ${jc}`}>{nr}</span> : null}
        <button type="button" className="zrb" onClick={() => setKarta(z.id)}>
          <Awatar nazwa={z.nazwa} rozmiar="sm" />
          <span className="trn"><b>{z.nazwa}</b><small>{(z.admin ? "Administrator, " : "") + meczeTxt(z.mecze) + " w sezonie"}</small></span>
        </button>
        {wKol
          ? <button type="button" className="zr-x" data-bez-ciagniecia disabled={zapisKolejki} aria-label={`Zdejmij ze składu: ${z.nazwa}`} title="Zdejmij ze składu" onClick={() => void ulozKolejke(kolejka.filter((x) => x !== z.id), z.id)}><X className="i i18" aria-hidden="true" /></button>
          : <button type="button" className="zr-x zr-plus" data-bez-ciagniecia disabled={zapisKolejki} aria-label={`${pelny ? "Dodaj do rezerwy" : "Dodaj do stałego składu"}: ${z.nazwa}`} title={pelny ? "Dodaj do rezerwy" : "Dodaj do stałego składu"} onClick={() => void ulozKolejke([...kolejka, z.id], z.id)}><Plus className="i i18" aria-hidden="true" /></button>}
      </div>
    )
  }
  const pusto = (t: string) => <p className="mut3 emp">{t}</p>
  const zKarty = karta ? wszyscy.find((z) => z.id === karta) ?? null : null

  return (
    <>
      <h1 className="sr">Panel admina: Zawodnicy</h1>
      <section className="card lc azc" aria-labelledby="zh">
        <div className="lch">
          <h2 id="zh" className="h2">Zawodnicy</h2>
          <span className="sp" />
          <PrzyciskOdRazu wariant="b2" className="sm" ikona={Download} gotowe="Pobrano" onWykonaj={csv}>Eksport CSV</PrzyciskOdRazu>
          <button type="button" className={`b2 ${widok === "add" ? "on" : ""}`} aria-pressed={widok === "add"} onClick={() => setWidok("add")}><Plus className="i i18" aria-hidden="true" />Dodaj zawodnika</button>
        </div>
        <div className="lcf">
          <div className="seg" role="tablist" aria-label="Widok listy zawodników">
            {widoki.map((v) => (
              <button key={v.id} type="button" role="tab" className={`sg ${widok === v.id ? "on" : ""}`} aria-selected={widok === v.id} onClick={() => setWidok(v.id)}>
                {v.l}{v.alert && v.n > 0 ? <span className="cnt">{v.n}</span> : <span className="mut3 tn">{v.n}</span>}
              </button>
            ))}
          </div>
          {widok !== "add" ? (
            <label className="sq">
              <Search className="i i18" aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj po imieniu, nazwisku albo e-mailu" aria-label="Szukaj po imieniu, nazwisku albo e-mailu" autoComplete="off" />
            </label>
          ) : null}
        </div>

        {widok === "on" ? (
          <div className="azg">
            {sekcje.map((g) => (
              <div className={`zsec ${g.cls}`} key={g.cls} data-zsek={g.cls} data-nad={ciag.id && ciag.cel?.sekcja === g.cls ? "" : undefined}>
                <div className="zsh"><span className={`lbl ${g.lcls}`}>{g.l}</span><span className="mut3 tn">{g.rows.length}</span></div>
                <div role="list" aria-label={g.l}>
                  {g.rows.map((z) => wiersz(z, g.nr(z), g.jc))}
                  {!g.rows.length ? <div role="listitem" className="zr emp">{zq ? "Nikt nie pasuje do wpisanego tekstu" : g.cls === "core" ? "Przeciągnij tu zawodnika albo użyj plusa" : g.cls === "res" && !pelny ? `Rezerwa zacznie się od ${STALY + 1}. osoby` : "Nikogo w tej sekcji"}</div> : null}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {widok === "off" ? (
          <>
            <div role="list" aria-label="Nieaktywni" className="zl">
              {offF.map((z) => (
                <div role="listitem" className="zr" key={z.id}>
                  <button type="button" className="zrb" onClick={() => setKarta(z.id)}>
                    <Awatar nazwa={z.nazwa} rozmiar="sm" />
                    <span className="trn"><b>{z.nazwa}</b><small>Ostatni mecz: {z.ostatni ? dfull(z.ostatni) : "brak w sezonie"}</small></span>
                  </button>
                  <button type="button" className="b2 sm" onClick={() => przywroc(z)}>Przywróć</button>
                </div>
              ))}
            </div>
            {!offF.length ? pusto(zq ? "Nikt nie pasuje do wpisanego tekstu." : "Nie ma nieaktywnych kont.") : null}
          </>
        ) : null}

        {widok === "pend" ? (
          <>
            <div role="list" aria-label="Konta do akceptacji" className="zl">
              {pendF.map((z) => (
                <div role="listitem" className="zr pr" key={z.id}>
                  <span className="zrb"><Awatar nazwa={z.nazwa} rozmiar="sm" /><span className="trn"><b>{z.nazwa}</b><small>{z.email}</small></span></span>
                  <span className="mut3 prw">Prośba z {fmtD(z.od.slice(0, 10))}</span>
                  <span className="prb">
                    <button type="button" className="b2 sm" onClick={() => odrzuc(z)}>Odrzuć</button>
                    <PrzyciskGlowny className="sm bez" ikona={Check} onClick={() => zatwierdz(z)}>Zatwierdź</PrzyciskGlowny>
                  </span>
                </div>
              ))}
            </div>
            {!pendF.length ? pusto(oczekujacy.length ? "Nikt nie pasuje do wpisanego tekstu." : "Nikt nie czeka na akceptację.") : null}
          </>
        ) : null}

        {widok === "add" ? (
          <div className="zadd">
            <h3 className="h3">Nowy zawodnik</h3>
            <div className="edf f3">
              <label className="fl">Imię i nazwisko<input className="in" value={np.n} onChange={(e) => setNp({ ...np, n: e.target.value })} placeholder="Np. Jan Kowalczyk" autoComplete="off" /></label>
              <label className="fl">E-mail<input className="in" type="email" value={np.mail} onChange={(e) => setNp({ ...np, mail: e.target.value })} placeholder="jan.kowalczyk@example.com" autoComplete="off" /></label>
              <label className="fl">Telefon (opcjonalnie)<input className="in" type="tel" value={np.tel} onChange={(e) => setNp({ ...np, tel: e.target.value })} placeholder="600 000 000" autoComplete="off" /></label>
            </div>
            <div className="edft">
              <button type="button" className="b2" onClick={() => { setWidok("on"); setNp({ n: "", mail: "", tel: "" }) }}>Anuluj</button>
              <span className="sp" />
              <PrzyciskGlowny ikona={Plus} disabled={!npOk} onClick={dodaj}>Dodaj zawodnika</PrzyciskGlowny>
            </div>
          </div>
        ) : null}
      </section>

      {ciag.id ? <div className="zr-dymek" ref={ciag.dymek} aria-hidden="true">{wszyscy.find((z) => z.id === ciag.id)?.nazwa}</div> : null}
      {zKarty ? (
        <KartaZawodnika
          key={zKarty.id} z={zKarty} rozegrane={dane.rozegrane} zMvp={dane.mvpWlaczone} ja={dane.ja} zajety={zajety} ukryta={!!okno || !!haslo}
          onZamknij={() => setKarta(null)} potwierdz={setOkno} wyslij={wyslij} pokazHaslo={setHaslo}
        />
      ) : null}
      <OknoPotwierdzenia dane={okno} onZamknij={() => setOkno(null)} faza={zapis.faza} />
      <OknoHasla dane={haslo} onZamknij={() => setHaslo(null)} />
    </>
  )
}
