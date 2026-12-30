"use client"

/**
 * AppShell — rama nowego wyglądu: nagłówek, zakładki, menu konta, wyszukiwarka, tło
 *
 * Co to jest: wspólna obudowa każdego przepisanego ekranu. Daje element `.vm` (tokeny
 * i klasy z app/nowy-wyglad.css), tło z rysunkiem hali, stały nagłówek z logo ESCO,
 * zakładkami (Mecze, Zawodnicy, Ogłoszenia, Finanse, Statystyki), wyszukiwarką i menu konta,
 * a na telefonie dolny pasek zakładek zamiast zakładek w nagłówku. Pod nagłówkiem Siec (siec.tsx):
 * pasek „Brak internetu” i odświeżanie pamięci zakładek po zapisie. Zakładki mają prefetch — Next
 * wczytuje je z danymi w tle, więc pierwsze kliknięcie też jest od razu (pamięć: next.config.mjs).
 * Eksportuje: AppShell, typ WynikWyszukiwania.
 * Props: `children` (treść ekranu), `aktywna` (wymuszenie zakładki; domyślnie z adresu),
 * `tryb` ("admin" = zakładki panelu admina z ZAKLADKI_ADMIN), `szukaj` (funkcja dająca wyniki z danych ekranu — łączone z zawodnikami z /api/szukaj i listą
 * sekcji), `licznikOgloszen` (liczba nowych ogłoszeń przy zakładce), `licznikRozliczen` (mecze do
 * rozliczenia przy zakładce „Mecze” admina, klasa .cnt), `licznikAkceptacji` (konta do akceptacji przy zakładce „Zawodnicy” admina), `gracz` (tylko dla
 * strony podglądu — zastępuje sesję z localStorage), `tlo` (rysunek hali, domyślnie włączony;
 * użytkownik może go wyłączyć w Ustawieniach — localStorage KLUCZ_TLA, zdarzenie ZDARZENIE_TLA).
 * Używany przez: nowe ekrany (każdy owija się w <AppShell>).
 * Hasło tymczasowe od admina (sesja zmien_haslo): poza /ustawienia zasłania wszystko WymusZmianeHasla,
 * a nagłówek, treść i dolny pasek dostają `inert`.
 * Uwagi: układ i zachowanie jak w prototypie — nagłówek chowa się przy przewijaniu w dół
 * i wraca przy przewijaniu w górę, wyszukiwarka otwiera się jako panel pod nagłówkiem
 * (Esc zamyka, strzałki + Enter wybierają wynik). Ustawienia i wylogowanie są w menu konta.
 * Admin widzi przełącznik Zawodnik/Admin (także na telefonie, w mniejszej wersji) — to jedyne wejście między
 * widokami; w menu konta i w Ustawieniach już go nie ma (decyzja Mateusza, uwagi z testów).
 * Prototyp nie miał widoku na telefon; dolny pasek (jak w obecnej appce) dopasowano w tym
 * samym stylu. Zakładki prowadzą na obecne adresy, więc do czasu przepisania danego ekranu
 * otwiera się jego stara wersja.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Siec } from "./siec"
import { WymusZmianeHasla } from "./wymus-zmiane-hasla"
import { useMotywSystemu } from "./use-motyw"
import { ArrowRight, BarChart3, CalendarDays, CreditCard, Inbox, LayoutDashboard, LogOut, Megaphone, Search, Settings2, Trophy, User, Users, Wallet, X, type LucideIcon } from "lucide-react"
import { EscoLogo } from "./esco-logo"
import { Awatar, ToastProvider, tabWOknie, useBlokadaPrzewijania, usePowrotFokusu } from "./ui"
import { czyAdmin, nazwaGracza, useSesja, type SesjaGracza } from "./use-sesja"
import { fuzzySearchMatch, normalizeSearchText } from "@/lib/utils"
import { poZamknieciuOkien, useWstecz } from "./use-wstecz"

type KluczZakladki = "mecze" | "zawodnicy" | "ogloszenia" | "finanse" | "statystyki" | "admin" | "admin-mecze" | "admin-zawodnicy" | "admin-ogloszenia" | "admin-finanse" | "admin-sezon"

/** Klucz localStorage i zdarzenie przełącznika „Grafika hali w tle” (Ustawienia → Wygląd). Wygoda jednej przeglądarki, jak motyw. */
export const KLUCZ_TLA = "vm_tlo"
export const ZDARZENIE_TLA = "vm-tlo"

