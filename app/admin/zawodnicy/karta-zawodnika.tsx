"use client"

/**
 * KartaZawodnika — okno „Karta zawodnika” na ekranie Zawodnicy w panelu admina
 *
 * Co to jest: podgląd konta (kontakt, w zespole od, statystyki sezonu, depozyt), historia meczów
 * sezonu (ładowana przy pierwszym rozwinięciu), doładowanie i wypłata depozytu, reset hasła,
 * dezaktywacja/aktywacja, usunięcie (anonimizacja) i edycja w dwóch zakładkach: Profil (imię, telefon, e-mail) oraz Konto
 * (rola, kolejka powołań) — 1:1 z prototypu Claude Design (Admin, okno zawodnika).
 * Eksportuje: KartaZawodnika.
 * Używany przez: app/admin/zawodnicy/zawodnicy-admina-ekran.tsx.
 * Uwagi:
 * - Potwierdzenia pokazuje rodzic (`potwierdz`); na ten czas karta jest ukryta (`ukryta`), ale
 *   zostaje zamontowana, żeby nie zgubić wpisanych zmian — tak jak w prototypie.
 * - Zamknięcie z niezapisanymi zmianami pyta o ich odrzucenie.
 * - „Usuń zawodnika” anonimizuje konto (historia meczów i kasy zostaje) — patrz lib/admin-zawodnicy.ts.
 */
import { useState } from "react"
import { Check, Pencil, X } from "lucide-react"
import { Awatar, PrzyciskGlowny, useBlokadaPrzewijania, useToast } from "@/components/vm/ui"
import { zl } from "@/components/vm/mecz-format"
import type { Kolejka, WpisHistorii, ZawodnikAdmina } from "@/lib/admin-zawodnicy"
import { dfull, mdl, type Potwierdzenie } from "../mecze/formularz-meczu"
import type { Wyslij } from "./zawodnicy-admina-ekran"

type Form = { n: string; tel: string; mail: string; role: "a" | "p"; q: Kolejka }
const STALY = 12
const QL: Record<Kolejka, string> = { core: "stały skład", res: "rezerwa", none: "poza kolejką" }
const zlote = (n: number) => zl(n) + " zł"

