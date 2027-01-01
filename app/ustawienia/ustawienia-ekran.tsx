"use client"

/**
 * Ustawienia — ekran (nowy wygląd)
 *
 * Co to jest: ekran „Ustawienia” z prototypu (Main.dc.html, widok „ust”): profil z autozapisem
 * po wyjściu z pola, zmiana hasła z miernikiem siły, powiadomienia, wygląd (motyw + tło hali)
 * i depozyt z eksportem moich meczów do CSV.
 * Eksportuje: UstawieniaEkran({ poczatkowe, trybAdmina, kawa, kalendarz, mvpGrupy }).
 * Używany przez: app/ustawienia/page.tsx, app/admin/ustawienia/page.tsx (trybAdmina).
 * Uwagi:
 * - Sekcja hasła ma id="haslo": z nakładki „Ustaw własne hasło” (components/vm/wymus-zmiane-hasla.tsx)
 *   wchodzimy na /ustawienia#haslo — wtedy przewijamy do niej, kursor trafia w „Nowe hasło”.
 *   Podpowiedź i brak pola „Obecne hasło” zależą od `poczatkowe.hasloTymczasowe`.
 *   Po zmianie hasła wysyłamy ZDARZENIE_SESJI, żeby AppShell zdjął nakładkę
 *   (inaczej pamięć sesji w use-sesja.ts trzymałaby stare zmien_haslo = true).
 * - Zapis: PATCH /api/ustawienia (profil, powiadomienia), POST /api/ustawienia/haslo.
 * - Względem prototypu (ustalone z Mateuszem): bez zdjęcia profilowego (brak kolumny w bazie),
 *   tylko 2 przełączniki powiadomień, które mają kolumny, za to dodatkowy przełącznik
 *   „Powiadomienia na tym urządzeniu” (subskrypcja Web Push — bez niej telefon nic nie dostanie).
 *   Kart „Administracja” / „Widok zawodnika” już nie ma — między widokami przełącza tylko nagłówek AppShell.
 * - trybAdmina (/admin/ustawienia, prototyp Admin.dc.html, widok „ust”): bez karty depozytu, opis zaczyna się
 *   od „Administrator”. Powiadomienia te same co u
 *   zawodnika — 4 admińskich przełączników z prototypu nie ma w bazie ani w wysyłce (decyzja Mateusza).
 * - Po zapisie profilu wysyłamy zdarzenie ZDARZENIE_SESJI, żeby nagłówek odświeżył imię.
 * - `kalendarz` → karta „Mecze w kalendarzu” (components/vm/kalendarz-meczow.tsx), tylko w widoku zawodnika.
 * - KartaInstalacji: dodanie appki do ekranu głównego, znika w appce uruchomionej z ikony.
 * - `mvpGrupy` (tylko trybAdmina) → karta „Ustawienia grupy” z przełącznikiem głosowania; null = nie ma tabeli w bazie.
 * - `kawa` (numer BLIK z env, patrz app/ustawienia/page.tsx) → karta „Postaw kawę” na samym dole,
 *   tylko w widoku zawodnika.
 */
import { useEffect, useRef, useState, type ReactNode, type KeyboardEvent } from "react"
import { Check, Circle, CircleAlert, CircleCheck, Download, X } from "lucide-react"
import type { Ustawienia } from "@/lib/ustawienia"
import { BLAD_MAILA, MAIL, REGULY_HASLA } from "@/lib/reguly-hasla"
import { getPushPermission, isPushSupported, odnowPush, subscribeToPush, unsubscribeFromPush } from "@/lib/push"
import { PrzyciskAkcji, PrzyciskOdRazu, useAkcja } from "@/components/vm/przycisk-akcji"
import { Awatar, Przelacznik, Segmenty, useToast } from "@/components/vm/ui"
import { useMotyw, type WyborMotywu } from "@/components/vm/use-motyw"
import { ZDARZENIE_SESJI } from "@/components/vm/use-sesja"
import { KLUCZ_TLA, ZDARZENIE_TLA } from "@/components/vm/app-shell"
import { MONG, zlote as zl } from "@/components/vm/mecz-format"
import type { StanKalendarza } from "@/lib/kalendarz-meczow"
import { KartaInstalacji } from "@/components/vm/instalacja-appki"
import { KalendarzMeczow } from "@/components/vm/kalendarz-meczow"
import { PostawKawe } from "@/components/vm/postaw-kawe"