const ZAKLADKI: { k: KluczZakladki; l: string; href: string; ikona: LucideIcon }[] = [
  { k: "mecze", l: "Mecze", href: "/pulpit", ikona: CalendarDays },
  { k: "zawodnicy", l: "Zawodnicy", href: "/zawodnicy", ikona: Users },
  { k: "ogloszenia", l: "Ogłoszenia", href: "/ogloszenia", ikona: Megaphone },
  { k: "finanse", l: "Finanse", href: "/finanse", ikona: Wallet },
  { k: "statystyki", l: "Statystyki", href: "/statystyki", ikona: BarChart3 },
]

// Zakładki panelu admina — tylko ekrany, które już istnieją w nowym wyglądzie (reszta ukryta do czasu).
const ZAKLADKI_ADMIN: typeof ZAKLADKI = [
  { k: "admin", l: "Pulpit", href: "/admin", ikona: LayoutDashboard },
  { k: "admin-mecze", l: "Mecze", href: "/admin/mecze", ikona: CalendarDays },
  { k: "admin-zawodnicy", l: "Zawodnicy", href: "/admin/zawodnicy", ikona: Users },
  { k: "admin-ogloszenia", l: "Ogłoszenia", href: "/admin/ogloszenia", ikona: Megaphone },
  { k: "admin-finanse", l: "Finanse", href: "/admin/finanse", ikona: Wallet },
  { k: "admin-sezon", l: "Sezon", href: "/admin/sezon", ikona: Trophy },
]

function zakladkaZAdresu(sciezka: string, lista: typeof ZAKLADKI): KluczZakladki | null {
  if (sciezka === "/") return "mecze"
  // Pulpit admina tylko pod dokładnym adresem — inaczej łapałby każdą podstronę /admin/….
  return lista.find((z) => z.href !== "/" && (z.href === "/admin" ? sciezka === z.href : sciezka.startsWith(z.href)))?.k ?? null
}

// ───────── Wyszukiwarka ─────────

export type WynikWyszukiwania = {
  id: string
  rodzaj: "sekcja" | "mecz" | "zawodnik" | "ogloszenie" | "platnosc"
  tytul: string
  opis?: string
  sciezka: string[]
  href: string
  // Dodatkowe słowa, po których wynik ma się znaleźć, choć nie ma ich w tytule.
  slowa?: string
}

// Sekcje appki — znajdują się zawsze, nawet zanim ekran dostarczy własne dane.
const SEKCJE: WynikWyszukiwania[] = [
  { id: "s-najblizszy", rodzaj: "sekcja", tytul: "Najbliższy mecz", sciezka: ["Mecze"], href: "/pulpit#najblizszy", slowa: "termin sklad zapis" },
  { id: "s-terminarz", rodzaj: "sekcja", tytul: "Terminarz meczów", sciezka: ["Mecze", "Terminarz"], href: "/pulpit#terminarz", slowa: "harmonogram terminy lista kalendarz kolejne rozegrane odwolane" },
  { id: "s-nieobecnosc", rodzaj: "sekcja", tytul: "Zgłoś nieobecność", sciezka: ["Mecze", "Terminarz"], href: "/pulpit#terminarz", slowa: "urlop wypisanie okres" },
  { id: "s-zawodnicy", rodzaj: "sekcja", tytul: "Zawodnicy", sciezka: ["Zawodnicy"], href: "/zawodnicy", slowa: "staly sklad rezerwa gracze" },
  { id: "s-ogloszenia", rodzaj: "sekcja", tytul: "Ogłoszenia", sciezka: ["Ogłoszenia"], href: "/ogloszenia", slowa: "komunikaty turniej komentarze" },
  { id: "s-platnosci", rodzaj: "sekcja", tytul: "Moje płatności", sciezka: ["Finanse", "Moje płatności"], href: "/finanse#f-hist", slowa: "skladki zaplacone dlug zaleglosc do zaplaty" },
  { id: "s-sposob", rodzaj: "sekcja", tytul: "Sposób płatności", sciezka: ["Finanse", "Sposób płatności"], href: "/finanse#f-pay", slowa: "blik przelew konto iban gotowka" },
  { id: "s-ranking", rodzaj: "sekcja", tytul: "Ranking frekwencji", sciezka: ["Statystyki", "Ranking"], href: "/statystyki", slowa: "podium mvp frekwencja" },
  { id: "s-sezony", rodzaj: "sekcja", tytul: "Sezony", sciezka: ["Statystyki", "Sezony"], href: "/statystyki", slowa: "archiwum poprzedni sezon" },
  { id: "s-profil", rodzaj: "sekcja", tytul: "Profil zawodnika", sciezka: ["Ustawienia", "Profil"], href: "/ustawienia", slowa: "telefon email haslo imie nazwisko" },
  { id: "s-powiadomienia", rodzaj: "sekcja", tytul: "Powiadomienia push", sciezka: ["Ustawienia", "Powiadomienia"], href: "/ustawienia", slowa: "telefon push przypomnienie" },
  { id: "s-motyw", rodzaj: "sekcja", tytul: "Motyw i tło", sciezka: ["Ustawienia", "Wygląd"], href: "/ustawienia", slowa: "ciemny jasny tlo hala" },
]