export function KartaZawodnika({
  z, rozegrane, ja, ukryta, onZamknij, potwierdz, wyslij, pokazHaslo,
}: {
  z: ZawodnikAdmina
  rozegrane: number
  ja: string
  ukryta: boolean
  onZamknij: () => void
  potwierdz: (p: Potwierdzenie | null) => void
  wyslij: Wyslij
  pokazHaslo: (h: { kto: string; haslo: string }) => void
}) {
  const pokaz = useToast()
  const [f, setF] = useState<Form | null>(null)
  const [tab, setTab] = useState<"p" | "k">("p")
  const [hist, setHist] = useState(false)
  const [historia, setHistoria] = useState<WpisHistorii[] | null>(null)
  const [top, setTop] = useState<false | "in" | "out">(false) // panel kwoty: doładowanie / wypłata depozytu
  const [amt, setAmt] = useState("")
  useBlokadaPrzewijania(true)

  const url = `/api/admin/zawodnicy/${z.id}`
  const nieaktywny = z.status === "off"
  const m = z.miejsce
  const q: Kolejka = m === null ? "none" : m <= STALY ? "core" : "res"
  const o: Form = { n: z.nazwa, tel: z.telefon, mail: z.email, role: z.admin ? "a" : "p", q }

  const roznice = () => {
    if (!f) return []
    const r: { l: string; a: string; b: string }[] = []
    if (f.n.trim() !== o.n) r.push({ l: "Imię i nazwisko", a: o.n, b: f.n.trim() })
    if (f.tel.trim() !== o.tel) r.push({ l: "Telefon", a: o.tel || "brak", b: f.tel.trim() || "brak" })
    if (f.mail.trim() !== o.mail) r.push({ l: "E-mail", a: o.mail, b: f.mail.trim() })
    if (f.role !== o.role) r.push({ l: "Rola", a: o.role === "a" ? "administrator" : "zawodnik", b: f.role === "a" ? "administrator" : "zawodnik" })
    if (f.q !== o.q && !nieaktywny) r.push({ l: "Kolejka powołań", a: QL[o.q], b: QL[f.q] })
    return r
  }
  const diff = roznice()

  function zamknij() {
    if (f && diff.length) {
      potwierdz({
        kicker: "Karta zawodnika", tytul: "Odrzucić niezapisane zmiany?", linie: [`Zmiany w karcie ${z.nazwa} nie zostały zapisane.`],
        nie: "Wróć do edycji", tak: "Odrzuć zmiany", niebezpieczne: true, onTak: () => { potwierdz(null); onZamknij() },
      })
      return
    }
    onZamknij()
  }
  async function przelaczHistorie() {
    setHist(!hist)
    if (historia || hist) return
    try {
      const r = await fetch(url)
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { pokaz("err", j.blad || "Nie udało się wczytać historii."); return }
      setHistoria(j.historia)
    } catch {
      pokaz("err", "Brak połączenia. Spróbuj ponownie.")
    }
  }
  function doladuj() {
    const a = Math.round(Number(amt) * 100) / 100
    if (!(a > 0)) return
    potwierdz({
      kicker: "Depozyt", tytul: `Doładować depozyt: ${z.nazwa}?`, diff: [{ l: "Depozyt", a: zlote(z.depozyt), b: zlote(z.depozyt + a) }],
      linie: [`Wpływ ${zlote(a)} zostanie zapisany w Finansach w kategorii Depozyt.`], nie: "Wróć", tak: "Doładuj",
      onTak: () => wyslij(url, { akcja: "doladuj", kwota: a }, () => { setTop(false); setAmt(""); pokaz("ok", `Doładowano depozyt: ${z.nazwa}, ${zlote(a)}.`) }),
    })
  }
  function wyplac() {
    const a = Math.round(Number(amt) * 100) / 100
    if (!(a > 0)) return
    if (a > z.depozyt) { pokaz("err", `Na depozycie jest tylko ${zlote(z.depozyt)}.`); return }
    potwierdz({
      kicker: "Depozyt", tytul: `Wypłacić depozyt: ${z.nazwa}?`, diff: [{ l: "Depozyt", a: zlote(z.depozyt), b: zlote(z.depozyt - a) }],
      linie: [`Wydatek ${zlote(a)} zostanie zapisany w Finansach w kategorii Depozyt. Oddaj zawodnikowi gotówkę.`], nie: "Wróć", tak: "Wypłać",
      onTak: () => wyslij(url, { akcja: "wyplac", kwota: a }, () => { setTop(false); setAmt(""); pokaz("ok", `Wypłacono depozyt: ${z.nazwa}, ${zlote(a)}.`) }),
    })
  }
  function resetHasla() {
    potwierdz({
      kicker: "Karta zawodnika", tytul: `Zresetować hasło: ${z.nazwa}?`,
      linie: ["Obecne hasło przestanie działać. Nowe hasło startowe pokażę raz, w następnym oknie."], nie: "Wróć", tak: "Resetuj hasło",
      onTak: () => wyslij(url, { akcja: "haslo" }, (j) => pokazHaslo({ kto: z.nazwa, haslo: String(j.haslo) })),
    })
  }
  function aktywnosc() {
    potwierdz(nieaktywny
      ? {
          kicker: "Karta zawodnika", tytul: `Aktywować konto: ${z.nazwa}?`, linie: ["Zawodnik wróci do pozostałych aktywnych."], nie: "Wróć", tak: "Aktywuj konto",
          onTak: () => wyslij(url, { akcja: "aktywuj" }, () => pokaz("ok", `Konto ${z.nazwa} jest znowu aktywne.`)),
        }
      : {
          kicker: "Karta zawodnika", tytul: `Dezaktywować konto: ${z.nazwa}?`, niebezpieczne: true,
          linie: ["Zawodnik zniknie z listy aktywnych i nie będzie powoływany na mecze.", "Konto można przywrócić w widoku Nieaktywni."], nie: "Wróć", tak: "Dezaktywuj konto",
          onTak: () => wyslij(url, { akcja: "dezaktywuj" }, () => pokaz("ok", `Konto ${z.nazwa} zostało dezaktywowane.`)),
        })
  }
  function usun() {
    potwierdz({
      kicker: "Karta zawodnika", tytul: `Usunąć zawodnika: ${z.nazwa}?`, niebezpieczne: true,
      linie: [
        "Imię, e-mail, telefon i hasło zostaną usunięte — tego nie da się cofnąć.",
        "Historia meczów i rozliczeń zostaje jako „Usunięty zawodnik”. Nieopłacone zapisy na nadchodzące mecze znikną.",
      ],
      nie: "Wróć", tak: "Usuń zawodnika",
      onTak: () => wyslij(url, { akcja: "usun" }, () => { onZamknij(); pokaz("ok", `Zawodnik ${z.nazwa} został usunięty.`) }),
    })
  }
  function zapisz() {
    if (!f || !diff.length || !f.n.trim()) return
    potwierdz({
      kicker: "Karta zawodnika", tytul: `Sprawdź zmiany: ${z.nazwa}`, diff, uwaga: "Ta zmiana nie wysyła powiadomień.", nie: "Wróć do edycji", tak: "Zatwierdź",
      onTak: () => wyslij(url, { akcja: "zapisz", nazwa: f.n.trim(), email: f.mail.trim(), telefon: f.tel.trim(), rola: f.role, kolejka: nieaktywny ? "none" : f.q }, (j) => {
        setF(null)
        pokaz("ok", `Zapisano zmiany w karcie: ${String(j.nazwa ?? z.nazwa)}.`)
      }),
    })
  }

  const seg = <T extends string>(opcje: { id: T; l: string }[], wart: T, ustaw: (v: T) => void, etykieta: string) => (
    <div className="seg" role="group" aria-label={etykieta}>
      {opcje.map((r) => <button key={r.id} type="button" className={`sg ${wart === r.id ? "on" : ""}`} aria-pressed={wart === r.id} onClick={() => ustaw(r.id)}>{r.l}</button>)}
    </div>
  )

  return (
    <div className="ov" role="dialog" aria-modal="true" aria-labelledby="pwh" style={ukryta ? { display: "none" } : undefined}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); zamknij() } }}>
      <button type="button" className="ovb" aria-label="Zamknij kartę zawodnika" tabIndex={-1} onClick={zamknij} />
      <section className="card dlg pwd">
        <button type="button" className="xb xbc" onClick={zamknij} aria-label="Zamknij kartę zawodnika" autoFocus><X className="i i24" aria-hidden="true" /></button>
        <div className="pwhd">
          <Awatar nazwa={z.nazwa} rozmiar="lg" />
          <div style={{ minWidth: 0 }}>
            <h2 id="pwh" className="pwn">{z.nazwa}</h2>
            <p className="pwm">
              {!nieaktywny && m !== null ? (
                <span className="pwmi">
                  <span className={`jrs ${m > STALY ? "res" : ""}`} aria-hidden="true">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path className="jb" d="M7.5 2.5L3 4.6L1 9L4.6 10.6L5.6 9.4V21.5H18.4V9.4L19.4 10.6L23 9L21 4.6L16.5 2.5C15.7 4.6 14.1 5.5 12 5.5C9.9 5.5 8.3 4.6 7.5 2.5Z" /></svg>
                    <span>{m <= STALY ? m : "R" + (m - STALY)}</span>
                  </span>
                  <span>{m <= STALY ? "Stały skład" : "Rezerwa, miejsce " + (m - STALY)}</span>
                </span>
              ) : null}
              {!nieaktywny && m === null ? <span>Poza kolejką powołań</span> : null}
              {nieaktywny ? <span className="off2">Konto nieaktywne</span> : null}
              {z.admin ? <span>Administrator</span> : null}
            </p>
          </div>
        </div>

        {!f ? (
          <>
            <dl className="pwc">
              <div><dt>E-mail</dt><dd>{z.email || "brak"}</dd></div>
              <div><dt>Telefon</dt><dd>{z.telefon || "brak"}</dd></div>
              <div><dt>W zespole od</dt><dd>{dfull(z.od.slice(0, 10))}</dd></div>
            </dl>
            <dl className="zst">
              <div><dt className="mut3">Mecze w sezonie</dt><dd className="num kv">{z.mecze}</dd></div>
              <div><dt className="mut3">Obecność</dt><dd className="num kv">{rozegrane ? Math.round((z.mecze / rozegrane) * 100) + "%" : "–"}</dd></div>
              <div><dt className="mut3">MVP</dt><dd className="num kv">{z.mvp}</dd></div>
              <div><dt className="mut3">Depozyt</dt><dd className="num kv">{zlote(z.depozyt)}</dd></div>
            </dl>
            <div className="pwx">
              <button type="button" className="lk" onClick={przelaczHistorie} aria-expanded={hist}>Historia meczów ({rozegrane})</button>
              <button type="button" className="lk" onClick={() => { setTop(top === "in" ? false : "in"); setAmt("") }} aria-expanded={top === "in"}>Doładuj depozyt</button>
              {z.depozyt > 0 ? (
                <button type="button" className="lk" onClick={() => { setTop(top === "out" ? false : "out"); setAmt(String(z.depozyt)) }} aria-expanded={top === "out"}>Wypłać depozyt</button>
              ) : null}
            </div>
            {hist ? (
              <div className="phl" role="list" aria-label="Historia meczów">
                {historia === null ? <p className="mut3" style={{ margin: "10px 0", fontSize: 14 }}>Wczytuję…</p> : null}
                {historia?.length === 0 ? <p className="mut3" style={{ margin: "10px 0", fontSize: 14 }}>W tym sezonie nie było jeszcze meczów.</p> : null}
                {historia?.map((h, i) => (
                  <div role="listitem" className="phr" key={i}><span className="tn mut">{mdl(h.data)}</span><span>{h.tytul || "Mecz"}</span><span className={h.w ? "" : "mut3"}>{h.st}</span></div>
                ))}
              </div>
            ) : null}
            {top ? (
              <div className="ptu">
                <label className="fl">{top === "out" ? "Kwota wypłaty (zł)" : "Kwota doładowania (zł)"}<input className="in" type="number" min="0" max={top === "out" ? z.depozyt : undefined} value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="Np. 100" /></label>
                <PrzyciskGlowny ikona={Check} disabled={!(Number(amt) > 0)} onClick={top === "out" ? wyplac : doladuj}>{top === "out" ? "Wypłać" : "Doładuj"}</PrzyciskGlowny>
              </div>
            ) : null}
            <div className="pwf">
              <button type="button" className="b2 sm" onClick={resetHasla}>Resetuj hasło</button>
              <span className="sp" />
              <PrzyciskGlowny ikona={Pencil} onClick={() => { setF(o); setTab("p") }}>Edytuj</PrzyciskGlowny>
            </div>
            {/* Akcje na koncie osobno, pod kreską — wcześniej stały w jednym rzędzie z „Edytuj” i łatwo było w nie trafić. */}
            {z.id !== ja ? (
              <div className="pwz" role="group" aria-label="Konto zawodnika">
                <span className="lbl">Konto</span>
                <button type="button" className={`b2 sm ${nieaktywny ? "" : "dng"}`} onClick={aktywnosc}>{nieaktywny ? "Aktywuj konto" : "Dezaktywuj konto"}</button>
                <button type="button" className="b2 sm dng" onClick={usun}>Usuń zawodnika</button>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <div className="tbr" role="tablist" aria-label="Edycja karty">
              <button type="button" role="tab" className={`tbi ${tab === "p" ? "on" : ""}`} aria-selected={tab === "p"} onClick={() => setTab("p")}>Profil</button>
              <button type="button" role="tab" className={`tbi ${tab === "k" ? "on" : ""}`} aria-selected={tab === "k"} onClick={() => setTab("k")}>Konto</button>
            </div>
            {tab === "p" ? (
              <div className="edf two">
                <label className="fl wide">Imię i nazwisko<input className="in" value={f.n} onChange={(e) => setF({ ...f, n: e.target.value })} /></label>
                <label className="fl">Telefon<input className="in" type="tel" value={f.tel} onChange={(e) => setF({ ...f, tel: e.target.value })} /></label>
                <label className="fl">E-mail<input className="in" type="email" value={f.mail} onChange={(e) => setF({ ...f, mail: e.target.value })} /></label>
              </div>
            ) : (
              <div className="wzb">
                <div className="fl"><span>Rola</span>{seg([{ id: "p", l: "Zawodnik" }, { id: "a", l: "Administrator" }], f.role, (v) => setF({ ...f, role: v }), "Rola")}</div>
                {!nieaktywny ? (
                  <div className="fl"><span>Kolejka powołań</span>{seg([{ id: "core", l: "Stały skład" }, { id: "res", l: "Rezerwa" }, { id: "none", l: "Poza kolejką" }], f.q, (v) => setF({ ...f, q: v }), "Kolejka powołań")}</div>
                ) : null}
              </div>
            )}
            <div className="pwf">
              <button type="button" className="b2" onClick={() => setF(null)}>Anuluj</button>
              <span className="sp" />
              <PrzyciskGlowny ikona={Check} disabled={!diff.length || !f.n.trim()} onClick={zapisz}>Zapisz</PrzyciskGlowny>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
