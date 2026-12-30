"use client"

/**
 * Ekran Ogłoszenia w panelu admina — nowa wersja appki
 *
 * Co to jest: widok 1:1 z prototypu Claude Design (Admin.dc.html, zakładka „Ogłoszenia”): po lewej
 * lista z filtrem kategorii i szukaniem, po prawej szczegóły ogłoszenia (podgląd albo edycja: tytuł,
 * kategoria, powiązany mecz, treść, przypięcie, push) z komentarzami.
 * Eksportuje: OgloszeniaAdminaEkran({ poczatkowe, og }).
 * Używany przez: app/admin/ogloszenia/page.tsx.
 * Uwagi:
 * - Publikacja i zapis zmian idą przez okno potwierdzenia z listą zmian (OknoPotwierdzenia z ekranu
 *   Mecze); przejście do innego ogłoszenia albo zakładki z niezapisanymi zmianami pyta o ich odrzucenie.
 * - Do 900 px widać albo listę, albo ogłoszenie (`szczegoly`); „Lista ogłoszeń” wraca w to samo miejsce listy.
 * - Przełącznik push domyślnie włączony dla nowego ogłoszenia, przy edycji wyłączony (decyzja Mateusza).
 * - Przypięte może być jedno ogłoszenie — okno potwierdzenia mówi, które zostanie odpięte.
 * - Po zapisie API odsyła świeże dane; router.refresh() z components/vm/siec.tsx odświeża liczniki w AppShell.
 * - Admin usuwa komentarz zawodnika (np. obraźliwy) ikoną kosza przy komentarzu — przez to samo API co
 *   w widoku zawodnika (DELETE /api/ogloszenia/[id]/komentarze/[kid]), które rolę admina bierze z sesji.
 */
import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight, Pencil, Pin, Plus, Search, Trash2 } from "lucide-react"
import { useAkcja } from "@/components/vm/przycisk-akcji"
import { PrzyciskGlowny, useToast } from "@/components/vm/ui"
import { MON, WDS, fmtD, krotkieMiejsce } from "@/components/vm/mecz-format"
import type { DaneOgloszenAdmina, MeczDoOgloszenia, OgloszenieAdmina } from "@/lib/admin-ogloszenia"
import type { KodKategorii } from "@/lib/ogloszenia"
import { OknoPotwierdzenia, Wybierak, mdl, norm, plural, type Potwierdzenie } from "../mecze/formularz-meczu"
import { useNiezapisane } from "@/components/vm/use-niezapisane"
import { useWstecz } from "@/components/vm/use-wstecz"
import { inicjaly } from "@/components/vm/use-sesja"
import { TekstZLinkami } from "@/components/vm/tekst-z-linkami"
import { useSwiezeDane } from "@/components/vm/use-swieze-dane"

type Filtr = "all" | KodKategorii
const CATL: Record<KodKategorii, string> = { imp: "Ważne", cancel: "Odwołanie", inv: "Zaproszenie", gen: "Ogólne" }
const CATP: { id: Filtr; l: string }[] = [{ id: "all", l: "Wszystkie" }, { id: "imp", l: "Ważne" }, { id: "cancel", l: "Odwołania" }, { id: "inv", l: "Zaproszenia" }, { id: "gen", l: "Ogólne" }]
const CATC: Record<KodKategorii, string> = { imp: "#EF4444", gen: "var(--ink)", cancel: "#8F99C6", inv: "#F59E0B" }
const KOLEJNOSC: KodKategorii[] = ["imp", "cancel", "inv", "gen"]

type Szkic = { t: string; kat: number | null; body: string; mecz: string; pin: boolean; push: boolean }
type Okno = { k: "pub" } | { k: "del" } | { k: "cdel"; id: string } | { k: "discard"; dalej: string; doListy: boolean; adres?: string }
const POLA: [keyof Szkic, string][] = [["t", "tytuł"], ["kat", "kategoria"], ["body", "treść"], ["mecz", "mecz"], ["pin", "przypięcie"]]

// Zawsze czas polski: serwer Vercela działa w UTC, więc ekran wczytywał się z godziną cofniętą o 1–2 h i po chwili
// przeskakiwał, a przy wpisach z okolic północy pokazywał też zły dzień.
const CZAS = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw", dateStyle: "short", timeStyle: "short" })
const lokalnie = (iso: string) => {
  const [data, godz] = CZAS.format(new Date(iso)).split(" ")
  return { d: new Date(data + "T12:00:00"), data, godz }
}
const kiedy = (iso: string) => { const l = lokalnie(iso); return fmtD(l.data) + ", " + l.godz }