const POPULARNE = ["Najbliższy mecz", "Terminarz meczów", "Moje płatności", "Ranking frekwencji", "Zgłoś nieobecność"]

const IKONY_WYNIKOW: Record<WynikWyszukiwania["rodzaj"], LucideIcon> = {
  sekcja: ArrowRight,
  mecz: CalendarDays,
  zawodnik: User,
  ogloszenie: Megaphone,
  platnosc: CreditCard,
}

function tokeny(w: WynikWyszukiwania) {
  return normalizeSearchText(`${w.tytul} ${w.sciezka.join(" ")} ${w.opis ?? ""} ${w.slowa ?? ""}`).split(/[^a-z0-9.#]+/).filter(Boolean)
}

// Podświetla w tytule słowa pasujące do zapytania (także z literówką, jak samo wyszukiwanie).
function Podswietlenie({ tekst, zapytanie }: { tekst: string; zapytanie: string }) {
  const slowa = normalizeSearchText(zapytanie).split(/[^a-z0-9.#]+/).filter(Boolean)
  if (!slowa.length) return <>{tekst}</>
  return (
    <>
      {tekst.split(/( +)/).map((czesc, i) => {
        const n = normalizeSearchText(czesc).replace(/[^a-z0-9.#]/g, "")
        const trafione = !!n && slowa.some((s) => fuzzySearchMatch([n], s))
        return trafione ? <mark key={i}>{czesc}</mark> : <span key={i}>{czesc}</span>
      })}
    </>
  )
}

// Zawodnicy z /api/szukaj, pobierani przy każdym otwarciu okna. Do odpowiedzi działa lista z poprzedniego razu.
// Trzymana aż do przeładowania strony nie znała osób dodanych później, a po nieudanym pobraniu zostawała pusta.
type ZawodnikIndeksu = { id: string; nazwa: string; status: "on" | "off" | "pend" }
let znaniZawodnicy: ZawodnikIndeksu[] = []
async function wczytajZawodnikow() {
  try {
    const r = await fetch("/api/szukaj", { cache: "no-store" })
    if (r.ok) znaniZawodnicy = (await r.json()).zawodnicy
  } catch {
    // bez sieci zostaje poprzednia lista
  }
  return znaniZawodnicy
}
const STATUS_ZAWODNIKA: Record<ZawodnikIndeksu["status"], string> = { on: "Aktywny", off: "Nieaktywny", pend: "Czeka na akceptację" }

function Wyszukiwarka({ onZamknij, szukaj, admin }: { onZamknij: () => void; szukaj?: (q: string) => WynikWyszukiwania[]; admin: boolean }) {
  usePowrotFokusu()
  const router = useRouter()
  const pole = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState("")
  const [akt, setAkt] = useState(0)
  const [lista, setLista] = useState(znaniZawodnicy)
  useEffect(() => {
    let zywy = true
    void wczytajZawodnikow().then((l) => { if (zywy) setLista(l) })
    return () => { zywy = false }
  }, [])
  const zawodnicy = useMemo(() => lista.map((z): WynikWyszukiwania => admin
    ? { id: "z-" + z.id, rodzaj: "zawodnik", tytul: z.nazwa, opis: STATUS_ZAWODNIKA[z.status], sciezka: ["Zawodnicy"], href: `/admin/zawodnicy?zawodnik=${encodeURIComponent(z.id)}` }
    : { id: "z-" + z.id, rodzaj: "zawodnik", tytul: z.nazwa, sciezka: ["Zawodnicy"], href: "/zawodnicy" }), [lista, admin])

  // Bez opóźnienia: iPhone otwiera klawiaturę tylko w trakcie obsługi dotknięcia. Z setTimeout trzeba było stuknąć drugi raz.
  useEffect(() => { pole.current?.focus({ preventScroll: true }) }, [])

  const wyniki = useMemo(() => {
    const zapytanie = q.trim()
    if (!zapytanie) return []
    const wszystkie = [...(szukaj ? szukaj(zapytanie) : []), ...zawodnicy, ...SEKCJE]
    return wszystkie.filter((w) => fuzzySearchMatch(tokeny(w), zapytanie)).slice(0, 40)
  }, [q, szukaj, zawodnicy])

  const aktywny = Math.min(akt, Math.max(wyniki.length - 1, 0))

  useWstecz(true, onZamknij, { ekran: "(max-width: 900px)" })
  const przejdz = (w: WynikWyszukiwania) => {
    onZamknij()
    poZamknieciuOkien(() => router.push(w.href))
  }

  const klawisz = (e: React.KeyboardEvent) => {
    const n = Math.max(wyniki.length, 1)
    if (e.key === "ArrowDown") { e.preventDefault(); setAkt((aktywny + 1) % n) }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAkt((aktywny - 1 + n) % n) }
    // Kliknięcie w link, a nie przejdz(): tylko kliknięcia przechwytuje pytanie o niezapisane zmiany (use-niezapisane.ts).
    else if (e.key === "Enter") { e.preventDefault(); e.currentTarget.closest(".spn")?.querySelector<HTMLElement>(".srow.act")?.click() }
  }

  return (
    <div className="sov" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); onZamknij() } else tabWOknie(e) }}>
      <button type="button" className="sovb" tabIndex={-1} aria-label="Zamknij wyszukiwanie" onClick={onZamknij} />
      <div className="spn" id="vm-szukaj" role="dialog" aria-label="Wyszukiwanie">
        <div className="sph">
          <Search className="i i20" aria-hidden="true" style={{ color: "var(--tx3)" }} />
          <input
            ref={pole}
            className="sin"
            value={q}
            onChange={(e) => { setQ(e.target.value); setAkt(0) }}
            onKeyDown={klawisz}
            placeholder="Szukaj zawodnika albo ekranu…"
            aria-label="Szukaj w aplikacji"
            autoComplete="off"
          />
          <button type="button" className="xb" onClick={onZamknij} aria-label="Zamknij wyszukiwanie">
            <X className="i i20" aria-hidden="true" />
          </button>
        </div>
        <div className="sbody">
          {!q.trim() ? (
            <div className="spop">
              <h3 className="lbl">Najczęstsze wyszukiwania</h3>
              <div className="schips">
                {POPULARNE.map((t) => (
                  <button key={t} type="button" className="schip" onClick={() => { setQ(t); setAkt(0); pole.current?.focus() }}>
                    <Search className="i" aria-hidden="true" style={{ color: "var(--tx3)" }} />
                    {t}
                  </button>
                ))}
              </div>
            </div>
          ) : wyniki.length === 0 ? (
            <div className="sempty">
              <p style={{ margin: 0, fontSize: 17, color: "var(--tx)" }}>Brak wyników dla „{q.trim()}”</p>
              <p style={{ margin: "6px 0 0" }}>Sprawdź pisownię albo wpisz krótsze słowo.</p>
            </div>
          ) : (
            <div role="listbox" aria-label="Wyniki" style={{ paddingTop: 8 }}>
              {wyniki.map((w, k) => {
                const Ikona = IKONY_WYNIKOW[w.rodzaj]
                return (
                  <Link
                    key={w.id}
                    href={w.href}
                    role="option"
                    aria-selected={k === aktywny}
                    className={`srow ${k === aktywny ? "act" : ""}`}
                    onClick={(e) => { e.preventDefault(); przejdz(w) }}
                    onMouseEnter={() => { if (akt !== k) setAkt(k) }}
                  >
                    <span className="sico" aria-hidden="true"><Ikona className="i i18" /></span>
                    <span style={{ minWidth: 0 }}>
                      <span className="stt"><Podswietlenie tekst={w.tytul} zapytanie={q} /></span>
                      {w.opis ? <span className="sds">{w.opis}</span> : null}
                    </span>
                    <span className="spath">
                      {w.sciezka.map((s, j) => (
                        <span key={j} style={{ display: "contents" }}>
                          {j > 0 ? <span className="sep" aria-hidden="true">›</span> : null}
                          <span>{s}</span>
                        </span>
                      ))}
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ───────── Tło: jasny rysunek hali (boisko, siatka, trybuny) w rzucie izometrycznym ─────────

const HALA = (() => {
  const q = (x: number, y: number, z = 0) => {
    const px = 470 + (x - y) * 0.866 * 22
    const py = -40 + (x + y) * 0.5 * 22 - z * 22
    return `${Math.round(px * 10) / 10} ${Math.round(py * 10) / 10}`
  }
  const pg = (a: number[][]) => "M" + a.map((p) => q(p[0], p[1], p[2] ?? 0)).join("L") + "Z"
  const sg = (a: number[], b: number[]) => "M" + q(a[0], a[1], a[2] ?? 0) + "L" + q(b[0], b[1], b[2] ?? 0)
  return {
    strefa: pg([[-3, -2], [21, -2], [21, 11], [-3, 11]]),
    linie:
      pg([[0, 0], [18, 0], [18, 9], [0, 9]]) + sg([9, 0], [9, 9]) + sg([6, 0], [6, 9]) + sg([12, 0], [12, 9]) +
      sg([9, -0.6, 0], [9, -0.6, 2.4]) + sg([9, 9.6, 0], [9, 9.6, 2.4]) + sg([9, -0.6, 2.4], [9, 9.6, 2.4]) + sg([9, -0.6, 1.4], [9, 9.6, 1.4]),
    trybuny: [0, 1, 2]
      .map((k) => pg([[-3, -3 - k * 1.2, k * 0.8 + 0.8], [21, -3 - k * 1.2, k * 0.8 + 0.8], [21, -4.2 - k * 1.2, k * 0.8 + 0.8], [-3, -4.2 - k * 1.2, k * 0.8 + 0.8]]))
      .join(""),
  }
})()

function TloHali() {
  return (
    <div className="bgl" aria-hidden="true">
      <svg viewBox="0 0 680 440" preserveAspectRatio="xMidYMin slice">
        <path d={HALA.strefa} style={{ fill: "var(--bgz)" }} />
        <path d={HALA.linie} style={{ fill: "none", stroke: "var(--bgs)", strokeOpacity: 0.22, strokeWidth: 1.2 }} />
        <path d={HALA.trybuny} style={{ fill: "none", stroke: "var(--bgs)", strokeOpacity: 0.16, strokeWidth: 1 }} />
      </svg>
    </div>
  )
}

// ───────── Rama ─────────

export function AppShell({
  children,
  aktywna,
  szukaj,
  licznikOgloszen = 0,
  licznikRozliczen = 0,
  licznikAkceptacji = 0,
  gracz: graczPodgladu,
  tlo = true,
  tryb = "zawodnik",
}: {
  children: ReactNode
  aktywna?: KluczZakladki | null
  szukaj?: (q: string) => WynikWyszukiwania[]
  licznikOgloszen?: number
  licznikRozliczen?: number
  licznikAkceptacji?: number
  gracz?: SesjaGracza
  tlo?: boolean
  tryb?: "zawodnik" | "admin"
}) {
  const sciezka = usePathname()
  const sesja = useSesja()
  useMotywSystemu()
  const [bladWylogowania, setBladWylogowania] = useState(false)
  const gracz = graczPodgladu ?? sesja.gracz
  const wczytano = !!graczPodgladu || sesja.wczytano
  const admin = tryb === "admin"
  const zakladki = admin ? ZAKLADKI_ADMIN : ZAKLADKI
  const biezaca = aktywna === undefined ? zakladkaZAdresu(sciezka, zakladki) : aktywna

  const [szukajOtwarte, setSzukajOtwarte] = useState(false)
  const [menuKonta, setMenuKonta] = useState(false)
  const [schowany, setSchowany] = useState(false)
  const ostatnieY = useRef(0)

  useBlokadaPrzewijania(szukajOtwarte)

  // Nagłówek chowa się przy przewijaniu w dół i wraca przy przewijaniu w górę (jak w prototypie).
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0
      const dy = y - ostatnieY.current
      ostatnieY.current = y
      if (y < 80) { setSchowany(false); return }
      if (dy > 6) { setSchowany(true); setMenuKonta(false) }
      else if (dy < -6) setSchowany(false)
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  // Ctrl+K / Cmd+K otwiera wyszukiwarkę z każdego miejsca.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        // Otwarte okno zasłoniłoby wyszukiwarkę, a kursor by do niej przeszedł.
        if (document.querySelector("[aria-modal=true],dialog[open]")) return
        setMenuKonta(false)
        setSzukajOtwarte((v) => !v)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  // Tło hali można wyłączyć w Ustawieniach; czytamy po montażu (SSR rysuje domyślnie z tłem).
  const [tloWlaczone, setTloWlaczone] = useState(true)
  useEffect(() => {
    const czytaj = () => { try { setTloWlaczone(localStorage.getItem(KLUCZ_TLA) !== "0") } catch { /* tryb prywatny — zostaje tło */ } }
    czytaj()
    window.addEventListener(ZDARZENIE_TLA, czytaj)
    return () => window.removeEventListener(ZDARZENIE_TLA, czytaj)
  }, [])

  const zamknijSzukaj = useCallback(() => setSzukajOtwarte(false), [])
  const nazwa = nazwaGracza(gracz)
  // Hasło tymczasowe od admina: zasłaniamy wszystko poza Ustawieniami, gdzie się je zmienia.
  const zmienHaslo = !!gracz?.zmien_haslo && sciezka !== "/ustawienia"

  return (
    <div className="vm">
      <ToastProvider>
        {zmienHaslo ? <WymusZmianeHasla /> : null}
        {tlo && tloWlaczone ? <TloHali /> : null}

        <header inert={zmienHaslo} className={`hdr ${schowany && !szukajOtwarte ? "hid" : ""}`} onFocus={() => setSchowany(false)} onKeyDown={(e) => { if (e.key === "Escape") setMenuKonta(false) }}>
          <div className="hdri">
            <Link href={admin ? "/admin" : "/pulpit"} className="brand" aria-label={admin ? "ESCO VolleyManager, panel admina: pulpit" : "ESCO VolleyManager, strona główna"}>
              <span className="brlogo"><EscoLogo /></span>
              <span className="brsep" aria-hidden="true" />
              <span className="brtx"><b>VOLLEY</b>MANAGER</span>
            </Link>

            <nav className="hnav" aria-label={admin ? "Sekcje panelu admina" : "Główna nawigacja"}>
              {zakladki.map((z) => (
                <Link key={z.k} href={z.href} prefetch className={`nl ${biezaca === z.k ? "on" : ""}`} aria-current={biezaca === z.k ? "page" : undefined}>
                  {z.l}
                  {z.k === "ogloszenia" && licznikOgloszen > 0 ? <span className="nlb" aria-label={`${licznikOgloszen} nowe`}>{licznikOgloszen}</span> : null}
                  {z.k === "admin-mecze" && licznikRozliczen > 0 ? <span className="cnt" aria-label={`Do rozliczenia: ${licznikRozliczen}`}>{licznikRozliczen}</span> : null}
                  {z.k === "admin-zawodnicy" && licznikAkceptacji > 0 ? <span className="cnt" aria-label={`Do akceptacji: ${licznikAkceptacji}`}>{licznikAkceptacji}</span> : null}
                </Link>
              ))}
            </nav>

            <div className="hr">
              <button
                type="button"
                className="hsb"
                aria-label="Szukaj (Ctrl+K)"
                aria-expanded={szukajOtwarte}
                aria-controls="vm-szukaj"
                onClick={() => { setMenuKonta(false); setSzukajOtwarte((v) => !v) }}
              >
                <Search className="i i20" aria-hidden="true" />
              </button>

              {czyAdmin(gracz) ? (
                <div role="group" aria-label="Widok aplikacji" className="seg hseg">
                  {admin ? <Link href="/pulpit" className="sg">Zawodnik</Link> : <span className="sg on" aria-current="page">Zawodnik</span>}
                  {admin ? <span className="sg on" aria-current="page">Admin</span> : <Link href="/admin" className="sg">Admin</Link>}
                </div>
              ) : null}

              {gracz ? (
                <div style={{ position: "relative" }}>
                  <button type="button" className="ub" aria-label={`Konto: ${nazwa}`} aria-expanded={menuKonta} aria-haspopup="true" onClick={() => { setSzukajOtwarte(false); setMenuKonta((v) => !v) }}>
                    <Awatar nazwa={nazwa} rozmiar="sm" />
                  </button>
                  {menuKonta ? (
                    <div className="dd ddr" role="group" aria-label="Konto">
                      <div className="ddh">
                        <span style={{ fontWeight: 500 }}>{nazwa}</span>
                        <span className="ddd">{gracz.email ?? (czyAdmin(gracz) ? "Administrator" : "Zawodnik")}</span>
                      </div>
                      <Link href={admin ? "/admin/ustawienia" : "/ustawienia"} className="ddi" onClick={() => setMenuKonta(false)}>
                        <Settings2 className="i i18" aria-hidden="true" style={{ color: "var(--tx3)" }} />
                        <span className="ddl">
                          <span className="ddt">Ustawienia</span>
                          <span className="ddd">Profil, hasło i powiadomienia</span>
                        </span>
                      </Link>
                      {admin ? (
                        <Link href="/admin/zgloszenia" className="ddi" onClick={() => setMenuKonta(false)}>
                          <Inbox className="i i18" aria-hidden="true" style={{ color: "var(--tx3)" }} />
                          <span className="ddl"><span className="ddt">Zgłoszenia grup</span></span>
                        </Link>
                      ) : null}
                      <button type="button" className="ddi out" onClick={() => { if (graczPodgladu) return setMenuKonta(false); setBladWylogowania(false); void sesja.wyloguj().then((ok) => (ok ? setMenuKonta(false) : setBladWylogowania(true))) }}>
                        <LogOut className="i i18" aria-hidden="true" />
                        <span className="ddl"><span className="ddt">Wyloguj się</span>{bladWylogowania ? <span className="ddd" role="alert">Brak połączenia. Dalej jesteś zalogowany.</span> : null}</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : wczytano ? (
                <Link href={`/logowanie?dalej=${encodeURIComponent(sciezka)}`} className="pillb">Zaloguj się</Link>
              ) : null}
            </div>
          </div>
        </header>
        {menuKonta ? <button type="button" className="ovc" tabIndex={-1} aria-label="Zamknij menu konta" onClick={() => setMenuKonta(false)} /> : null}
        <div className="hsp" aria-hidden="true" />

        {szukajOtwarte ? <Wyszukiwarka onZamknij={zamknijSzukaj} szukaj={szukaj} admin={admin} /> : null}

        <Siec />
        <main inert={zmienHaslo} className="vmain">{children}</main>

        {/* Jedna zakładka (panel admina na start) nie potrzebuje dolnego paska. */}
        {zakladki.length > 1 ? <nav inert={zmienHaslo} className="bnav" aria-label={admin ? "Sekcje panelu admina" : "Główna nawigacja"}>
          {zakladki.map((z) => {
            const Ikona = z.ikona
            return (
              <Link key={z.k} href={z.href} prefetch className={`bni ${biezaca === z.k ? "on" : ""}`} aria-current={biezaca === z.k ? "page" : undefined}>
                <span className="bnic"><Ikona className="i i20" aria-hidden="true" /></span>
                {z.l}
                {z.k === "ogloszenia" && licznikOgloszen > 0 ? <span className="nlb" aria-label={`${licznikOgloszen} nowe`}>{licznikOgloszen}</span> : null}
                  {z.k === "admin-mecze" && licznikRozliczen > 0 ? <span className="cnt" aria-label={`Do rozliczenia: ${licznikRozliczen}`}>{licznikRozliczen}</span> : null}
                  {z.k === "admin-zawodnicy" && licznikAkceptacji > 0 ? <span className="cnt" aria-label={`Do akceptacji: ${licznikAkceptacji}`}>{licznikAkceptacji}</span> : null}
              </Link>
            )
          })}
        </nav> : null}
      </ToastProvider>
    </div>
  )
}
