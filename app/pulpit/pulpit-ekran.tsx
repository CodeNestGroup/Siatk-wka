"use client"

/**
 * Pulpit zawodnika — ekran (nowy wygląd)
 *
 * Co to jest: zakładka „Mecze” z prototypu: karta „Najbliższy mecz” (tytuł, data, odliczanie, hala
 * z linkiem do map, składka, liczba miejsc i kalendarz) z zapisem z boiska i skrótem do drużyn
 * oraz mecze w dwóch widokach: „Najbliższe” (domyślny: cztery najbliższe mecze na kartkach,
 * components/vm/kartki-meczow.tsx) i „Terminarz”
 * z zakładkami Kolejne / Rozegrane / Odwołane i wyborem okresu.
 * Eksportuje: PulpitEkran({ poczatkoweMecze, terazSerwera, poczatkowoOtwarty?, nieobecnosci?, poczatkoweOkresy?, glosyMvp? }),
 *   KartaNajblizszego (bilet najbliższego meczu).
 * Używany przez: app/pulpit/page.tsx (dane pierwszego widoku liczy serwer).
 * Uwagi:
 * - Zapis/wypis idzie do /api/mecze/[id]/zapis, który zwraca świeżą listę meczów — ekran nie
 *   zgaduje składu, tylko pokazuje to, co zapisała baza. Toast ma „Cofnij” (odwrotna operacja).
 * - Odliczanie liczy od czasu serwera (różnica zegarów), żeby źle ustawiony zegar w telefonie
 *   nie pokazywał bzdur. „Dziś/jutro” i zakresy terminarza liczone w strefie Europe/Warsaw.
 * - Co sekundę odświeża się tylko LicznikMeczu. Terminarz budzimy na najbliższy termin,
 *   a wypisy zamyka useMeczeZWypisami według wypisDoMs z bazy.
 * - Kliknięcie wiersza terminarza otwiera szczegóły meczu (components/vm/szczegoly-meczu.tsx);
 *   otwarty mecz jest w adresie jako ?mecz=<id>.
 * - Wybór widoku (Najbliższe / Terminarz) pamięta przeglądarka (localStorage KLUCZ_WIDOKU), jak motyw.
 * - „Zapłać” przy rozegranym, nieopłaconym meczu prowadzi do /finanse?zaplac=<id> (okno płatności). Jest tylko,
 *   gdy administrator podał dane do płatności (`platnosci`), bo inaczej okno nie daje nic zrobić.
 * - Karta najbliższego meczu zaczyna się od stanu zalogowanego („Grasz”, „Rezerwa R2”, „Nie grasz”), nie od tytułu.
 * - Nieobecność: „Zgłoś nieobecność” (czerwony tekst po prawej nad kartkami i terminarzem) otwiera okno z okresem (okno-nieobecnosci.tsx),
 *   „Nie będę” i „Cofnij nieobecność” usunięte (są „Wypisz się” / „Zapisz się”). Wszystko idzie do
 *   /api/mecze/nieobecnosc; toast „Cofnij” kasuje zgłoszenie i zapisuje z powrotem na mecze, z których
 *   zgłoszenie wypisało (wtedy na koniec listy — przy pełnym składzie na rezerwę). Bez migracji
 *   (`nieobecnosci` = false, z page.tsx) przyciski są ukryte.
 * - Zgłoszony okres („Nie ma Cię 27.12–14.01”) stoi nad meczami, dopóki nie minie. „Cofnij” przy nim usuwa okres i
 *   nieobecność na meczach w nim, ale nie zapisuje z powrotem — miejsca mogły już zająć inne osoby.
 * - Mecz w toku (od startu do końca z godzin meczu) zostaje na karcie jako „Trwa mecz” z odliczaniem do końca,
 *   skrótem do drużyn i bez zapisu — wcześniej znikał w chwili startu, czyli dokładnie wtedy, gdy ludzie
 *   na hali chcą zobaczyć drużyny. W terminarzu jest w „Kolejnych” z odznaką „Trwa”, do „Rozegranych” trafia po końcu.
 * - „Wymaga Twojej uwagi” (między kartą najbliższego meczu a terminarzem) pokazuje się tylko, gdy jest
 *   coś do zrobienia: głosowanie na MVP meczu, w którego składzie grał zalogowany — od końca meczu przez
 *   OKNO_MVP_DNI dni i tylko do oddania głosu (`glosyMvp` z page.tsx + onGlosMvp ze szczegółów).
 *   Samo głosowanie nie ma terminu (lib/mvp.ts), więc później jest dalej dostępne w szczegółach meczu.
 */
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, CalendarPlus, CalendarX, Check, ChevronDown, CircleAlert, Clock, CreditCard, Info, MapPin, Star, UserMinus, UserPlus, Users, Wallet } from "lucide-react"
import type { MeczPulpitu } from "@/lib/mecze"
import { useMeczeZWypisami } from "@/components/vm/use-mecze-z-wypisami"
import { KartkiMeczow, type Odznaka } from "@/components/vm/kartki-meczow"
import { SkladBoisko } from "@/components/vm/sklad-boisko"
import { SzczegolyMeczu } from "@/components/vm/szczegoly-meczu"
import { OknoNieobecnosci, plural } from "@/components/vm/okno-nieobecnosci"
import type { Okres } from "@/lib/okresy-nieobecnosci"
import { PotwierdzenieWypisu, miejscePrzepadlo, tracisMiejsce, zapisWiazacy } from "@/components/vm/potwierdzenie-wypisu"
import { drgnij, PrzyciskOdRazu, useAkcja } from "@/components/vm/przycisk-akcji"
import { TrescZapisano, klasaZapisu, slowoZapisu, useToast } from "@/components/vm/ui"
import { koniecWypisu, stanZapisu, GODZ_WYPISU, infoAwansPoTerminie, MON, MONG, WD, WDS, addDays, addM, dzienTyg, dzisWarszawa, fmtD, godziny, krotkieMiejsce, mapy, pad2, doKalendarza, tytulMeczu, zl } from "@/components/vm/mecz-format"

