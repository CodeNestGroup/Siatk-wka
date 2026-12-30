"use client"

/**
 * Ogłoszenia — ekran (nowy wygląd)
 *
 * Co to jest: zakładka „Ogłoszenia” z prototypu (Main.dc.html, widok „ogl”): rozwijany filtr kategorii,
 * lista ogłoszeń (przypięte, „Nowe”, liczba komentarzy) i szczegóły wybranego ogłoszenia z tablicą
 * korkową, blokiem „Zapisy” na powiązany mecz i komentarzami.
 * Eksportuje: OgloszeniaEkran({ poczatkowe, poczatkowoWybrane, terazSerwera, admin? }).
 * Używany przez: app/ogloszenia/page.tsx.
 * Uwagi:
 * - Ogłoszenie widoczne na ekranie przez ~1,2 s zostaje oznaczone jako przeczytane (jak w prototypie) przez
 *   /api/ogloszenia/[id]/przeczytane; potem router.refresh() odświeża licznik przy zakładce.
 * - Blok „Zapisy” jest tylko przy ogłoszeniu powiązanym z meczem, który jeszcze się nie zaczął
 *   i nie jest odwołany. Zapis/wypis idzie tym samym API co na pulpicie (/api/mecze/[id]/zapis).
 * - Wybrane ogłoszenie jest w adresie jako ?o=<id>, żeby dało się podać link do ogłoszenia.
 * - Daty formatujemy w strefie Europe/Warsaw, żeby serwer i przeglądarka pokazały to samo.
 * - Na wąskim ekranie widać albo listę, albo treść (`tresc` → data-widok, resztę robi CSS). Otwarcie dodaje wpis
 *   do historii, więc „wstecz” telefonu wraca do listy, a nie wychodzi z Ogłoszeń.
 * - Kropka w kolorze kategorii (lista, filtr, szczegóły); ogłoszenie o odwołanym spotkaniu ma czerwony
 *   podpis „Spotkanie odwołane: pn 14.12” (meczOdwolany).
 * - Ankiet z prototypu nie ma — baza nie ma na nie tabel (dojdą z panelem admina).
 * - Pod własnym komentarzem są ikonki (bez napisów) „Edytuj” (pole w miejscu treści, Enter zapisuje, Esc anuluje) i „Usuń”
 *   (z potwierdzeniem w tym samym wierszu) → /api/ogloszenia/[id]/komentarze/[kid], który zwraca świeżą listę.
 *   Admin ma „Usuń” także pod cudzymi komentarzami (moderacja), „Edytuj” tylko pod swoimi.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { CalendarX, ChevronLeft, ChevronRight, Pencil, Pin, Send, Trash2 } from "lucide-react"
import type { Komentarz, KodKategorii, Ogloszenia, Ogloszenie } from "@/lib/ogloszenia"
import { odmiana } from "@/lib/odmiana"
import type { MeczPulpitu } from "@/lib/mecze"
import { useMeczeZWypisami } from "@/components/vm/use-mecze-z-wypisami"
import { PotwierdzenieWypisu, miejscePrzepadlo, tracisMiejsce, zapisWiazacy } from "@/components/vm/potwierdzenie-wypisu"
import { drgnij, PrzyciskAkcji, useAkcja } from "@/components/vm/przycisk-akcji"
import { Awatar, TrescZapisano, klasaZapisu, useToast } from "@/components/vm/ui"
import { stanZapisu, MONG, WD, WDS, fmtD, godziny, zl } from "@/components/vm/mecz-format"
import { TekstZLinkami } from "@/components/vm/tekst-z-linkami"
import { useSwiezeDane } from "@/components/vm/use-swieze-dane"

const KOLOR: Record<KodKategorii, string> = { imp: "#EF4444", gen: "var(--ink)", cancel: "#8F99C6", inv: "#F59E0B" }
const ETYKIETA_FILTRA: Partial<Record<KodKategorii, string>> = { imp: "Ważne", cancel: "Odwołane", inv: "Zaproszenia" }
const NA_KARTCE: Record<KodKategorii, string> = { imp: "WAŻNE", gen: "OGÓLNE", cancel: "ODWOŁANE", inv: "ZAPROSZENIE" }
// Kropka w kolorze kategorii przy każdym ogłoszeniu i w filtrze (prośba Mateusza: jak w panelu admina).
const Kropka = ({ kod }: { kod: KodKategorii }) => <span className="ofld" style={{ background: KOLOR[kod] }} aria-hidden="true" />
const lKom = (n: number) => n + " " + odmiana(n, "komentarz", "komentarze", "komentarzy")

// ── Daty w strefie Europe/Warsaw ──
const czesciDaty = new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
function wWarszawie(iso: string) {
  const c = Object.fromEntries(czesciDaty.formatToParts(new Date(iso)).map((p) => [p.type, p.value]))
  return { r: Number(c.year), m: Number(c.month), d: Number(c.day), g: `${c.hour}:${c.minute}` }
}
// „2 grudnia, 21:14” (rok tylko, gdy inny niż bieżący)
const kiedyOgl = (iso: string, rokTeraz: number) => { const x = wWarszawie(iso); return `${x.d} ${MONG[x.m - 1]}${x.r !== rokTeraz ? " " + x.r : ""}, ${x.g}` }
// „3.12, 08:12”
const kiedyKom = (iso: string, rokTeraz: number) => { const x = wWarszawie(iso); return `${x.d}.${String(x.m).padStart(2, "0")}${x.r !== rokTeraz ? "." + x.r : ""}, ${x.g}` }

// Zawijanie tytułu na kartce tablicy: maks. n linii po max znaków, nadmiar kończy wielokropek.
function zawin(t: string, max: number, n: number) {
  const out: string[] = []
  let cur = ""
  t.split(" ").forEach((w) => { if (!cur) cur = w; else if ((cur + " " + w).length <= max) cur += " " + w; else { out.push(cur); cur = w } })
  if (cur) out.push(cur)
  if (out.length > n) { out.length = n; out[n - 1] = out[n - 1].replace(/[,.:;]$/, "").slice(0, max - 1) + "…" }
  return out
}

// Tablica ogłoszeń 3D w tym samym rzucie co boisko; przednia kartka pokazuje wybrane ogłoszenie.
const BRD = (() => {
  const r1 = (n: number) => Math.round(n * 10) / 10
  const S = 16, X0 = 22, Y0 = 170
  const p = (x: number, y: number, z: number) => [X0 + (x - y) * 0.866 * S, Y0 + (x + y) * 0.5 * S - z * S]
  const q = (x: number, y: number, z: number) => { const v = p(x, y, z); return r1(v[0]) + " " + r1(v[1]) }
  const pg = (a: number[][]) => "M" + a.map((v) => q(v[0], v[1], v[2])).join("L") + "Z"
  const fy = (x0: number, x1: number, z0: number, z1: number, y: number) => pg([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]])
  const fx = (y0: number, y1: number, z0: number, z1: number, x: number) => pg([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]])
  const fz = (x0: number, x1: number, y0: number, y1: number, z: number) => pg([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]])
  const sg = (x0: number, x1: number, z: number, y: number) => "M" + q(x0, y, z) + "L" + q(x1, y, z)
  const tm = (x: number, z: number, y: number) => { const v = p(x, y, z); return "matrix(0.866 0.5 0 1 " + r1(v[0]) + " " + r1(v[1]) + ")" }
  const W = 13, T = 0.5, Z0 = 2.3, Z1 = 9.8, F = 0.5, N = 0.06
  const foot = (a: number, b: number) => fz(a, b, -0.9, 0.8, 0.28) + fy(a, b, 0, 0.28, 0.8) + fx(-0.9, 0.8, 0, 0.28, b)
  const piny = [[4.2, 8.72], [9.8, 9], [10.25, 5.3], [3.2, 3.92]].map((c) => { const v = p(c[0], N, c[1]); return { x: r1(v[0]), y: r1(v[1]) } })
  return {
    sh: pg([[-0.3, -1.1, 0], [W + 0.3, -1.1, 0], [W + 0.3, 1.1, 0], [-0.3, 1.1, 0]]),
    // Stopy osobno od nóg: w jednej ścieżce nałożone kształty się znosiły i zostawała jasna dziura.
    feet: foot(0.6, 2.4) + foot(W - 2.4, W - 0.6),
    legs: fy(1.2, 1.8, 0.28, Z0, 0) + fy(W - 1.8, W - 1.2, 0.28, Z0, 0),
    legsR: fx(-T, 0, 0.28, Z0, 1.8) + fx(-T, 0, 0.28, Z0, W - 1.2),
    side: fx(-T, 0, Z0, Z1, W), top: fz(0, W, -T, 0, Z1), frame: fy(0, W, Z0, Z1, 0), cork: fy(F, W - F, Z0 + F, Z1 - F, 0.02),
    n1: fy(1.3, 7.1, 4.4, 8.9, N), n1s: fy(1.3, 7.1, 8.5, 8.9, N),
    t: [tm(1.75, 7.75, N), tm(1.75, 6.95, N), tm(1.75, 6.2, N), tm(1.75, 5.45, N), tm(1.75, 4.75, N)],
    n2: fy(7.7, 11.9, 6.1, 9.2, N), n2l: sg(8.2, 11.3, 8.15, N) + sg(8.2, 10.6, 7.45, N) + sg(8.2, 11, 6.75, N),
    n3: fy(8.3, 12.2, 3.1, 5.5, N), n3l: sg(8.8, 11.6, 4.65, N) + sg(8.8, 10.8, 3.95, N),
    n4: fy(1.4, 5, 2.95, 4.1, N), n4l: sg(1.9, 4.4, 3.55, N),
    piny,
  }
})()

function Tablica({ a, klasa }: { a: Ogloszenie; klasa: string }) {
  const linie = zawin(a.tytul, 13, 3)
  const [imie, nazwisko] = a.autor.split(" ")
  const podpis = imie + (nazwisko ? " " + nazwisko.charAt(0) + "." : "")
  const naKartce = a.kategoria.kod === "gen" && a.kategoria.nazwa !== "Ogólne" ? a.kategoria.nazwa.toUpperCase() : NA_KARTCE[a.kategoria.kod]
  const [p1, p2, p3, p4] = BRD.piny
  return (
    <figure className={`obrd ${klasa}`} aria-hidden="true">
      <svg viewBox="0 0 232 292">
        <path d={BRD.sh} className="bsh" />
        <path d={BRD.feet} className="bwd" />
        <path d={BRD.legsR} className="bdk" />
        <path d={BRD.legs} className="bwd" />
        <path d={BRD.side} className="bdk" />
        <path d={BRD.top} className="blt" />
        <path d={BRD.frame} className="bwd" />
        <path d={BRD.cork} className="bck" />
        <g className="bn bn4"><path d={BRD.n4} style={{ fill: "#BFDBFE" }} /><path d={BRD.n4l} className="bnl" /><circle cx={p4.x} cy={p4.y} r="3.4" className="bpin" /></g>
        <g className="bn bn3"><path d={BRD.n3} style={{ fill: "#FFFFFF" }} /><path d={BRD.n3l} className="bnl" /><circle cx={p3.x} cy={p3.y} r="3.4" className="bpin" /></g>
        <g className="bn bn2"><path d={BRD.n2} style={{ fill: "#FDE68A" }} /><path d={BRD.n2l} className="bnl" /><circle cx={p2.x} cy={p2.y} r="3.4" className="bpin" /></g>
        <g className="bna">
          <path d={BRD.n1} style={{ fill: "#FFFFFF" }} />
          <path d={BRD.n1s} style={{ fill: KOLOR[a.kategoria.kod] }} />
          <text className="bnt bnc" transform={BRD.t[0]}>{naKartce}</text>
          <text className="bnt" transform={BRD.t[1]}>{linie[0] ?? ""}</text>
          <text className="bnt" transform={BRD.t[2]}>{linie[1] ?? ""}</text>
          <text className="bnt" transform={BRD.t[3]}>{linie[2] ?? ""}</text>
          <text className="bnt bna2" transform={BRD.t[4]}>{podpis}</text>
          <circle cx={p1.x} cy={p1.y} r="4" className="bpin" />
        </g>
      </svg>
    </figure>
  )
}

/** Szerokość, od której lista i treść mieszczą się obok siebie — ta sama co w CSS (.ogl). */
const WASKO = "(max-width: 900px)"