type Profil = { nazwa: string; email: string; telefon: string }

function useZapisano(): [ReactNode, () => void] {
  const [tekst, setTekst] = useState(0) // numer zapisu: nowy numer odtwarza animację
  const t = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(t.current), [])
  return [
    tekst ? <span key={tekst} className="pa-zap"><Check className="i i18 tgl-chk" strokeWidth={3} aria-hidden="true" />Zapisano</span> : null,
    () => { setTekst(Date.now()); window.clearTimeout(t.current); t.current = window.setTimeout(() => setTekst(0), 2500) },
  ]
}

export function UstawieniaEkran({ poczatkowe, trybAdmina = false, kawa = null, kalendarz = null, mvpGrupy = null }: {
  poczatkowe: Ustawienia; trybAdmina?: boolean; kawa?: { telefon: string; odbiorca: string | null } | null; kalendarz?: StanKalendarza | null; mvpGrupy?: boolean | null
}) {
  const toast = useToast()
  const { wybor, ustaw } = useMotyw()

  // ───── Profil (autozapis po wyjściu z pola) ─────
  const [profil, setProfil] = useState<Profil>({ nazwa: poczatkowe.nazwa, email: poczatkowe.email, telefon: poczatkowe.telefon })
  const zapisany = useRef<Profil>({ ...profil })
  const [bladMaila, setBladMaila] = useState<string | null>(null)
  const [zapisanoProfil, pokazZapisanoProfil] = useZapisano()

  // Zapisy ustawień idą po kolei. Dwa naraz mogły dojść do bazy w odwrotnej kolejności i wygrywał starszy.
  const kolejka = useRef<Promise<void>>(Promise.resolve())
  const poKolei = (zapis: () => Promise<void>) => { kolejka.current = kolejka.current.then(zapis) }

  const zapiszProfil = () => poKolei(() => wyslijProfil(profil))
  // Zapis rusza po wyjściu z pola, więc Enter z niego wychodzi. Bez tego nic się po nim nie działo.
  const enterZapisuje = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") e.currentTarget.blur() }

  async function wyslijProfil(f: Profil) {
    const o = zapisany.current
    if (f.nazwa === o.nazwa && f.email === o.email && f.telefon === o.telefon) return
    if (f.email !== o.email && !MAIL.test(f.email.trim())) { setBladMaila(BLAD_MAILA); return }
    if (f.nazwa.trim().length < 2) { toast("err", "Podaj imię i nazwisko."); return }
    try {
      const r = await fetch("/api/ustawienia", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profil: f }) })
      const d = (await r.json().catch(() => null)) as { profil?: Profil; blad?: string } | null
      if (!r.ok || !d?.profil) {
        if (r.status === 409 || (d?.blad ?? "").includes("e-mail")) setBladMaila(d?.blad ?? BLAD_MAILA)
        else toast("err", d?.blad ?? "Nie udało się zapisać profilu.")
        return
      }
      const nowy = d.profil
      zapisany.current = { ...nowy }
      // Podmieniamy tylko pola nieruszone od wysłania. Ktoś mógł już wpisywać następne i tracił pierwsze znaki.
      setProfil((p) => ({
        nazwa: p.nazwa === f.nazwa ? nowy.nazwa : p.nazwa,
        email: p.email === f.email ? nowy.email : p.email,
        telefon: p.telefon === f.telefon ? nowy.telefon : p.telefon,
      }))
      setBladMaila(null)
      pokazZapisanoProfil()
      window.dispatchEvent(new Event(ZDARZENIE_SESJI))
    } catch {
      toast("err", "Brak połączenia — zmiany nie zostały zapisane.")
    }
  }

  // ───── Hasło ─────
  const [h1, setH1] = useState("")
  const [obecne, setObecne] = useState("")
  const [zTymczasowego, setZTymczasowego] = useState(poczatkowe.hasloTymczasowe)
  const poleHasla = useRef<HTMLInputElement>(null)
  // Wejście z nakładki „Ustaw własne hasło” (/ustawienia#haslo): przewiń do sekcji i ustaw kursor.
  useEffect(() => {
    const doHasla = () => {
      if (window.location.hash !== "#haslo") return
      poleHasla.current?.scrollIntoView({ block: "center" })
      poleHasla.current?.focus({ preventScroll: true })
    }
    doHasla()
    window.addEventListener("hashchange", doHasla)
    return () => window.removeEventListener("hashchange", doHasla)
  }, [])
  const [h2, setH2] = useState("")
  const [pokazHaslo, setPokazHaslo] = useState(false)
  const zmiana = useAkcja()
  const reguly = REGULY_HASLA.map((r) => ({ l: r.l, ok: r.test(h1) }))
  const sila = reguly.filter((r) => r.ok).length
  const zgodne = h2 !== "" && h2 === h1
  const gotoweHaslo = sila === 4 && zgodne && (zTymczasowego || obecne !== "")

  async function zmienHaslo() {
    if (!gotoweHaslo || zmiana.zajety) return
    zmiana.start()
    try {
      const r = await fetch("/api/ustawienia/haslo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ haslo: h1, obecne }) })
      const d = (await r.json().catch(() => null)) as { blad?: string; podajObecne?: boolean } | null
      if (!r.ok) {
        // Ekran z pamięci mógł jeszcze myśleć, że hasło jest tymczasowe.
        if (d?.podajObecne) setZTymczasowego(false)
        toast("err", d?.blad ?? "Nie udało się zmienić hasła.")
        await zmiana.blad()
        return
      }
      setObecne(""); setH1(""); setH2(""); setPokazHaslo(false); setZTymczasowego(false)
      window.dispatchEvent(new Event(ZDARZENIE_SESJI))
      toast("ok", "Hasło zostało zmienione.")
      await zmiana.potwierdz(1400)
    } catch {
      toast("err", "Brak połączenia — hasło nie zostało zmienione.")
      await zmiana.blad()
    } finally {
      zmiana.koniec()
    }
  }

  // ───── Powiadomienia ─────
  const [pow, setPow] = useState({ ogloszenia: poczatkowe.ogloszenia, przypomnienia: poczatkowe.przypomnienia })
  const [zapisanoPow, pokazZapisanoPow] = useZapisano()
  function przelacz(k: "ogloszenia" | "przypomnienia", v: boolean) {
    setPow((p) => ({ ...p, [k]: v }))
    poKolei(() => wyslijPowiadomienia(k, v))
  }
  async function wyslijPowiadomienia(k: "ogloszenia" | "przypomnienia", v: boolean) {
    try {
      const r = await fetch("/api/ustawienia", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ powiadomienia: { [k]: v } }) })
      if (!r.ok) throw new Error()
      pokazZapisanoPow()
    } catch {
      setPow((p) => ({ ...p, [k]: !v }))
      toast("err", "Nie udało się zapisać ustawienia powiadomień.")
    }
  }

  // ───── Ustawienia grupy (admin) ─────
  const [mvp, setMvp] = useState(mvpGrupy)
  const [zapisanoMvp, pokazZapisanoMvp] = useZapisano()
  const zapisujeMvp = useRef(false)
  async function przelaczMvp(v: boolean) {
    // Drugi klik przed końcem zapisu mógłby dojść do bazy pierwszy i zostawić odwrotny stan.
    if (zapisujeMvp.current) return
    zapisujeMvp.current = true
    setMvp(v)
    try {
      const r = await fetch("/api/admin/ustawienia", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mvp: v }) })
      if (!r.ok) throw new Error()
      pokazZapisanoMvp()
    } catch {
      setMvp(!v)
      toast("err", "Nie udało się zapisać ustawienia grupy.")
    } finally {
      zapisujeMvp.current = false
    }
  }

  // Push na tym urządzeniu — stan sprawdzamy dopiero w przeglądarce.
  const [push, setPush] = useState<{ wsparcie: boolean; zgoda: NotificationPermission | "unsupported"; wlaczone: boolean; zajete: boolean }>({ wsparcie: true, zgoda: "default", wlaczone: false, zajete: true })
  useEffect(() => {
    let zyje = true
    ;(async () => {
      const wsparcie = isPushSupported()
      // „Włączone” dopiero, gdy serwer też zna to urządzenie.
      const wlaczone = wsparcie && (await odnowPush().catch(() => false))
      if (zyje) setPush({ wsparcie, zgoda: getPushPermission(), wlaczone, zajete: false })
    })()
    return () => { zyje = false }
  }, [])
  const [wlaczamPush, setWlaczamPush] = useState(false)

  async function przelaczPush(v: boolean) {
    if (!push.wsparcie || push.zajete) return
    setPush((p) => ({ ...p, zajete: true }))
    setWlaczamPush(v)
    try {
      if (v) {
        const ok = await subscribeToPush()
        setPush((p) => ({ ...p, wlaczone: ok, zgoda: getPushPermission(), zajete: false }))
        if (ok) { pokazZapisanoPow(); toast("ok", "Powiadomienia na tym urządzeniu są włączone.") }
        else toast("err", getPushPermission() === "denied" ? "Powiadomienia są zablokowane w ustawieniach przeglądarki." : "Nie udało się włączyć powiadomień. Zamknij appkę, otwórz ją ponownie i spróbuj jeszcze raz.")
      } else {
        await unsubscribeFromPush()
        setPush((p) => ({ ...p, wlaczone: false, zajete: false }))
        pokazZapisanoPow()
      }
    } catch {
      setPush((p) => ({ ...p, zajete: false }))
      toast("err", "Nie udało się zmienić powiadomień na tym urządzeniu.")
    } finally {
      setWlaczamPush(false)
    }
  }
  const opisPush = !push.wsparcie
    ? "Ta przeglądarka nie obsługuje powiadomień. Na iPhonie dodaj appkę do ekranu głównego."
    : push.zgoda === "denied"
      ? "Zablokowane w ustawieniach przeglądarki."
      : wlaczamPush
        ? "Włączam…"
        : "Bez tego to urządzenie nie dostanie żadnych powiadomień."

  // ───── Wygląd: tło hali ─────
  const [tlo, setTlo] = useState(true)
  useEffect(() => { try { setTlo(localStorage.getItem(KLUCZ_TLA) !== "0") } catch { /* tryb prywatny */ } }, [])
  function przelaczTlo(v: boolean) {
    setTlo(v)
    try { localStorage.setItem(KLUCZ_TLA, v ? "1" : "0") } catch { /* zapamięta się tylko do odświeżenia */ }
    window.dispatchEvent(new Event(ZDARZENIE_TLA))
  }

  // ───── CSV moich meczów ─────
  function csv() {
    const pole = (v: string) => (/[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
    const wiersze = [["Data", "Mecz", "Miejsce", "Składka (zł)", "Płatność"], ...poczatkowe.mecze.map((m) => [m.data, m.tytul ?? "", m.miejsce ?? "", String(m.skladka).replace(".", ","), m.zaplacone ? (m.zDepozytu ? "z depozytu" : "zapłacone") : "niezapłacone"])]
    const blob = new Blob(["﻿" + wiersze.map((w) => w.map(pole).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = "moje-statystyki.csv"
    a.click()
    URL.revokeObjectURL(a.href)
    toast("ok", "Plik z Twoimi meczami (.csv) został pobrany.")
  }

  const od = poczatkowe.odKiedy ? new Date(poczatkowe.odKiedy + "T12:00:00") : null
  const opis = (trybAdmina ? [
    "Administrator",
    poczatkowe.pozycja != null ? `stały skład #${poczatkowe.pozycja}` : null,
  ] : [
    poczatkowe.pozycja != null ? `Stały skład #${poczatkowe.pozycja}` : "Zawodnik",
    poczatkowe.admin ? "administrator" : null,
  ]).concat([
    od ? `w zespole od ${MONG[od.getMonth()]} ${od.getFullYear()}` : null,
  ]).filter(Boolean).join(", ")

  return (
    <>
      <h1 className="h2" style={{ marginBottom: 20 }}>Ustawienia</h1>
      <div className="ust">
        <section className="card" aria-labelledby="u1" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Awatar nazwa={zapisany.current.nazwa || "?"} rozmiar="lg" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2 id="u1" style={{ margin: 0, font: "500 22px/1.2 'Instrument Sans',system-ui,sans-serif" }}>{zapisany.current.nazwa}</h2>
              <div className="mut3" style={{ fontSize: 14 }}>{opis}</div>
            </div>
            {/* bez stałej szerokości — na 375 px puste miejsce ściskało imię */}
            <span className="ok" aria-live="polite" style={{ fontSize: 14, whiteSpace: "nowrap" }}>{zapisanoProfil}</span>
          </div>
          <label className="fl">Imię i nazwisko
            <input className="in" value={profil.nazwa} onChange={(e) => setProfil({ ...profil, nazwa: e.target.value })} onBlur={zapiszProfil} onKeyDown={enterZapisuje} autoComplete="name" />
          </label>
          <div className="fl">
            <label htmlFor="u-mail">Adres e-mail</label>
            <input id="u-mail" className={`in ${bladMaila ? "err" : ""}`} type="email" value={profil.email} onChange={(e) => { setProfil({ ...profil, email: e.target.value }); setBladMaila(null) }} onBlur={zapiszProfil} onKeyDown={enterZapisuje} aria-invalid={!!bladMaila} autoComplete="email" />
            {bladMaila ? (
              <span className="bad" role="alert" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 400 }}><CircleAlert className="i" aria-hidden="true" />{bladMaila}</span>
            ) : null}
          </div>
          <label className="fl">Numer telefonu
            <input className="in" type="tel" value={profil.telefon} onChange={(e) => setProfil({ ...profil, telefon: e.target.value })} onBlur={zapiszProfil} onKeyDown={enterZapisuje} autoComplete="tel" />
          </label>
          <p className="mut3" style={{ margin: 0, fontSize: 13 }}>Zmiany zapisują się automatycznie po wyjściu z pola.</p>
        </section>

        <section id="haslo" className="card" aria-labelledby="u4" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 id="u4" className="h3">Hasło</h2>
          {zTymczasowego ? (
            <p className="wzh-uw" role="status">Masz hasło tymczasowe od administratora. Wpisz poniżej własne i kliknij „Zmień hasło”.</p>
          ) : (
            <div className="fl">
              <label htmlFor="u-pw0">Obecne hasło</label>
              <input id="u-pw0" className="in" type={pokazHaslo ? "text" : "password"} value={obecne} onChange={(e) => setObecne(e.target.value)} autoComplete="current-password" aria-describedby="u-pw0o" />
              <span id="u-pw0o" style={{ fontSize: 13, fontWeight: 400, color: "var(--tx3)" }}>Nie pamiętasz? Administrator może ustawić Ci hasło tymczasowe.</span>
            </div>
          )}
          <div className="fl">
            <label htmlFor="u-pw1">Nowe hasło</label>
            <div style={{ position: "relative" }}>
              <input ref={poleHasla} id="u-pw1" className="in" type={pokazHaslo ? "text" : "password"} value={h1} onChange={(e) => setH1(e.target.value)} autoComplete="new-password" aria-describedby="u-pwr" style={{ paddingRight: 84 }} />
              <button type="button" className="lk" onClick={() => setPokazHaslo((v) => !v)} style={{ position: "absolute", right: 12, top: 11, fontSize: 14 }}>{pokazHaslo ? "Ukryj" : "Pokaż"}</button>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6 }} role="img" aria-label={`Siła hasła: ${sila} z 4`}>
            {[0, 1, 2, 3].map((k) => <span key={k} className={`pw ${k < sila ? "on" : ""}`} />)}
          </div>
          <ul id="u-pwr" className="ustr">
            {reguly.map((r) => (
              <li key={r.l} style={{ display: "flex", alignItems: "center", gap: 6, color: r.ok ? "var(--tx)" : "var(--tx3)" }}>
                {r.ok ? <CircleCheck className="i ok" aria-hidden="true" /> : <Circle className="i" aria-hidden="true" />}{r.l}
              </li>
            ))}
          </ul>
          <div className="fl">
            <label htmlFor="u-pw2">Powtórz nowe hasło</label>
            <input id="u-pw2" className="in" type={pokazHaslo ? "text" : "password"} value={h2} onChange={(e) => setH2(e.target.value)} autoComplete="new-password" />
            {h2 !== "" ? (
              <span aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 400, color: zgodne ? "var(--ok)" : "var(--bad)" }}>
                {zgodne ? <Check className="i" aria-hidden="true" /> : <X className="i" aria-hidden="true" />}{zgodne ? "Hasła są zgodne." : "Hasła nie są zgodne."}
              </span>
            ) : null}
          </div>
          <div><PrzyciskAkcji faza={zmiana.faza} ikona={Check} gotowe="Zmieniono" disabled={!gotoweHaslo} onClick={zmienHaslo}>Zmień hasło</PrzyciskAkcji></div>
        </section>

        <section className="card" aria-labelledby="u2" style={{ padding: 24, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
            <h2 id="u2" className="h3">Powiadomienia</h2>
            <span className="ok" aria-live="polite" style={{ marginLeft: "auto", fontSize: 14 }}>{zapisanoPow}</span>
          </div>
          <Przelacznik wlaczony={push.wlaczone} onZmiana={przelaczPush} etykieta="Powiadomienia na tym urządzeniu" opis={opisPush} />
          <Przelacznik wlaczony={pow.ogloszenia} onZmiana={(v) => przelacz("ogloszenia", v)} etykieta="Nowe ogłoszenia" opis="Komunikaty administratora" gornaLinia />
          <Przelacznik wlaczony={pow.przypomnienia} onZmiana={(v) => przelacz("przypomnienia", v)} etykieta="Przypomnienia" opis="Przed meczem, w dniu meczu, po meczu i gdy kończy się depozyt" gornaLinia />
        </section>

        <section className="card" aria-labelledby="u3" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 id="u3" className="h3">Wygląd</h2>
          <div style={{ alignSelf: "flex-start", maxWidth: "100%" }}>
            <Segmenty<WyborMotywu> etykieta="Motyw" wartosc={wybor} onZmiana={ustaw} opcje={[{ id: "light", l: "Jasny" }, { id: "dark", l: "Ciemny" }, { id: "system", l: "Według systemu" }]} />
          </div>
          <Przelacznik wlaczony={tlo} onZmiana={przelaczTlo} etykieta="Grafika hali w tle" opis="Po wyłączeniu tło strony jest jednolite." gornaLinia />
        </section>

        <KartaInstalacji />

        {trybAdmina && mvp != null ? (
          <section className="card" aria-labelledby="u6" style={{ padding: 24, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
              <h2 id="u6" className="h3">Ustawienia grupy</h2>
              <span className="ok" aria-live="polite" style={{ marginLeft: "auto", fontSize: 14 }}>{zapisanoMvp}</span>
            </div>
            <Przelacznik wlaczony={mvp} onZmiana={przelaczMvp} etykieta="Głosowanie na MVP"
              opis="Dla wszystkich. Po wyłączeniu znikają głosowanie, powiadomienia i wyniki MVP. Oddane głosy zostają." />
          </section>
        ) : null}

        {!trybAdmina && kalendarz ? <KalendarzMeczow poczatkowy={kalendarz} /> : null}

        {trybAdmina ? null : <section className="card" aria-labelledby="u5" style={{ padding: 24, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 24px" }}>
          <div style={{ flex: "1 1 200px" }}>
            <h2 id="u5" className="h3">Mój depozyt</h2>
            <p className="mut" style={{ margin: "4px 0 0", fontSize: 14 }}>Wpłaty z góry na kolejne mecze. Doładowanie przyjmuje administrator.</p>
          </div>
          <div className="num" style={{ fontSize: 40, lineHeight: 1 }}>{zl(poczatkowe.depozyt)}</div>
          <PrzyciskOdRazu wariant="b2" ikona={Download} gotowe="Pobrano" onWykonaj={csv} disabled={!poczatkowe.mecze.length}>Moje statystyki (.csv)</PrzyciskOdRazu>
        </section>}

        {!trybAdmina && kawa ? <PostawKawe telefon={kawa.telefon} odbiorca={kawa.odbiorca} /> : null}
      </div>
    </>
  )
}