export function OgloszeniaAdminaEkran({ poczatkowe, og }: { poczatkowe: DaneOgloszenAdmina; og: string }) {
  const router = useRouter()
  const pokaz = useToast()
  const [dane, setDane] = useSwiezeDane(poczatkowe)
  const [kat, setKat] = useState<Filtr>("all")
  const [afo, setAfo] = useState(false)
  const [q, setQ] = useState("")
  const [sel, setSel] = useState<string>(() => (poczatkowe.ogloszenia.some((a) => a.id === og) ? og : poczatkowe.ogloszenia[0]?.id ?? "new"))
  const [szczegoly, setSzczegoly] = useState(sel !== "new" && sel === og)
  const [edit, setEdit] = useState(false)
  const [draft, setDraft] = useState<Szkic | null>(null)
  const [dlg, setDlg] = useState<Okno | null>(null)
  const akcja = useAkcja()
  const prawa = useRef<HTMLDivElement>(null)
  const nowe = useRef<HTMLButtonElement>(null)
  const powrot = useRef<{ y: number; przycisk: HTMLButtonElement } | null>(null)

  const katGen = dane.kategorie.find((k) => k.kod === "gen")?.id ?? dane.kategorie[0]?.id ?? null
  const kodKat = (id: number | null) => dane.kategorie.find((k) => k.id === id)?.kod ?? "gen"
  const pusty = (): Szkic => ({ t: "", kat: katGen, body: "", mecz: "", pin: false, push: true })
  const szkicZ = (a: OgloszenieAdmina): Szkic => ({ t: a.tytul, kat: a.idKategorii, body: a.tresc, mecz: a.idMeczu ?? "", pin: a.przypiete, push: false })

  const aS = dane.ogloszenia.find((a) => a.id === sel) ?? null
  const baza = aS ? szkicZ(aS) : pusty()
  const aC = draft ?? baza
  const aEditing = edit || !aS
  const zmienione = draft && aEditing ? POLA.filter(([k]) => (k === "t" || k === "body" ? String(draft[k]).trim() !== String(baza[k]).trim() : draft[k] !== baza[k])) : []
  const dirty = zmienione.length > 0
  const przejdzDo = useNiezapisane(dirty, (adres) => setDlg({ k: "discard", dalej: sel, doListy: false, adres }))
  const ustaw = (p: Partial<Szkic>) => setDraft({ ...aC, ...p })
  const mecz = (id: string) => dane.mecze.find((m) => m.id === id) ?? null
  const ml = (id: string) => { const m = mecz(id); return m ? mdl(m.data) + (m.tytul ? ", " + m.tytul : "") + (m.odwolany ? " (odwołany)" : "") : "Bez meczu" }

  // ───── Nawigacja (z pytaniem o niezapisane zmiany) ─────
  function pokazSzczegoly() {
    setSzczegoly(true)
    requestAnimationFrame(() => {
      if (window.matchMedia("(max-width: 900px)").matches) {
        window.scrollTo(0, 0)
        prawa.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true })
      } else if (window.matchMedia("(max-width: 1180px)").matches) {
        prawa.current?.scrollIntoView({ block: "start" })
      }
    })
  }
  function wrocDoListy() {
    setSzczegoly(false)
    requestAnimationFrame(() => {
      if (!window.matchMedia("(max-width: 900px)").matches) return
      const cel = powrot.current
      window.scrollTo(0, cel?.y ?? 0)
      if (cel?.przycisk.isConnected) cel.przycisk.focus({ preventScroll: true })
      else nowe.current?.focus()
    })
  }
  function przejdz(dalej: string, doListy = false) {
    setSel(dalej)
    setEdit(dalej === "new")
    setDraft(null)
    if (doListy) wrocDoListy()
    else pokazSzczegoly()
  }
  function sprawdzSzkic(dalej: string, doListy: boolean) {
    if (dirty || aC.push !== baza.push) setDlg({ k: "discard", dalej, doListy })
    else przejdz(dalej, doListy)
  }
  function wybierz(dalej: string, przycisk: HTMLButtonElement) {
    powrot.current = { y: window.scrollY, przycisk }
    sprawdzSzkic(dalej, false)
  }
  function wyjdz(doListy: boolean) {
    const dalej = sel === "new" ? dane.ogloszenia[0]?.id ?? "new" : sel
    sprawdzSzkic(dalej, doListy)
  }
  // Na telefonie ogłoszenie zajmuje cały ekran zamiast listy: „wstecz” wraca do listy i pyta o niezapisane zmiany.
  useWstecz(szczegoly, () => { if (!akcja.zajety) wyjdz(true) }, { ekran: "(max-width: 900px)" })

  // ───── Lista ─────
  const slowa = norm(q).trim().split(/\s+/).filter(Boolean)
  const trafia = (a: OgloszenieAdmina) => slowa.every((w) => norm([a.tytul, a.tresc, CATL[a.kod], kiedy(a.kiedy)].join(" ")).includes(w))
  const lista = dane.ogloszenia.filter((a) => (kat === "all" || a.kod === kat) && trafia(a))
  const ile = (f: Filtr) => (f === "all" ? dane.ogloszenia.length : dane.ogloszenia.filter((a) => a.kod === f).length)
  const biezacy = CATP.find((c) => c.id === kat) ?? CATP[0]

  // ───── Zapis ─────
  async function wyslij(url: string, method: string, body: unknown, ok: (j: Record<string, unknown>, d: DaneOgloszenAdmina) => void) {
    akcja.start()
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { pokaz("err", j.blad || "Nie udało się zapisać zmian."); await akcja.blad(); return }
      await akcja.potwierdz() // okno zamyka się dopiero po potwierdzeniu na przycisku
      if (!j.dane) return window.location.reload() // zapis się udał, nie udał się tylko odczyt świeżych danych
      setDane(j.dane)
      ok(j, j.dane)
    } catch {
      pokaz("err", "Brak połączenia. Spróbuj ponownie.")
      await akcja.blad()
    } finally {
      akcja.koniec()
    }
  }

  async function usunKomentarz(idOgl: string, idKom: string) {
    akcja.start()
    try {
      const r = await fetch(`/api/ogloszenia/${idOgl}/komentarze/${idKom}`, { method: "DELETE" })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { pokaz("err", j.blad || "Nie udało się usunąć komentarza."); await akcja.blad(); return }
      await akcja.potwierdz()
      setDane((d) => ({ ...d, ogloszenia: d.ogloszenia.map((a) => (a.id === idOgl ? { ...a, komentarze: a.komentarze.filter((c) => c.id !== idKom) } : a)) }))
      setDlg(null)
      pokaz("ok", "Komentarz został usunięty.")
      router.refresh()
    } catch {
      pokaz("err", "Brak połączenia. Spróbuj ponownie.")
      await akcja.blad()
    } finally {
      akcja.koniec()
    }
  }

  function okno(): Potwierdzenie | null {
    if (!dlg) return null
    if (dlg.k === "cdel") {
      const c = aS?.komentarze.find((x) => x.id === dlg.id)
      if (!aS || !c) return null
      return {
        kicker: "Ogłoszenia", tytul: "Usunąć komentarz?",
        linie: [`${c.autor}: „${c.tresc.length > 120 ? c.tresc.slice(0, 120) + "…" : c.tresc}”`, "Tej operacji nie można cofnąć."],
        nie: "Zostaw", tak: "Usuń komentarz", gotowe: "Usunięto", usuwa: true, niebezpieczne: true, onTak: () => void usunKomentarz(aS.id, c.id),
      }
    }
    if (dlg.k === "discard") {
      return {
        kicker: "Ogłoszenia", tytul: "Odrzucić niezapisane zmiany?", linie: ["Zmiany w edytowanym ogłoszeniu nie zostały opublikowane."],
        nie: "Wróć do edycji", tak: "Odrzuć zmiany", niebezpieczne: true, onTak: () => { setDlg(null); if (dlg.adres) przejdzDo(dlg.adres); else przejdz(dlg.dalej, dlg.doListy) },
      }
    }
    if (dlg.k === "del") {
      if (!aS) return null
      const n = aS.komentarze.length
      return {
        kicker: "Ogłoszenia", tytul: "Usunąć ogłoszenie?",
        linie: ["„" + aS.tytul + "”", n ? `Usunięte zostaną też komentarze (${n}).` : "Ogłoszenie nie ma komentarzy.", "Tej operacji nie można cofnąć."],
        nie: "Zostaw", tak: "Usuń ogłoszenie", gotowe: "Usunięto", usuwa: true, niebezpieczne: true,
        onTak: () => wyslij(`/api/admin/ogloszenia/${aS.id}`, "DELETE", undefined, (_j, d) => {
          setDlg(null); przejdz(d.ogloszenia[0]?.id ?? "new", true)
          pokaz("ok", "Ogłoszenie zostało usunięte.")
        }),
      }
    }
    const tn = (b: boolean) => (b ? "tak" : "nie")
    const katL = (id: number | null) => CATL[kodKat(id)]
    const rows: { l: string; a?: string; b: string }[] = []
    if (!aS) rows.push({ l: "Tytuł", b: aC.t.trim() }, { l: "Kategoria", b: katL(aC.kat) }, { l: "Powiązany mecz", b: ml(aC.mecz) }, { l: "Przypięte", b: tn(aC.pin) })
    else {
      if (aC.t.trim() !== baza.t) rows.push({ l: "Tytuł", a: baza.t, b: aC.t.trim() })
      if (aC.kat !== baza.kat) rows.push({ l: "Kategoria", a: katL(baza.kat), b: katL(aC.kat) })
      if (aC.body.trim() !== baza.body.trim()) rows.push({ l: "Treść", a: "poprzednia wersja", b: "nowa wersja" })
      if (aC.mecz !== baza.mecz) rows.push({ l: "Powiązany mecz", a: ml(baza.mecz), b: ml(aC.mecz) })
      if (aC.pin !== baza.pin) rows.push({ l: "Przypięte", a: tn(baza.pin), b: tn(aC.pin) })
    }
    const odpinane = aC.pin ? dane.ogloszenia.find((a) => a.przypiete && a.id !== aS?.id) : undefined
    const body = { tytul: aC.t.trim(), tresc: aC.body.trim(), idKategorii: aC.kat, idMeczu: aC.mecz || null, przypiete: aC.pin, push: aC.push }
    return {
      kicker: aS ? "Edycja ogłoszenia" : "Nowe ogłoszenie", tytul: aS ? "Opublikować zmiany?" : "Opublikować ogłoszenie?", diff: rows,
      linie: odpinane ? [`Ogłoszenie „${odpinane.tytul}” przestanie być przypięte.`] : undefined,
      uwaga: aC.push ? "Powiadomienie push dostaną osoby, które mają je włączone." : "Bez powiadomienia push.",
      nie: "Wróć do edycji", tak: "Opublikuj", gotowe: "Opublikowano",
      onTak: () => aS
        ? wyslij(`/api/admin/ogloszenia/${aS.id}`, "PATCH", body, () => { setDlg(null); przejdz(aS.id); pokaz("ok", "Zapisano zmiany w ogłoszeniu.") })
        : wyslij("/api/admin/ogloszenia", "POST", body, (j) => {
          setDlg(null); przejdz(String(j.id)); setKat("all"); setQ("")
          pokaz("ok", "Ogłoszenie zostało opublikowane" + (aC.push ? ". Powiadomienie dojdzie do osób, które mają je włączone." : "."))
        }),
    }
  }

  // ───── Szczegóły ─────
  const kodC = kodKat(aC.kat)
  const akapity = aC.body.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
  const opcjeMeczow = dane.mecze.filter((m) => m.nadchodzacy || m.id === aC.mecz)
  const opis = (m: MeczDoOgloszenia) => `${m.start}–${m.koniec}, ${krotkieMiejsce(m.miejsce)}${m.odwolany ? ", odwołany" : ""}`
  const wybrany = mecz(aC.mecz)
  const kategorieEd = KOLEJNOSC.map((k) => dane.kategorie.find((c) => c.kod === k)).filter((c): c is DaneOgloszenAdmina["kategorie"][number] => !!c)

  return (
    <>
      <h1 className="sr">Panel admina: Ogłoszenia</h1>
      <div className={`ck2 ${szczegoly ? "ma-szczegoly" : "oa-lista"}`}>
        <section className="card lc" aria-labelledby="oh">
          <div className="lch"><h2 id="oh" className="h2">Ogłoszenia</h2><span className="sp" /><button ref={nowe} type="button" className={`b2 ${sel === "new" ? "on" : ""}`} onClick={(e) => wybierz("new", e.currentTarget)}><Plus className="i i18" aria-hidden="true" />Nowe ogłoszenie</button></div>
          <div className="lcf">
            <div className={`ofl ${afo ? "open" : ""}`}>
              <button type="button" className="oflb" aria-expanded={afo} aria-controls="afo" aria-label={`Kategoria ogłoszeń: ${biezacy.l}. ${afo ? "Zwiń" : "Rozwiń"} listę`} onClick={() => setAfo((v) => !v)}>
                {biezacy.id !== "all" ? <span className="ofld" style={{ background: CATC[biezacy.id] }} aria-hidden="true" /> : null}
                {biezacy.l}
                <span className="scn">{ile(biezacy.id)}</span>
                <ChevronRight className="i i18 oflc" aria-hidden="true" />
              </button>
              <div className="ofo" id="afo" role="group" aria-label="Kategorie ogłoszeń" aria-hidden={!afo}>
                {CATP.filter((c) => c.id !== kat).map((c, i) => (
                  <button key={c.id} type="button" className="ofi" style={{ ["--i" as string]: i }} tabIndex={afo ? 0 : -1} onClick={() => { setKat(c.id); setAfo(false) }}>
                    {c.id !== "all" ? <span className="ofld" style={{ background: CATC[c.id] }} aria-hidden="true" /> : null}
                    {c.l}
                    <span className="scn">{ile(c.id)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="lcf">
            <label className="sq">
              <Search className="i i18" aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj ogłoszenia" aria-label="Szukaj ogłoszenia" autoComplete="off" />
            </label>
          </div>
          <div role="list" className="mls" aria-label="Lista ogłoszeń">
            {lista.map((a) => {
              const { d } = lokalnie(a.kiedy), n = a.komentarze.length, on = a.id === sel
              return (
                <div role="listitem" className="mli" key={a.id}>
                  <button type="button" className={`mrw ${on ? "on" : ""}`} aria-current={on ? "true" : undefined} onClick={(e) => wybierz(a.id, e.currentTarget)}>
                    <span className="mdn"><span className="num">{d.getDate()}</span><span className="mdw">{WDS[d.getDay()]}<br />{MON[d.getMonth()]}</span></span>
                    <span className="mtt"><b>{a.tytul}</b><small><span className="ofld" style={{ background: CATC[a.kod] }} aria-hidden="true" />{CATL[a.kod]}, {n ? n + " " + plural(n, "komentarz", "komentarze", "komentarzy") : "bez komentarzy"}</small></span>
                    {a.przypiete ? <span className="bd bd-pin"><Pin className="i" aria-hidden="true" /> Przypięte</span> : null}
                  </button>
                </div>
              )
            })}
            {lista.length === 0 ? <p className="mut3 emp">{slowa.length ? "Żadne ogłoszenie nie pasuje do wpisanego tekstu." : "W tej kategorii nie ma ogłoszeń."}</p> : null}
          </div>
        </section>

        <div className="rc" ref={prawa}>
          <section className="card ed" aria-labelledby="aeh">
            <button type="button" className="lk ma-wroc" onClick={() => wyjdz(true)}>
              <ChevronLeft className="i" aria-hidden="true" /> Lista ogłoszeń
            </button>
            <div className="edh">
              <h2 id="aeh" className="h2 sm" tabIndex={-1}>{aS ? "Szczegóły ogłoszenia" : "Nowe ogłoszenie"}</h2>
              <span className="sst"><span className="ofld" style={{ background: CATC[kodC] }} aria-hidden="true" />{CATL[kodC]}</span>
              {aEditing && aS ? <span className="edc">Edycja</span> : null}
              <span className="sp" />
              {!aEditing ? <button type="button" className="b2" onClick={() => { setEdit(true); setDraft(aS ? szkicZ(aS) : null); pokazSzczegoly() }}><Pencil className="i i18" aria-hidden="true" /> Edytuj</button> : null}
              {aEditing && aS ? <span className="mut3 edd">{dirty ? "Zmienione: " + zmienione.map((z) => z[1]).join(", ") : "Bez zmian"}</span> : null}
            </div>

            {!aEditing && aS ? (
              <div className="edf f4">
                <div className="fl s4"><span>Tytuł</span><span className="fv"><span className="fvt">{aC.t}</span></span></div>
                <div className="fl s2"><span>Kategoria</span><span className="fv"><span className="fvt"><span className="ofld" style={{ background: CATC[kodC] }} aria-hidden="true" />{CATL[kodC]}</span></span></div>
                <div className="fl s2"><span>Powiązany mecz</span><span className="fv"><span className="fvt">{ml(aC.mecz)}</span></span></div>
                <div className="fl s2"><span>Publikacja</span><span className="fv"><span className="fvt">{kiedy(aS.kiedy)}</span></span></div>
                <div className="fl s2"><span>Przypięte</span><span className="fv"><span className="fvt">{aC.pin ? "Tak, na stronie głównej" : "Nie"}</span></span></div>
                <div className="fl s4"><span>Treść</span><div className="fv fvb">{akapity.map((p, i) => <p key={i}><TekstZLinkami tekst={p} /></p>)}</div></div>
              </div>
            ) : (
              <div className="edf f4">
                <label className="fl s4">Tytuł<input className="in" value={aC.t} maxLength={200} onChange={(e) => ustaw({ t: e.target.value })} placeholder="Krótki, konkretny tytuł" /></label>
                <div className="fl s4"><span>Kategoria</span>
                  <div className="seg" role="group" aria-label="Kategoria" style={{ alignSelf: "flex-start" }}>
                    {kategorieEd.map((c) => (
                      <button key={c.id} type="button" className={`sg ${aC.kat === c.id ? "on" : ""}`} aria-pressed={aC.kat === c.id} onClick={() => ustaw({ kat: c.id })}>
                        <span className="ofld" style={{ background: CATC[c.kod] }} aria-hidden="true" />{CATL[c.kod]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="fl s4"><span>Powiązany mecz</span>
                  <Wybierak
                    tryb="pole" aria="Powiązany mecz" etykieta={ml(aC.mecz)} podpis={wybrany ? opis(wybrany) : ""} wybrana={aC.mecz}
                    pierwsza={{ id: "", t: "Bez meczu" }}
                    opcje={opcjeMeczow.map((m) => ({ id: m.id, t: mdl(m.data) + (m.tytul ? ", " + m.tytul : ""), d: opis(m) }))}
                    ph="Szukaj meczu po dacie albo nazwie" brak="Żaden mecz nie pasuje do wpisanego tekstu."
                    onWybierz={(id) => ustaw({ mecz: id })}
                  />
                </div>
                <label className="fl s4">Treść<textarea className="in ta" rows={7} value={aC.body} maxLength={5000} onChange={(e) => ustaw({ body: e.target.value })} placeholder="Pusta linia oddziela akapity." /></label>
                <div className="sws s4">
                  <button type="button" role="switch" className="swr" aria-checked={aC.pin} onClick={() => ustaw({ pin: !aC.pin })}><b>Przypnij na stronie głównej</b><span className={`sw ${aC.pin ? "on" : ""}`} aria-hidden="true" /></button>
                  <button type="button" role="switch" className="swr" aria-checked={aC.push} onClick={() => ustaw({ push: !aC.push })}><b>Wyślij powiadomienie push</b><span className={`sw ${aC.push ? "on" : ""}`} aria-hidden="true" /></button>
                </div>
              </div>
            )}

            {aS && aS.komentarze.length > 0 ? (
              <div className="eds">
                <div className="edsh"><h3 className="h3">Komentarze</h3><span className="num">{aS.komentarze.length}</span></div>
                {aS.komentarze.map((c) => (
                  <div className="cmr" key={c.id}>
                    <span className="av sm"><span className="avi">{inicjaly(c.autor)}</span></span>
                    <div style={{ flex: 1, minWidth: 0 }}><p className="cma"><b>{c.autor}</b><span className="mut3">{kiedy(c.kiedy)}</span></p><p className="cmt">{c.tresc}</p></div>
                    <button type="button" className="ib cmx" aria-label={`Usuń komentarz: ${c.autor}`} title="Usuń komentarz" onClick={() => setDlg({ k: "cdel", id: c.id })}><Trash2 className="i i18" aria-hidden="true" /></button>
                  </div>
                ))}
              </div>
            ) : null}

            {aEditing ? (
              <div className="edft">
                {aS ? <button type="button" className="b2 dng" onClick={() => setDlg({ k: "del" })}>Usuń ogłoszenie</button> : null}
                <span className="sp" />
                <button type="button" className="b2" disabled={!dirty} onClick={() => setDraft(aS ? szkicZ(aS) : pusty())}>Resetuj</button>
                <button type="button" className="b2" onClick={() => wyjdz(!aS)}>Wyjdź</button>
                <PrzyciskGlowny disabled={!(dirty && aC.t.trim() && aC.body.trim() && aC.kat !== null)} onClick={() => setDlg({ k: "pub" })}>{aS ? "Zapisz zmiany" : "Opublikuj"}</PrzyciskGlowny>
              </div>
            ) : null}
          </section>
        </div>
      </div>
      <OknoPotwierdzenia dane={okno()} onZamknij={() => setDlg(null)} faza={akcja.faza} />
    </>
  )
}