type Zakres = { id: "week" | "month" | "quarter" | "year"; n: string; s: string; d?: number; m?: number }
const ZAKRESY: Zakres[] = [
  { id: "week", n: "Tydzień", s: "tydzień", d: 7 },
  { id: "month", n: "Miesiąc", s: "miesiąc", m: 1 },
  { id: "quarter", n: "Kwartał", s: "kwartał", m: 3 },
  { id: "year", n: "Rok", s: "rok", m: 12 },
]
type Rodzaj = "next" | "past" | "cancel"
const okresTxt = (o: { od: string; do: string }) => (o.od === o.do ? fmtD(o.od) : `${fmtD(o.od)}–${fmtD(o.do)}`)
type Widok = "kartki" | "terminarz"
const WIDOKI: { id: Widok; l: string }[] = [{ id: "kartki", l: "Najbliższe" }, { id: "terminarz", l: "Terminarz" }]
/** Klucz localStorage z wybranym widokiem meczów — wygoda jednej przeglądarki, nie ustawienie konta. */
const KLUCZ_WIDOKU = "vm_widok_meczow"

export function PulpitEkran({ poczatkoweMecze, terazSerwera, poczatkowoOtwarty = null, nieobecnosci = false, poczatkoweOkresy = [], glosyMvp = [], platnosci = false }: { poczatkoweMecze: MeczPulpitu[]; terazSerwera: string; poczatkowoOtwarty?: string | null; nieobecnosci?: boolean; poczatkoweOkresy?: Okres[]; glosyMvp?: string[]; platnosci?: boolean }) {
  const toast = useToast()
  const [mojeGlosy, setMojeGlosy] = useState(() => new Set(glosyMvp))
  // Serwer i pierwszy render w przeglądarce muszą pokazać tę samą sekundę.
  const [teraz, setTeraz] = useState(() => Date.parse(terazSerwera))
  const [roznica, setRoznica] = useState(() => teraz - Date.now())
  const [daneMeczow, setMecze] = useMeczeZWypisami(poczatkoweMecze, roznica)

  function odswiezMecze(lista: MeczPulpitu[], czasSerwera?: string) {
    setMecze(lista)
    const terazMs = Date.now()
    const czas = czasSerwera ? Date.parse(czasSerwera) : terazMs + roznica
    setTeraz(czas)
    setRoznica(czas - terazMs)
  }

  const [trwa, setTrwa] = useState<string | null>(null)
  // Ptaszek „Zapisano” na klikniętym przycisku przez chwilę po udanym zapisie, wypisie i cofnięciu.
  const [zapisano, setZapisano] = useState<{ id: string; rezerwa: boolean; wypis: boolean } | null>(null)
  const zglaszanie = useAkcja()
  function pokazZapisano(id: string, rezerwa: boolean, wypis: boolean) {
    setZapisano({ id, rezerwa, wypis })
    drgnij()
    window.setTimeout(() => setZapisano((z) => (z?.id === id ? null : z)), 1800)
  }
  const [widok, setWidok] = useState<Widok>("kartki")
  // Dopiero po hydratacji: serwer nie zna localStorage, a inny pierwszy render dałby błąd niezgodności.
  useLayoutEffect(() => {
    try { if (localStorage.getItem(KLUCZ_WIDOKU) === "terminarz") setWidok("terminarz") } catch { /* tryb prywatny — zostają kartki */ }
  }, [])
  function zmienWidok(w: Widok) {
    setWidok(w)
    setZakresOtwarty(false)
    try { localStorage.setItem(KLUCZ_WIDOKU, w) } catch { /* tryb prywatny — wybór działa do odświeżenia */ }
  }
  // Przejście z kartek po dalsze mecze: domyślny miesiąc mógłby ich nie objąć, więc od razu szerszy okres.
  // Bez zapisu w localStorage — to jednorazowe zajrzenie, a nie zmiana ulubionego widoku.
  function pokazTerminarz() {
    setRodzaj("next")
    setZakres("year")
    setWidok("terminarz")
    window.setTimeout(() => document.getElementById("widok-terminarz")?.focus(), 0)
  }
  const [rodzaj, setRodzaj] = useState<Rodzaj>("next")
  const [zakres, setZakres] = useState<Zakres["id"]>("month")
  const [zakresOtwarty, setZakresOtwarty] = useState(false)
  const przyciskZakresu = useRef<HTMLButtonElement>(null)
  const [oknoNieob, setOknoNieob] = useState(false)
  const [okresy, setOkresy] = useState(poczatkoweOkresy)
  const [doWypisu, setDoWypisu] = useState<MeczPulpitu | null>(null)
  const [otwarty, setOtwarty] = useState<string | null>(() => (poczatkowoOtwarty && poczatkoweMecze.some((m) => m.id === poczatkowoOtwarty) ? poczatkowoOtwarty : null))

  // Otwarty mecz w adresie (?mecz=<id>): odświeżenie strony albo link z powiadomienia/wyszukiwarki
  // otwiera te same szczegóły. Otwarcie dokłada wpis do historii, a zamknięcie go zdejmuje: „Wstecz” (na iPhonie
  // przesunięcie od krawędzi) zamyka okno. Wcześniej wyrzucało z ekranu Mecze. Flaga jest w ref, bo router.refresh()
  // kasuje własne pola z history.state.
  const wpisOkna = useRef(false)
  useEffect(() => {
    const zAdresu = () => { wpisOkna.current = !!window.history.state?.vmOkno }
    const naWstecz = () => {
      zAdresu()
      setDoWypisu(null)
      setOtwarty(new URL(window.location.href).searchParams.get("mecz"))
    }
    zAdresu()
    window.addEventListener("popstate", naWstecz)
    return () => window.removeEventListener("popstate", naWstecz)
  }, [])
  function otworz(id: string | null) {
    if (!id && wpisOkna.current) { window.history.back(); return }
    const nowyWpis = !!id && !otwarty
    if (nowyWpis) wpisOkna.current = true
    setOtwarty(id)
    const url = new URL(window.location.href)
    if (id) url.searchParams.set("mecz", id)
    else url.searchParams.delete("mecz")
    window.history[nowyWpis ? "pushState" : "replaceState"]({ ...window.history.state, vmOkno: wpisOkna.current }, "", url.pathname + url.search + url.hash)
  }

  const { dzis: DZIS, mecze, czyPrzeszly, czyZakonczony, trwaTeraz, wToku, naKarcie, doGlosowania, termin } = useMemo(
    () => stanMeczow(daneMeczow, teraz, mojeGlosy),
    [daneMeczow, teraz, mojeGlosy],
  )

  useEffect(() => {
    // Po uśpieniu telefonu można minąć kilka terminów naraz.
    let zegar: number
    function sprawdz() {
      const czas = Date.now() + roznica
      if (czas >= termin) setTeraz(czas)
      else zegar = window.setTimeout(sprawdz, termin - czas)
    }
    function poPowrocie() {
      if (document.hidden) return
      window.clearTimeout(zegar)
      sprawdz()
    }
    sprawdz()
    document.addEventListener("visibilitychange", poPowrocie)
    return () => {
      window.clearTimeout(zegar)
      document.removeEventListener("visibilitychange", poPowrocie)
    }
  }, [termin, roznica])

  const otwartyMecz = otwarty ? mecze.find((m) => m.id === otwarty) ?? null : null

  function przelacz(m: MeczPulpitu) {
    if (tracisMiejsce(m) || zapisWiazacy(m)) setDoWypisu(m)
    else void zmienZapis(m)
  }

  async function zmienZapis(m: MeczPulpitu, cofanie = false) {
    if (trwa) return
    const wypis = m.moj !== null
    setTrwa(m.id)
    try {
      const r = await fetch(`/api/mecze/${m.id}/zapis`, { method: wypis ? "DELETE" : "POST" })
      const dane = (await r.json().catch(() => null)) as { blad?: string; mecze?: MeczPulpitu[]; teraz?: string; wynik?: { miejsce?: "sklad" | "rezerwa"; zDepozytu?: boolean; zwrot?: boolean } } | null
      if (!r.ok || !dane?.mecze) {
        toast("err", dane?.blad ?? "Nie udało się zapisać zmiany. Spróbuj ponownie.")
        if (r.status === 401) window.location.assign("/logowanie?dalej=/pulpit")
        return
      }
      odswiezMecze(dane.mecze, dane.teraz)
      const po = dane.mecze.find((x) => x.id === m.id)
      const kiedy = fmtD(m.data)
      pokazZapisano(m.id, dane.wynik?.miejsce === "rezerwa", wypis)
      if (cofanie) return
      // Po wypisie „Cofnij” to nowy zapis, na końcu kolejki. Obiecujemy je tylko wtedy, gdy miejsce wciąż czeka.
      const przepadlo = wypis && miejscePrzepadlo(m, po)
      // Zasada awansu po terminie jest w szczegółach meczu i na karcie w dniu meczu; w dymku była za długa.
      let tekst: string
      if (wypis) tekst = `Wypisano z meczu ${kiedy}.` + (dane.wynik?.zwrot ? " Składka wróciła do depozytu." : "")
      else if (dane.wynik?.miejsce === "rezerwa") tekst = `Jesteś na rezerwie R${(po?.rezerwa.findIndex((z) => z.ja) ?? -1) + 1} meczu ${kiedy}.`
      else tekst = `Zapisano na mecz ${kiedy}.` + (dane.wynik?.zDepozytu ? " Składkę pokrył depozyt." : "")
      toast(wypis ? "info" : "ok", tekst, po && !przepadlo && !stanZapisu(po).blokada ? { cofnij: () => void zmienZapis(po, true) } : undefined)
    } catch {
      toast("err", "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.")
    } finally {
      setTrwa(null)
    }
  }

  // Zgłoszenie (cofnij = false, z okresem) albo cofnięcie nieobecności; `zapisz` = mecze, na które wrócić z zapisem,
  // `zMeczami` = zdejmij nieobecność ze wszystkich meczów w cofanym okresie.
  async function nieobecnosc(ids: string[], cofnij: false | { zapisz: string[]; okres?: string; zMeczami?: boolean }, okres?: { od: string; do: string }, zostaja?: string[]) {
    if (trwa || (ids.length === 0 && !okres && !(cofnij && cofnij.okres))) return
    setTrwa(ids.length === 1 ? ids[0] : "nieobecnosc")
    if (!cofnij) zglaszanie.start()
    try {
      const r = await fetch("/api/mecze/nieobecnosc", {
        method: cofnij ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cofnij ? { mecze: ids, zapisz: cofnij.zapisz, okres: cofnij.okres, zMeczami: cofnij.zMeczami } : { mecze: ids, okres, zostaja }),
      })
      const dane = (await r.json().catch(() => null)) as { blad?: string; mecze?: MeczPulpitu[]; teraz?: string; wypisane?: string[]; dodane?: string[]; pominiete?: string[]; zwroty?: number; okresy?: Okres[]; nowyOkres?: string | null } | null
      if (!r.ok || !dane?.mecze) {
        toast("err", dane?.blad ?? "Nie udało się zapisać zmiany. Spróbuj ponownie.")
        if (r.status === 401) window.location.assign("/logowanie?dalej=/pulpit")
        if (!cofnij) await zglaszanie.blad()
        return
      }
      const pominiete = dane.pominiete ?? []
      // Najpierw potwierdzenie na przycisku, potem nowa lista — inaczej okno od razu pokazałoby „Brak meczów”.
      if (!cofnij) await (!okres && ids.every((id) => pominiete.includes(id)) ? zglaszanie.blad() : zglaszanie.potwierdz())
      odswiezMecze(dane.mecze, dane.teraz)
      if (dane.okresy) setOkresy(dane.okresy)
      const brak = pominiete.length ? ` ${pominiete.length} ${plural(pominiete.length, "meczu", "meczów", "meczów")} nie dało się już zmienić.` : ""
      if (cofnij) {
        // Zwolnione miejsce mógł już zająć ktoś z rezerwy, wtedy powrót jest na koniec kolejki.
        const naRezerwie = dane.mecze.filter((m) => cofnij.zapisz.includes(m.id) && m.moj === "rezerwa")
        const zapis = naRezerwie.length ? ` Na rezerwie: ${naRezerwie.map((m) => fmtD(m.data)).join(", ")}.` : cofnij.zapisz.length ? " Zapis na mecze został przywrócony." : ""
        toast("info", cofnij.zMeczami ? "Cofnięto nieobecność. Zapisz się na mecze, na których będziesz." : "Cofnięto zgłoszenie nieobecności." + zapis + brak)
        return
      }
      setOknoNieob(false)
      // `dodane` = mecze z okresu, które admin dodał przy otwartym oknie; „Cofnij” ma je też objąć.
      const zgloszone = ids.concat(dane.dodane ?? []).filter((id) => !pominiete.includes(id))
      const wypisane = dane.wypisane ?? []
      if (zgloszone.length === 0 && !okres) { toast("err", "Nie udało się zgłosić nieobecności — te mecze są już zamknięte."); return }
      const tekst = (okres ? `Zapisano nieobecność ${okresTxt(okres)}.` : zgloszone.length === 1 ? `Zgłoszono nieobecność ${fmtD(mecze.find((m) => m.id === zgloszone[0])?.data ?? "")}.` : `Zgłoszono nieobecność na ${zgloszone.length} meczach.`)
        + (wypisane.length ? ` Wypisano z ${wypisane.length} ${plural(wypisane.length, "meczu", "meczów", "meczów")}.` : "")
        + (dane.zwroty ? " Składka wróciła do depozytu." : "") + brak
      toast("ok", tekst, { cofnij: () => void nieobecnosc(zgloszone, { zapisz: wypisane, okres: dane.nowyOkres ?? undefined }) })
    } catch {
      toast("err", "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.")
      if (!cofnij) await zglaszanie.blad()
    } finally {
      zglaszanie.koniec()
      setTrwa(null)
    }
  }

  // ── Terminarz ──
  const zk = ZAKRESY.find((z) => z.id === zakres) ?? ZAKRESY[1]
  const wPrzod = (z: Zakres) => (z.d ? addDays(DZIS, z.d) : addM(DZIS, z.m ?? 1))
  const wTyl = (z: Zakres) => (z.d ? addDays(DZIS, -z.d) : addM(DZIS, -(z.m ?? 1)))
  const od = wTyl(zk)
  const doDnia = wPrzod(zk)
  const RODZAJE = useMemo(() => {
    const kolejne: MeczPulpitu[] = []
    const rozegrane: MeczPulpitu[] = []
    const odwolane: MeczPulpitu[] = []
    for (const m of mecze) {
      if (m.data < od || m.data > doDnia) continue
      if (m.odwolany) odwolane.push(m)
      else if (czyZakonczony(m)) {
        if (m.data <= DZIS) rozegrane.push(m)
      } else if (m.data >= DZIS) kolejne.push(m)
    }
    const poDacie = (a: MeczPulpitu, b: MeczPulpitu) => a.poczatekIso.localeCompare(b.poczatekIso)
    return [
      { id: "next", l: "Kolejne", e: "Brak meczów w wybranym okresie. Wybierz dłuższy zakres.", lista: kolejne.sort(poDacie) },
      { id: "past", l: "Rozegrane", e: "Brak rozegranych meczów w wybranym okresie.", lista: rozegrane.sort(poDacie).reverse() },
      { id: "cancel", l: "Odwołane", e: "Brak odwołanych meczów w wybranym okresie.", lista: odwolane.sort(poDacie) },
    ] as const
  }, [mecze, czyZakonczony, DZIS, od, doDnia])
  const biezacy = RODZAJE.find((x) => x.id === rodzaj) ?? RODZAJE[0]
  const lista = biezacy.lista
  const fmtR = (iso: string) => {
    const d = new Date(iso + "T12:00:00")
    return d.getDate() + " " + MON[d.getMonth()] + (iso.slice(0, 4) !== DZIS.slice(0, 4) ? " " + iso.slice(0, 4) : "")
  }
  const naglowekZakresu = { next: "Pokaż mecze z najbliższego", past: "Pokaż mecze z ostatniego", cancel: "Pokaż odwołane z ostatniego i najbliższego" }[rodzaj]
  const zakresAB = (z: Zakres) => (rodzaj === "next" ? [DZIS, wPrzod(z)] : rodzaj === "past" ? [wTyl(z), DZIS] : [wTyl(z), wPrzod(z)])

  const wiersz = (m: MeczPulpitu, i: number) => (
    <WierszTerminarza key={m.id} m={m} pierwszy={i === 0} przeszly={czyPrzeszly(m)} wToku={trwaTeraz(m)} trwa={trwa === m.id} ok={zapisano?.id === m.id ? zapisano : null} platnosci={platnosci} onPrzelacz={() => przelacz(m)} onOtworz={() => otworz(m.id)} />
  )
  const zglosNieobecnosc = nieobecnosci ? (
    <button type="button" className="nieob-lk" onClick={() => setOknoNieob(true)}>
      <CalendarX className="i" aria-hidden="true" />Zgłoś nieobecność
    </button>
  ) : null

  function zamknijZakres(wroc: boolean) {
    setZakresOtwarty(false)
    if (wroc) window.setTimeout(() => przyciskZakresu.current?.focus(), 0)
  }

  return (
    <>
      {naKarcie ? (
        <KartaNajblizszego
          onDruzyny={() => otworz(naKarcie.id)} wToku={naKarcie === wToku}
          m={naKarcie} teraz={teraz} roznica={roznica} dzis={DZIS} trwa={trwa === naKarcie.id} ok={zapisano?.id === naKarcie.id ? zapisano : null} onPrzelacz={() => przelacz(naKarcie)}
          onZapis={() => void zmienZapis(naKarcie)}
        />
      ) : <BrakNajblizszego />}

      {doGlosowania.length ? (
        <section className="card uwaga" aria-labelledby="uw">
          <h2 id="uw" className="h2" style={{ fontSize: 28 }}>Wymaga Twojej uwagi</h2>
          <ul style={{ listStyle: "none", margin: "20px 0 0", padding: 0, display: "grid", gap: 16 }}>
            {doGlosowania.map((m) => (
              <li key={m.id} style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                <span className="bw" style={{ width: 40, height: 40, borderRadius: "50%", display: "grid", placeItems: "center", flex: "none" }}>
                  <Star className="i" aria-hidden="true" />
                </span>
                <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>Głosowanie na MVP meczu</div>
                  <div className="mut3" style={{ fontSize: 14, marginTop: 2 }}>
                    {WD[dzienTyg(m.data)]} {fmtD(m.data)} · {krotkieMiejsce(m.miejsce)}. Głos można oddać na zawodnika ze składu.
                  </div>
                </div>
                <button type="button" className="b1" style={{ height: 40 }} onClick={() => otworz(m.id)} aria-label={`Zagłosuj na MVP meczu ${WD[dzienTyg(m.data)]} ${fmtD(m.data)}`}>
                  Zagłosuj<span className="bw" style={{ width: 32, height: 32 }}><Star className="i" aria-hidden="true" /></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section id="terminarz" className="card" aria-labelledby="km" style={{ marginTop: 40, padding: 0, overflow: "hidden" }}>
        <div className={`tmh ${widok === "kartki" ? "bez-kreski" : ""}`}>
          <div className="tmh-gora">
            <h2 id="km" className="h2" style={{ fontSize: 28 }}>{widok === "kartki" ? "Najbliższe mecze" : "Terminarz"}</h2>
            <div className="seg" role="group" aria-label="Widok meczów">
              {WIDOKI.map((x) => (
                <button key={x.id} id={`widok-${x.id}`} type="button" className={`sg ${x.id === widok ? "on" : ""}`} aria-pressed={x.id === widok} onClick={() => zmienWidok(x.id)}>{x.l}</button>
              ))}
            </div>
          </div>
          {widok === "terminarz" ? <div className="tbar">
            <div role="tablist" aria-label="Rodzaj meczów" className="ttabs">
              {RODZAJE.map((x) => (
                <button key={x.id} type="button" role="tab" aria-selected={x.id === rodzaj} className={`ttab ${x.id === rodzaj ? "on" : ""}`} onClick={() => setRodzaj(x.id)}>
                  {x.l}<span className="sgn">{x.lista.length}</span>
                </button>
              ))}
            </div>
            {zglosNieobecnosc}
          </div> : <div className="tbar">
            {zglosNieobecnosc}
          </div>}
          {okresy.map((o) => (
            <p key={o.id} className="nieob-okr">
              <CalendarX className="i" aria-hidden="true" />
              <span>Nie ma Cię <b>{okresTxt(o)}</b></span>
              <button type="button" className="lk" disabled={!!trwa} aria-label={`Cofnij nieobecność ${okresTxt(o)}`} onClick={() => void nieobecnosc([], { zapisz: [], okres: o.id, zMeczami: true })}>Cofnij</button>
            </p>
          ))}
        </div>
        {widok === "kartki" ? (
          <KartkiMeczow
            mecze={mecze} dzis={DZIS} zakonczony={czyZakonczony} odznaka={(m) => odznakaMeczu(m, czyPrzeszly(m), trwaTeraz(m))}
            akcja={(m) => <AkcjaMeczu m={m} przeszly={czyPrzeszly(m)} trwa={trwa === m.id} ok={zapisano?.id === m.id ? zapisano : null} platnosci={platnosci} onPrzelacz={() => przelacz(m)} />}
            onOtworz={otworz} onTerminarz={pokazTerminarz}
          />
        ) : <div className="tsc" style={{ minHeight: zakresOtwarty ? 300 : undefined }}>
          <div role="table" aria-label="Terminarz meczów">
            <div role="row" className="tmr tmhd">
              <span role="columnheader" className="thd">
                <button
                  ref={przyciskZakresu}
                  type="button"
                  className="rsel"
                  aria-haspopup="true"
                  aria-expanded={zakresOtwarty}
                  aria-label={`Okres: ${zk.s}. Zmień okres`}
                  onClick={() => setZakresOtwarty((v) => !v)}
                >
                  Data<span className="rsv">· {zk.s}</span>
                  <ChevronDown className="i" aria-hidden="true" />
                </button>
                {zakresOtwarty ? (
                  <>
                    <button type="button" className="rngc" tabIndex={-1} aria-label="Zamknij wybór okresu" onClick={() => zamknijZakres(false)} />
                    <div className="rpop" role="group" aria-label={naglowekZakresu} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); zamknijZakres(true) } }}>
                      <p className="rpoh">{naglowekZakresu}</p>
                      {ZAKRESY.map((z, i) => {
                        const [a, b] = zakresAB(z)
                        return (
                          <button
                            key={z.id}
                            type="button"
                            className={`rpi ${z.id === zakres ? "on" : ""}`}
                            aria-pressed={z.id === zakres}
                            autoFocus={z.id === zakres || (i === 0 && !ZAKRESY.some((q) => q.id === zakres))}
                            onClick={() => { setZakres(z.id); zamknijZakres(true) }}
                          >
                            <span className="rpl">{z.n}</span>
                            <span className="rpd">{fmtR(a)} – {fmtR(b)}</span>
                            {z.id === zakres ? <Check className="i" aria-hidden="true" /> : null}
                          </button>
                        )
                      })}
                    </div>
                  </>
                ) : null}
              </span>
              <span role="columnheader">Tytuł</span>
              <span role="columnheader">Status</span>
              <span role="columnheader">Zapis</span>
            </div>
            {lista.map(wiersz)}
            {lista.length === 0 ? <p className="mut3" style={{ margin: 0, padding: "20px 24px" }}>{biezacy.e}</p> : null}
          </div>
        </div>}
      </section>

      {otwartyMecz ? (
        <SzczegolyMeczu
          mecz={otwartyMecz}
          najblizszy={otwartyMecz.id === naKarcie?.id}
          przeszly={czyPrzeszly(otwartyMecz)}
          wToku={trwaTeraz(otwartyMecz)}
          trwa={trwa === otwartyMecz.id}
          ok={zapisano?.id === otwartyMecz.id ? zapisano : null}
          platnosci={platnosci}
          onPrzelacz={() => przelacz(otwartyMecz)}
          onGlosMvp={() => setMojeGlosy((s) => new Set(s).add(otwartyMecz.id))}
          onZamknij={() => otworz(null)}
        />
      ) : null}

      <PotwierdzenieWypisu mecz={doWypisu} onWypisz={(m) => void zmienZapis(m)} onZamknij={() => setDoWypisu(null)} />
      <OknoNieobecnosci otwarte={oknoNieob} mecze={mecze} dzis={DZIS} teraz={teraz} faza={zglaszanie.faza} onZglos={(ids, okres, zostaja) => void nieobecnosc(ids, false, okres, zostaja)} onZamknij={() => setOknoNieob(false)} />
    </>
  )
}