const otwartyDoZapisu = (m: MeczPulpitu | undefined): m is MeczPulpitu => !!m && !m.odwolany && !m.rozpoczety && !m.rozliczony

export function OgloszeniaEkran({ poczatkowe, poczatkowoWybrane, terazSerwera, admin = false }: { poczatkowe: Ogloszenia; poczatkowoWybrane: string | null; terazSerwera: string; admin?: boolean }) {
  const toast = useToast()
  const router = useRouter()
  const rokTeraz = wWarszawie(terazSerwera).r
  const [ogloszenia, setOgloszenia] = useSwiezeDane(poczatkowe.ogloszenia)
  const [roznica, setRoznica] = useState(() => Date.parse(terazSerwera) - Date.now())
  const [mecze, setMecze] = useMeczeZWypisami(poczatkowe.mecze, roznica)
  // Nowe propsy po router.refresh(). Odpowiedź na zapis bywa nowsza niż odświeżenie wysłane tuż przed nim.
  const czasMeczow = useRef(terazSerwera)
  useEffect(() => {
    if (Date.parse(terazSerwera) <= Date.parse(czasMeczow.current)) return
    czasMeczow.current = terazSerwera
    setMecze(poczatkowe.mecze)
    setRoznica(Date.parse(terazSerwera) - Date.now())
  }, [terazSerwera]) // eslint-disable-line react-hooks/exhaustive-deps
  const [kat, setKat] = useState<number | "all">("all")
  const [filtrOtwarty, setFiltrOtwarty] = useState(false)
  // Lista wchodzi po kolei tylko przy wejściu i zmianie kategorii. Klasę zdejmujemy, bo na telefonie powrót
  // z treści odsłania listę od nowa i animacja grałaby za każdym razem.
  const [wejscie, setWejscie] = useState(true)
  useEffect(() => {
    if (!wejscie) return
    const t = window.setTimeout(() => setWejscie(false), 900)
    return () => window.clearTimeout(t)
  }, [wejscie, kat])
  const [wybrane, setWybrane] = useState<string | null>(poczatkowoWybrane)
  // Osobny szkic dla każdego ogłoszenia, żeby komentarz nie trafił pod inne po „wstecz” albo zmianie wyboru.
  const [szkice, setSzkice] = useState<Record<string, string>>({})
  const [klucz, setKlucz] = useState(0) // przełącza animację szczegółów i kartki przy zmianie ogłoszenia
  const [przeczytane, setPrzeczytane] = useState<Set<string>>(() => new Set())
  const dodawanie = useAkcja()
  const zmiana = useAkcja() // edycja i usuwanie komentarza (nigdy naraz)
  const wysylam = dodawanie.zajety || zmiana.zajety
  const [edytowany, setEdytowany] = useState<string | null>(null)
  const [szkicEdycji, setSzkicEdycji] = useState("")
  const [doUsuniecia, setDoUsuniecia] = useState<string | null>(null)
  const [trwaZapis, setTrwaZapis] = useState(false)
  // Ptaszek „Zapisano” na klikniętym przycisku przez chwilę po udanym zapisie, wypisie i cofnięciu.
  const [zapisano, setZapisano] = useState<{ id: string; rezerwa: boolean; wypis: boolean } | null>(null)
  function pokazZapisano(id: string, rezerwa: boolean, wypis: boolean) {
    setZapisano({ id, rezerwa, wypis })
    drgnij()
    window.setTimeout(() => setZapisano((z) => (z?.id === id ? null : z)), 1800)
  }
  const szczegoly = useRef<HTMLElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)
  const wrocPrzycisk = useRef<HTMLButtonElement>(null)
  const [doWypisu, setDoWypisu] = useState<MeczPulpitu | null>(null)
  const przewiniecie = useRef(0)
  const ostatnie = useRef<string | null>(poczatkowoWybrane)
  const zListy = useRef(false) // czy treść otwarto stąd — wtedy powrót to krok wstecz w historii

  // ── Filtr kategorii ──
  const OPCJE = [
    { id: "all" as const, l: "Wszystkie", kod: null as KodKategorii | null },
    ...poczatkowe.kategorie.map((k) => ({ id: k.id, l: ETYKIETA_FILTRA[k.kod] ?? k.nazwa, kod: k.kod })),
  ]
  const ile = (id: number | "all") => (id === "all" ? ogloszenia.length : ogloszenia.filter((a) => a.kategoria.id === id).length)
  const biezaca = OPCJE.find((o) => o.id === kat) ?? OPCJE[0]
  const lista = ogloszenia.filter((a) => kat === "all" || a.kategoria.id === kat)
  const pokazane = lista.find((a) => a.id === wybrane) ?? lista[0] ?? null
  const czyNowe = (a: Ogloszenie) => a.nowe && !przeczytane.has(a.id)

  // Telefon: treść jest na wierzchu tylko po wybraniu ogłoszenia. Na komputerze obie kolumny widać zawsze.
  const tresc = !!wybrane && pokazane?.id === wybrane
  const poprzedniaTresc = useRef(tresc)
  useLayoutEffect(() => {
    if (poprzedniaTresc.current === tresc) return
    poprzedniaTresc.current = tresc
    if (!window.matchMedia(WASKO).matches) return
    if (tresc) {
      window.scrollTo(0, 0)
      wrocPrzycisk.current?.focus({ preventScroll: true })
    } else {
      window.scrollTo(0, przewiniecie.current)
      listaRef.current?.querySelector<HTMLElement>("[data-ostatnie]")?.focus({ preventScroll: true })
    }
  }, [tresc])
  useEffect(() => {
    const naWstecz = () => {
      zListy.current = !!window.history.state?.vmZListy
      setDoWypisu(null)
      setWybrane(new URL(window.location.href).searchParams.get("o"))
    }
    window.addEventListener("popstate", naWstecz)
    return () => window.removeEventListener("popstate", naWstecz)
  }, [])

  function ustawAdres(id: string | null, nowyWpis = false) {
    const url = new URL(window.location.href)
    if (id) url.searchParams.set("o", id)
    else url.searchParams.delete("o")
    // history.state (nie null): router Nexta nie może znać tego adresu, bo wtedy router.refresh() po zapisie
    // (też z siec.tsx) przeładowywał całą stronę i kasował zaczęty komentarz oraz „Cofnij”.
    window.history[nowyWpis ? "pushState" : "replaceState"]({ ...window.history.state, vmZListy: !!id && zListy.current }, "", url.pathname + url.search + url.hash)
  }
  // router.refresh() przywraca adres znany Nextowi, więc po świeżych danych dopisujemy ?o= z powrotem.
  const wybraneTeraz = useRef(wybrane)
  useEffect(() => { wybraneTeraz.current = wybrane }, [wybrane])
  useEffect(() => ustawAdres(wybraneTeraz.current), [poczatkowe])

  function wybierzKategorie(id: number | "all") {
    setKat(id)
    setWejscie(true)
    setWybrane(null)
    setFiltrOtwarty(false)
    setKlucz((k) => k + 1)
    ustawAdres(null)
  }

  function wybierz(a: Ogloszenie) {
    const wasko = window.matchMedia(WASKO).matches
    if (a.id === pokazane?.id && !wasko) return
    if (a.id !== pokazane?.id) setKlucz((k) => k + 1)
    if (wasko) {
      przewiniecie.current = window.scrollY
      zListy.current = true
    }
    ostatnie.current = a.id
    setWybrane(a.id)
    ustawAdres(a.id, wasko)
  }

  function wrocDoListy() {
    if (zListy.current) { window.history.back(); return }
    setWybrane(null)
    ustawAdres(null)
  }

  // ── Oznaczanie jako przeczytane po ~1,2 s oglądania ──
  const idPokazanego = pokazane?.id ?? null
  const nowePokazane = pokazane ? czyNowe(pokazane) : false
  useEffect(() => {
    if (!idPokazanego || !nowePokazane) return
    const t = setTimeout(() => {
      // Na telefonie treść jest schowana, dopóki ktoś jej nie otworzy.
      if (!szczegoly.current?.getClientRects().length) return
      setPrzeczytane((s) => new Set(s).add(idPokazanego))
      void fetch(`/api/ogloszenia/${idPokazanego}/przeczytane`, { method: "POST" })
        .then((r) => { if (r.ok) router.refresh() })
        .catch(() => {})
    }, 1200)
    return () => clearTimeout(t)
  }, [idPokazanego, nowePokazane, tresc, router])

  // ── Komentarze ──
  async function dodajKomentarz() {
    const t = (szkice[pokazane?.id ?? ""] ?? "").trim()
    if (!t || !pokazane || wysylam) return
    dodawanie.start()
    try {
      const r = await fetch(`/api/ogloszenia/${pokazane.id}/komentarze`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tresc: t }) })
      const dane = (await r.json().catch(() => null)) as { blad?: string; komentarze?: Komentarz[] } | null
      if (!r.ok || !dane?.komentarze) {
        toast("err", dane?.blad ?? "Nie udało się dodać komentarza. Spróbuj ponownie.")
        if (r.status === 401) window.location.assign("/logowanie?dalej=" + encodeURIComponent(`/ogloszenia?o=${pokazane.id}`))
        await dodawanie.blad()
        return
      }
      const nowe = dane.komentarze
      setOgloszenia((lista) => lista.map((a) => (a.id === pokazane.id ? { ...a, komentarze: nowe } : a)))
      setSzkice((s) => ({ ...s, [pokazane.id]: "" }))
      toast("ok", "Komentarz został dodany.")
      await dodawanie.potwierdz(1200)
    } catch {
      toast("err", "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.")
      await dodawanie.blad()
    } finally {
      dodawanie.koniec()
    }
  }

  /** Edycja (tresc podana) albo usunięcie własnego komentarza; serwer zwraca świeżą listę komentarzy. */
  async function zmienKomentarz(idKomentarza: string, tresc?: string) {
    if (!pokazane || wysylam) return
    const edycja = tresc !== undefined
    if (edycja && !tresc.trim()) return
    zmiana.start()
    try {
      const r = await fetch(`/api/ogloszenia/${pokazane.id}/komentarze/${idKomentarza}`, edycja
        ? { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tresc }) }
        : { method: "DELETE" })
      const dane = (await r.json().catch(() => null)) as { blad?: string; komentarze?: Komentarz[] } | null
      if (!r.ok || !dane?.komentarze) {
        toast("err", dane?.blad ?? (edycja ? "Nie udało się zapisać komentarza." : "Nie udało się usunąć komentarza.") + " Spróbuj ponownie.")
        if (r.status === 401) window.location.assign("/logowanie?dalej=" + encodeURIComponent(`/ogloszenia?o=${pokazane.id}`))
        await zmiana.blad()
        return
      }
      const nowe = dane.komentarze
      await zmiana.potwierdz(edycja ? 700 : 850) // przycisk znika z listy razem z komentarzem
      setOgloszenia((lista) => lista.map((a) => (a.id === pokazane.id ? { ...a, komentarze: nowe } : a)))
      setEdytowany(null)
      setDoUsuniecia(null)
      toast("ok", edycja ? "Komentarz został zmieniony." : "Komentarz został usunięty.")
    } catch {
      toast("err", "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.")
      await zmiana.blad()
    } finally {
      zmiana.koniec()
    }
  }

  // ── Zapis na powiązany mecz ──
  function przelacz(m: MeczPulpitu) {
    if (tracisMiejsce(m) || zapisWiazacy(m)) setDoWypisu(m)
    else void zmienZapis(m)
  }

  async function zmienZapis(m: MeczPulpitu, cofanie = false) {
    if (trwaZapis) return
    const wypis = m.moj !== null
    setTrwaZapis(true)
    try {
      const r = await fetch(`/api/mecze/${m.id}/zapis`, { method: wypis ? "DELETE" : "POST" })
      const dane = (await r.json().catch(() => null)) as { blad?: string; mecze?: MeczPulpitu[]; teraz?: string; wynik?: { miejsce?: "sklad" | "rezerwa"; zDepozytu?: boolean; zwrot?: boolean } } | null
      if (!r.ok || !dane?.mecze) {
        toast("err", dane?.blad ?? "Nie udało się zapisać zmiany. Spróbuj ponownie.")
        if (r.status === 401) window.location.assign("/logowanie?dalej=/ogloszenia")
        return
      }
      const powiazane = new Set(mecze.map((x) => x.id))
      const swieze = dane.mecze.filter((x) => powiazane.has(x.id))
      setMecze(swieze)
      if (dane.teraz) setRoznica(Date.parse(dane.teraz) - Date.now())
      pokazZapisano(m.id, dane.wynik?.miejsce === "rezerwa", wypis)
      if (cofanie) return
      const po = swieze.find((x) => x.id === m.id)
      const kiedy = fmtD(m.data)
      const przepadlo = wypis && miejscePrzepadlo(m, po)
      let tekst: string
      if (wypis) tekst = `Wypisano z meczu ${kiedy}.` + (dane.wynik?.zwrot ? " Składka wróciła do depozytu." : "")
      else if (dane.wynik?.miejsce === "rezerwa") tekst = `Jesteś na rezerwie R${(po?.rezerwa.findIndex((z) => z.ja) ?? -1) + 1} meczu ${kiedy}.`
      else tekst = `Zapisano na mecz ${kiedy}.` + (dane.wynik?.zDepozytu ? " Składkę pokrył depozyt." : "")
      toast(wypis ? "info" : "ok", tekst, po && !przepadlo && !stanZapisu(po).blokada ? { cofnij: () => void zmienZapis(po, true) } : undefined)
    } catch {
      toast("err", "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.")
    } finally {
      setTrwaZapis(false)
    }
  }

  // Ogłoszenie o odwołanym spotkaniu ma być widać od razu: podpis z datą meczu na liście i w szczegółach.
  // Bierzemy powiązany mecz (odwolany) albo — gdy go nie ma w danych — samą kategorię „Odwołanie”.
  function meczOdwolany(a: Ogloszenie) {
    const m = a.idMeczu ? mecze.find((x) => x.id === a.idMeczu) : undefined
    if (m?.odwolany) return `Spotkanie odwołane: ${WDS[new Date(m.data + "T12:00:00").getDay()]} ${fmtD(m.data)}`
    return a.kategoria.kod === "cancel" && !m ? "Spotkanie odwołane" : null
  }
  const mecz = pokazane?.idMeczu ? mecze.find((m) => m.id === pokazane.idMeczu) : undefined
  const zapisy = otwartyDoZapisu(mecz) ? mecz : null
  const przyciskZapisu = zapisy ? stanZapisu(zapisy) : null
  const akapity = pokazane ? pokazane.tresc.split(/\n+/).map((x) => x.trim()).filter(Boolean) : []
  const anim = klucz % 2 ? "oa" : "ob"
  const pinKlasa = klucz % 2 ? "pa" : "pb"

  return (
    <div className="ogl-ekran" data-widok={tresc ? "tresc" : "lista"}>
      <button ref={wrocPrzycisk} type="button" className="lk ogl-wroc" onClick={wrocDoListy}>
        <ChevronLeft className="i" aria-hidden="true" />Ogłoszenia
      </button>
      <div className="ohd">
        <h1 className="h2">Ogłoszenia</h1>
        <div className={`ofl ${filtrOtwarty ? "open" : ""}`}>
          <button
            type="button"
            className="oflb"
            aria-expanded={filtrOtwarty}
            aria-controls="ofo"
            aria-label={`Kategoria: ${biezaca.l}. ${filtrOtwarty ? "Zwiń" : "Rozwiń"} listę kategorii`}
            onClick={() => setFiltrOtwarty((v) => !v)}
          >
            {biezaca.kod ? <Kropka kod={biezaca.kod} /> : null}
            {/* W osobnym elemencie, bo goły tekst na przetłumaczonej stronie nie zmieniłby się po wyborze kategorii. */}
            <span>{biezaca.l}</span>
            <span className="scn">{ile(biezaca.id)}</span>
            <ChevronRight className="i i18 oflc" aria-hidden="true" />
          </button>
          <div className="ofo" id="ofo" role="group" aria-label="Kategorie ogłoszeń" aria-hidden={!filtrOtwarty}>
            {OPCJE.filter((o) => o.id !== biezaca.id).map((o, i) => (
              <button key={o.id} type="button" className="ofi" style={{ ["--i" as string]: i }} tabIndex={filtrOtwarty ? 0 : -1} onClick={() => wybierzKategorie(o.id)}>
                {o.kod ? <Kropka kod={o.kod} /> : null}
                {o.l}
                <span className="scn">{ile(o.id)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="ogl">
        <div ref={listaRef} className={`olist ${wejscie ? "o-wejscie" : ""}`} role="list" aria-label="Lista ogłoszeń">
          {lista.map((a, i) => {
            const n = a.komentarze.length
            const wl = a.id === pokazane?.id
            const odw = meczOdwolany(a)
            return (
              <div key={`${kat}-${a.id}`} role="listitem" style={{ ["--i" as string]: Math.min(i, 10) }}>
                <button type="button" data-ostatnie={ostatnie.current === a.id || undefined} className={`orow ${wl ? "on" : ""}`} aria-current={wl ? "true" : undefined} onClick={() => wybierz(a)}>
                  <span className="orh">
                    <Kropka kod={a.kategoria.kod} />
                    <span>{a.kategoria.nazwa}</span>
                    {a.przypiete ? <Pin className="i orp" role="img" aria-label="Przypięte" /> : null}
                    {czyNowe(a) ? <span className="onew">Nowe</span> : null}
                  </span>
                  <span className="ort">{a.tytul}</span>
                  {odw ? <span className="oodw"><CalendarX className="i" aria-hidden="true" />{odw}</span> : null}
                  <span className="orm">{a.autor} · {kiedyOgl(a.kiedy, rokTeraz)} · {n ? lKom(n) : "bez komentarzy"}</span>
                </button>
              </div>
            )
          })}
          {lista.length === 0 ? <p className="mut3" style={{ margin: 0, padding: "16px 4px" }}>Brak ogłoszeń w tej kategorii.</p> : null}
        </div>

        {pokazane ? (
          <article ref={szczegoly} className={`card ord ${anim}`} aria-labelledby="ordh">
            <div className="ordt">
              <div className="ordl">
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span className="lbl" style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                    <Kropka kod={pokazane.kategoria.kod} />
                    {pokazane.kategoria.nazwa}
                  </span>
                  {meczOdwolany(pokazane) ? <span className="oodw"><CalendarX className="i" aria-hidden="true" />{meczOdwolany(pokazane)}</span> : null}
                  {pokazane.przypiete ? <span className="chip">Przypięte</span> : null}
                </div>
                <h2 id="ordh" className="ordh">{pokazane.tytul}</h2>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14, fontSize: 13 }}>
                  <Awatar nazwa={pokazane.autor} rozmiar="sm" />
                  <span style={{ lineHeight: 1.3 }}>
                    <span style={{ display: "block", fontWeight: 500, fontSize: 14 }}>{pokazane.autor}</span>
                    <span className="mut3">{kiedyOgl(pokazane.kiedy, rokTeraz)}</span>
                  </span>
                </div>
                <div className="ordb">
                  {akapity.map((t, i) => <p key={i}><TekstZLinkami tekst={t} /></p>)}
                </div>
              </div>
              <Tablica a={pokazane} klasa={pinKlasa} />
            </div>

            {zapisy ? (
              <div className="orv">
                <div className="orvt">
                  <span className="orvh">Zapisy: {zapisy.tytul || "mecz"}, {WD[new Date(zapisy.data + "T12:00:00").getDay()]} {fmtD(zapisy.data)}</span>
                  <span className="mut3" style={{ fontSize: 14 }}>{[godziny(zapisy), "składka " + zl(zapisy.skladka) + " zł"].filter(Boolean).join(" · ")}</span>
                </div>
                <div className="orvb">
                  <span className="num" style={{ fontSize: 28, lineHeight: 1 }}>{zapisy.sklad.length}<span className="mut3">/{zapisy.pojemnosc}</span></span>
                  <span className="orvbar" aria-hidden="true"><span key={pokazane.id} style={{ width: Math.min(100, Math.round((zapisy.sklad.length / Math.max(zapisy.pojemnosc, 1)) * 100)) + "%" }} /></span>
                  <span className="orvav">
                    {zapisy.sklad.slice(-6).reverse().map((z) => <Awatar key={z.id} nazwa={z.nazwa} rozmiar="sm" />)}
                    {zapisy.sklad.length > 6 ? <span className="orvm">+{zapisy.sklad.length - 6}</span> : null}
                  </span>
                </div>
                <div className="hact">
                  <button type="button" className={`tgl ${zapisano?.id === zapisy.id ? klasaZapisu(zapisano) : zapisy.moj ? "tgl-out" : "tgl-in"}`} onClick={() => przelacz(zapisy)} disabled={trwaZapis || zapisano?.id === zapisy.id || przyciskZapisu?.blokada} aria-live="polite">
                    {zapisano?.id === zapisy.id ? <TrescZapisano zapis={zapisano} /> : <span>{przyciskZapisu?.tekst}</span>}
                  </button>
                  <button type="button" className="lk" onClick={() => router.push(`/pulpit?mecz=${zapisy.id}`)}>Pokaż listę zapisanych</button>
                </div>
              </div>
            ) : null}

            <div className="ocm">
              <h3 className="h3" style={{ margin: 0, fontSize: 16 }}>{pokazane.komentarze.length ? lKom(pokazane.komentarze.length) : "Brak komentarzy"}</h3>
              {pokazane.komentarze.map((c) => (
                <div key={c.id} className={doUsuniecia === c.id && zmiana.faza === "ok" ? "znika" : undefined} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <Awatar nazwa={c.autor} rozmiar="sm" />
                  <span style={{ minWidth: 0, lineHeight: 1.4, flex: 1 }}>
                    <span style={{ fontSize: 14, fontWeight: 500 }}>{c.autor}</span>
                    <span className="mut3" style={{ fontSize: 12, marginLeft: 8 }}>{kiedyKom(c.kiedy, rokTeraz)}</span>
                    {edytowany === c.id ? (
                      <span style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
                        <input
                          className="in"
                          style={{ flex: "1 1 220px" }}
                          value={szkicEdycji}
                          autoFocus
                          onChange={(e) => setSzkicEdycji(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); void zmienKomentarz(c.id, szkicEdycji) }
                            if (e.key === "Escape") { e.preventDefault(); setEdytowany(null) }
                          }}
                          aria-label="Nowa treść komentarza"
                          maxLength={1000}
                        />
                        <PrzyciskAkcji wariant="lk" faza={zmiana.faza} zawsze onClick={() => void zmienKomentarz(c.id, szkicEdycji)} disabled={wysylam || !szkicEdycji.trim()}>Zapisz</PrzyciskAkcji>
                        <button type="button" className="lk" onClick={() => setEdytowany(null)}>Anuluj</button>
                      </span>
                    ) : (
                      <span style={{ display: "block", fontSize: 15, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{c.tresc}</span>
                    )}
                    {(c.ja || admin) && edytowany !== c.id ? (
                      <span style={{ display: "flex", gap: doUsuniecia === c.id ? 16 : 4, alignItems: "center", flexWrap: "wrap", marginTop: 4, marginLeft: doUsuniecia === c.id ? 0 : -8 }}>
                        {doUsuniecia === c.id ? (
                          <>
                            <span className="mut3" style={{ fontSize: 13 }}>{c.ja ? "Usunąć ten komentarz?" : `Usunąć komentarz zawodnika ${c.autor}?`}</span>
                            <PrzyciskAkcji wariant="lk" faza={zmiana.faza} usuwa gotowe="Usunięto" style={{ fontSize: 13, color: zmiana.faza === "ok" ? undefined : "var(--bad)" }} onClick={() => void zmienKomentarz(c.id)} disabled={wysylam}>Tak, usuń</PrzyciskAkcji>
                            <button type="button" className="lk" style={{ fontSize: 13 }} onClick={() => setDoUsuniecia(null)}>Anuluj</button>
                          </>
                        ) : (
                          <>
                            {c.ja ? (
                              <button type="button" className="ib cmx" aria-label="Edytuj komentarz" title="Edytuj" onClick={() => { setEdytowany(c.id); setSzkicEdycji(c.tresc); setDoUsuniecia(null) }}>
                                <Pencil className="i" style={{ width: 16, height: 16 }} aria-hidden="true" />
                              </button>
                            ) : null}
                            <button type="button" className="ib cmx" aria-label={c.ja ? "Usuń komentarz" : `Usuń komentarz: ${c.autor}`} title="Usuń" onClick={() => { setDoUsuniecia(c.id); setEdytowany(null) }}>
                              <Trash2 className="i" style={{ width: 16, height: 16 }} aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </span>
                    ) : null}
                  </span>
                </div>
              ))}
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <input
                  className="in"
                  value={szkice[pokazane.id] ?? ""}
                  onChange={(e) => { const v = e.target.value; setSzkice((s) => ({ ...s, [pokazane.id]: v })) }}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); void dodajKomentarz() } }}
                  placeholder="Napisz komentarz"
                  aria-label="Treść komentarza"
                  maxLength={1000}
                />
                <PrzyciskAkcji style={{ flex: "none" }} faza={dodawanie.faza} zawsze ikona={Send} gotowe="Dodano" onClick={() => void dodajKomentarz()} disabled={wysylam}>Dodaj</PrzyciskAkcji>
              </div>
            </div>
          </article>
        ) : null}
      </div>
      <PotwierdzenieWypisu mecz={doWypisu} onWypisz={(m) => void zmienZapis(m)} onZamknij={() => setDoWypisu(null)} />
    </div>
  )
}