/** Przez tyle dni od końca meczu pulpit przypomina o głosowaniu MVP. */
const OKNO_MVP_DNI = 3

// O północy UTC w Warszawie jest 01:00 albo 02:00. Sprawdzamy przesunięcie
// dla nowej daty, bo dzień zmiany czasu może mieć 23 lub 25 godzin.
function polnocWarszawa(dzis: string) {
  const utc = Date.parse(addDays(dzis, 1) + "T00:00:00Z")
  const godzina = new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", hour: "2-digit", hourCycle: "h23" })
  return utc - Number(godzina.format(utc)) * 3600000
}

/** Moment końca meczu: start z poczatekIso + długość z godzin (domyślnie 19:00–21:00, jak w lib/mvp.ts). */
function koniecMeczuMs(m: MeczPulpitu) {
  const min = (g: string | null, dom: string) => {
    const [h, mi] = (g ?? dom).split(":").map(Number)
    return h * 60 + mi
  }
  let dl = min(m.koniec, "21:00") - min(m.start, "19:00")
  if (dl <= 0) dl += 24 * 60 // mecz po północy
  return new Date(m.poczatekIso).getTime() + dl * 60_000
}

// Terminarz, kartki i szczegóły korzystają z tych samych granic czasu.
function stanMeczow(dane: MeczPulpitu[], teraz: number, mojeGlosy: Set<string>) {
  const dzis = dzisWarszawa(teraz)
  let termin = polnocWarszawa(dzis)
  const rozpoczete = new Set<string>()
  const zakonczone = new Set<string>()
  const doGlosowania: MeczPulpitu[] = []
  const mecze = dane.map((m) => {
    const start = Date.parse(m.poczatekIso)
    const koniec = koniecMeczuMs(m)
    if (start > teraz) termin = Math.min(termin, start)
    else rozpoczete.add(m.id)
    if (koniec > teraz) termin = Math.min(termin, koniec)
    else {
      zakonczone.add(m.id)
      const wygasa = koniec + OKNO_MVP_DNI * 864e5
      if (!m.odwolany && m.moj === "sklad" && !mojeGlosy.has(m.id) && teraz < wygasa) {
        doGlosowania.push(m)
        termin = Math.min(termin, wygasa)
      }
    }
    // Także otwarte okno nieobecności musi przestać proponować rozpoczęty mecz.
    return !m.rozpoczety && start <= teraz ? { ...m, rozpoczety: true } : m
  })
  doGlosowania.sort((a, b) => b.poczatekIso.localeCompare(a.poczatekIso))
  const czyPrzeszly = (m: MeczPulpitu) => rozpoczete.has(m.id)
  const czyZakonczony = (m: MeczPulpitu) => zakonczone.has(m.id)
  const trwaTeraz = (m: MeczPulpitu) => czyPrzeszly(m) && !czyZakonczony(m)
  const wToku = mecze.find((m) => !m.odwolany && trwaTeraz(m))
  const naKarcie = wToku ?? mecze.find((m) => !m.odwolany && !czyPrzeszly(m))
  return { dzis, mecze, czyPrzeszly, czyZakonczony, trwaTeraz, wToku, naKarcie, doGlosowania, termin }
}

function LicznikMeczu({ cel, teraz, roznica, wToku }: { cel: number; teraz: number; roznica: number; wToku: boolean }) {
  const [czas, setCzas] = useState(teraz)
  useEffect(() => {
    const odswiez = () => setCzas(Date.now() + roznica)
    odswiez()
    const zegar = window.setInterval(odswiez, 1000)
    return () => window.clearInterval(zegar)
  }, [roznica])

  const zostalo = Math.max(0, cel - czas)
  // Dni osobno — „67 godz.” było nieczytelne przy meczu za kilka dni.
  const dni = Math.floor(zostalo / 86400000)
  const h = Math.floor((zostalo % 86400000) / 3600000)
  const min = Math.floor((zostalo % 3600000) / 60000)
  const s = Math.floor((zostalo % 60000) / 1000)
  return (
    <div className="tkcd" role="timer" aria-live="off">
      <span>{wToku ? "Do końca" : "Do meczu"}</span>
      {dni > 0 && <span><span className="num">{dni}</span> {dni === 1 ? "dzień" : "dni"}</span>}
      {zostalo >= 3600000 && <span><span className="num">{h}</span> godz.</span>}
      {dni === 0 && zostalo >= 60000 && <span><span className="num">{pad2(min)}</span> min</span>}
      {zostalo < 3600000 && <span><span className="num">{pad2(s)}</span> s</span>}
    </div>
  )
}

export function KartaNajblizszego({ m, teraz, roznica, dzis, trwa, ok, onPrzelacz, onZapis = onPrzelacz, onDruzyny, wToku }: { /** Zapis z okna wolnego miejsca: ono już zapytało, więc bez drugiego potwierdzenia. */ onZapis?: () => void; onDruzyny: () => void; wToku: boolean; m: MeczPulpitu; teraz: number; roznica: number; dzis: string; trwa: boolean; ok: { rezerwa: boolean; wypis?: boolean } | null; onPrzelacz: () => void }) {
  const licznik = useRef<HTMLElement>(null)
  const poprzedni = useRef(m)
  useLayoutEffect(() => {
    const stary = poprzedni.current
    poprzedni.current = m
    if (stary.id !== m.id || stary.sklad.length === m.sklad.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    licznik.current?.animate?.([{ transform: "scale(.8)", opacity: .5 }, { transform: "scale(1.2)" }, { transform: "none" }], { duration: 340 })
  }, [m])
  const d = new Date(m.data + "T12:00:00")
  const dataDluga = WD[d.getDay()] + ", " + d.getDate() + " " + MONG[d.getMonth()]
  const przedrostek = m.data === dzis ? "Dziś, " : m.data === addDays(dzis, 1) ? "Jutro, " : ""
  const data = przedrostek ? przedrostek + dataDluga.charAt(0).toLowerCase() + dataDluga.slice(1).replace(",", "") : dataDluga
  const moj = m.moj !== null
  const { blokada, tekst: tglTxt } = stanZapisu(m)
  const czas = godziny(m)
  const [stan, klasaStanu, IkonaStanu] = m.moj === "sklad" ? ["Grasz", "gra", Check] as const
    : m.moj === "rezerwa" ? [`Rezerwa R${m.rezerwa.findIndex((z) => z.ja) + 1}`, "rez", Clock] as const
    : [m.nieobecny ? "Nieobecność" : "Nie grasz", "", null] as const

  return (
    <section id="najblizszy" className="hcard bilet" aria-labelledby="nm">
      <div className="tkc">
        <div className="tk">
          <p className="tkl">{wToku ? "Trwa mecz" : "Najbliższy mecz"}</p>
          <h2 id="nm" className={`tkh tk-stan ${klasaStanu}`}>{IkonaStanu ? <IkonaStanu aria-hidden="true" /> : null}{stan}</h2>
          {m.tytul ? <p className="tk-tyt">{m.tytul}</p> : null}
          <p className="tk-termin">
            <time dateTime={m.data}>{data}</time>
            {czas && <time dateTime={m.poczatekIso}>{czas}</time>}
          </p>
          {/* Termin wypisu dopiero w dniu meczu (prośba Mateusza) — kilka dni wcześniej to szum.
              Zamknięte wypisy pokazujemy zawsze: przy meczu po północy termin mija dzień wcześniej. */}
          {!wToku && (m.data === dzis || m.wypisZamkniety) ? (
            <p className="mut3 tk-info tk-wyp">
              <Info className="i" aria-hidden="true" />
              {!m.wypisZamkniety
                ? `Wypisanie ze składu możliwe do ${koniecWypisu(m.wypisDoMs)} (${GODZ_WYPISU} godz. przed meczem).`
                : "Wypisy ze składu zamknięte. Zapis i wypis z rezerwy do rozpoczęcia meczu."}
              {m.moj === "rezerwa" ? ` ${infoAwansPoTerminie(m.skladka)}` : null}
            </p>
          ) : null}
          {/* Bez „Zobacz drużyny” (decyzja Mateusza). Przed meczem drużyny są w szczegółach meczu
              (klik w Terminarzu), w trakcie — przycisk „Drużyny i skład” niżej. */}
          <LicznikMeczu cel={wToku ? koniecMeczuMs(m) : Date.parse(m.poczatekIso)} teraz={teraz} roznica={roznica} wToku={wToku} />
        </div>
        <dl className="tk-dane">
          <div>
            <dt><MapPin className="i" aria-hidden="true" />Miejsce</dt>
            <dd className="num">
              <a className="hdla" href={mapy(m.miejsce)} target="_blank" rel="noopener noreferrer" title={m.miejsce} aria-label={`${m.miejsce}. Otwiera Mapy Google w nowej karcie.`}>
                <span>{krotkieMiejsce(m.miejsce)}</span><ArrowUpRight className="i" aria-hidden="true" />
              </a>
            </dd>
          </div>
          <div>
            <dt><Wallet className="i" aria-hidden="true" />Składka</dt>
            <dd className="num">{zl(m.skladka)} <span>zł</span></dd>
          </div>
          <div>
            <dt><Users className="i" aria-hidden="true" />Zapisani</dt>
            <dd className="num"><b ref={licznik} style={{ display: "inline-block", fontWeight: "inherit" }}>{m.sklad.length}</b><span> / {m.pojemnosc}</span></dd>
          </div>
        </dl>
        <div className="tkb">
          {wToku ? (
            <div className="hact">
              <button type="button" className="b2" onClick={onDruzyny} aria-haspopup="dialog">
                <Users className="i" aria-hidden="true" /><span>{m.sklad.some((o) => o.druzyna) ? "Drużyny i skład" : "Skład meczu"}</span>
              </button>
            </div>
          ) : <div className="hact">
            <button type="button" className={`tgl ${ok ? klasaZapisu(ok) : moj ? "tgl-out" : "tgl-in"}`} onClick={onPrzelacz} disabled={trwa || !!ok || blokada} aria-live="polite">
              {ok ? <TrescZapisano zapis={ok} /> : <>
                {moj ? <UserMinus className="i i18" aria-hidden="true" /> : <UserPlus className="i i18" aria-hidden="true" />}
                <span>{trwa ? "Zapisywanie…" : tglTxt}</span>
              </>}
            </button>
            <PrzyciskOdRazu wariant="b2" ikona={CalendarPlus} gotowe="Otwarto" title="Dodaj do kalendarza" aria-label="Dodaj do kalendarza" onWykonaj={() => doKalendarza(m)}>Do kalendarza</PrzyciskOdRazu>
          </div>}
        </div>
      </div>
      <SkladBoisko mecz={m} trwa={trwa || wToku} onZapis={onZapis} />
    </section>
  )
}

function BrakNajblizszego() {
  return (
    <section className="hcard" aria-labelledby="nm" style={{ padding: "40px 48px" }}>
      <div className="tk" style={{ gap: 0 }}>
        <p className="tkl">Najbliższy mecz</p>
        <h2 id="nm" className="tkh">Brak zaplanowanych meczów</h2>
        <p className="mut" style={{ margin: "12px 0 0" }}>Gdy administrator doda kolejny termin, pojawi się tutaj razem ze składem.</p>
      </div>
    </section>
  )
}

/** Status zalogowanego przy meczu — wspólny dla terminarza i kartek. */
function odznakaMeczu(m: MeczPulpitu, przeszly: boolean, wToku: boolean): Odznaka {
  const wSkladzie = m.sklad.find((z) => z.ja)
  if (m.odwolany) return ["Odwołany", "bd-off", null]
  if (wToku) return ["Trwa", "bd-in bd-trwa", null]
  if (przeszly) return !wSkladzie ? ["Nieobecność", "bd-abs", null] : wSkladzie.zaplacone || m.skladka <= 0 ? ["Opłacone", "bd-paid", "ok"] : wSkladzie.wyslane ? ["Wpłata wysłana", "bd-sent", null] : ["Do zapłaty", "bd-due", "alert"]
  if (m.moj === "sklad") return ["Zapisany", "bd-in", "ok"]
  if (m.moj === "rezerwa") return ["Rezerwa R" + (m.rezerwa.findIndex((z) => z.ja) + 1), "bd-res", null]
  if (m.nieobecny) return ["Nieobecność", "bd-abs", null]
  return ["Niezapisany", "bd-none", null]
}

/** Zapis / wypis / płatność przy meczu — wspólne dla terminarza i kartek. */
function AkcjaMeczu({ m, przeszly, trwa, ok, platnosci, onPrzelacz }: { platnosci: boolean; m: MeczPulpitu; przeszly: boolean; trwa: boolean; ok: { rezerwa: boolean; wypis?: boolean } | null; onPrzelacz: () => void }) {
  const moj = m.moj !== null
  const wSkladzie = m.sklad.find((z) => z.ja)
  const mozna = !m.odwolany && !przeszly && !m.rozliczony
  const doZaplaty = platnosci && !m.odwolany && przeszly && !!wSkladzie && !wSkladzie.zaplacone && !wSkladzie.wyslane && m.skladka > 0
  const { blokada, tekst: tglTxt } = stanZapisu(m)
  const dl = WD[dzienTyg(m.data)] + " " + fmtD(m.data)
  return mozna ? (
      <button type="button" className={`tgl sm ${ok ? klasaZapisu(ok) : moj ? "tgl-out" : "tgl-in"}`} onClick={onPrzelacz} disabled={trwa || !!ok || blokada} aria-label={ok ? `${slowoZapisu(ok)}: ${dl}` : `${tglTxt}: ${dl}`}>
        {ok ? <TrescZapisano zapis={ok} /> : trwa ? "…" : tglTxt}
      </button>
    ) : doZaplaty ? (
      <Link href={`/finanse?zaplac=${m.id}`} className="b1" style={{ height: 40 }} aria-label={`Zapłać za mecz ${dl}`}>
        Zapłać<span className="bw" style={{ width: 32, height: 32 }}><CreditCard className="i" aria-hidden="true" /></span>
      </Link>
    ) : m.odwolany ? (
      <button type="button" className="tgl sm dis" disabled aria-label="Mecz odwołany, zapis jest niedostępny"><span>Zapisz się</span></button>
    ) : null
}

function WierszTerminarza({ m, pierwszy, przeszly, wToku, trwa, ok, platnosci, onPrzelacz, onOtworz }: { platnosci: boolean; m: MeczPulpitu; pierwszy: boolean; przeszly: boolean; wToku: boolean; trwa: boolean; ok: { rezerwa: boolean; wypis?: boolean } | null; onPrzelacz: () => void; onOtworz: () => void }) {
  const w = dzienTyg(m.data)
  const d = new Date(m.data + "T12:00:00")
  const odznaka = odznakaMeczu(m, przeszly, wToku)
  const dl = WD[w] + " " + fmtD(m.data)

  return (
    <div role="row" className={`tmr ${m.odwolany ? "cx" : "rowc"}`} style={{ position: "relative", borderTop: pierwszy ? "0" : "1px solid var(--ln)" }}>
      <span role="cell" className="tmd">
        {/* Cały wiersz otwiera szczegóły; przycisk zapisu (.za) leży nad nim (z-index 2). */}
        <button type="button" className="tmo" onClick={onOtworz} aria-label={`Szczegóły meczu: ${m.tytul ? m.tytul + ", " : ""}${dl}${godziny(m) ? ", " + godziny(m) : ""}`} />
        <span className="tmdn">{d.getDate()}</span>
        <span className="tmdw">{WDS[w]}<br />{MON[d.getMonth()]}</span>
      </span>
      <span role="cell" style={{ minWidth: 0 }}>
        <span className={`ell tmt ${m.tytul ? "" : "auto"}`}>{tytulMeczu(m)}</span>
        <span className="ell mut3" style={{ fontSize: 13 }}>{godziny(m)}</span>
      </span>
      <span role="cell">
        <span className={`bd ${odznaka[1]}`}>
          {odznaka[2] === "ok" ? <Check className="i" aria-hidden="true" /> : odznaka[2] === "alert" ? <CircleAlert className="i" aria-hidden="true" /> : null}
          {odznaka[0]}
        </span>
      </span>
      <span role="cell" className="za">
        <AkcjaMeczu m={m} przeszly={przeszly} trwa={trwa} ok={ok} platnosci={platnosci} onPrzelacz={onPrzelacz} />
      </span>
    </div>
  )
}
