"use client"

/**
 * Siec — pasek „Brak internetu” i odświeżanie pamięci zakładek po zapisie
 *
 * Co to jest: niewidoczny dodatek do AppShell (plus pasek, gdy nie ma sieci).
 * Eksportuje: Siec.
 * Robi:
 * - Pasek „Brak internetu”: nasłuchuje online/offline przeglądarki. Ekran zostaje, jaki był;
 *   zapis i inne zmiany i tak nie przejdą bez sieci, więc pasek mówi to wprost.
 * - Po każdym udanym zapisie do /api/* (POST/PATCH/PUT/DELETE) woła router.refresh(). Powód:
 *   next.config.mjs trzyma ekrany w pamięci przeglądarki 60 s (experimental.staleTimes), żeby
 *   powrót na zakładkę był natychmiastowy. Bez odświeżenia po zapisie inna zakładka mogłaby
 *   pokazać stan sprzed zmiany (np. Finanse po zapisie na mecz). router.refresh() czyści tę pamięć.
 * - Tak samo po odmowie 404 i 409: mecz lub składka zmieniły się po otwarciu ekranu. Bez tego obok komunikatu
 *   „Mecz jest odwołany” dalej stał przycisk „Zapisz się”.
 * - Po powrocie do appki z tła (i po odzyskaniu sieci) też woła router.refresh(). Bez tego telefon pokazywał
 *   skład sprzed schowania appki, a odwołany mecz wyglądał na aktualny.
 * - Przy zmianie zakładki to samo, najwyżej raz na 10 s. Pamięć 60 s pokazywała skład sprzed cudzego zapisu.
 * - Gdy sesja wygasła albo w drugiej karcie zalogował się ktoś inny, każe nagłówkowi zapytać o konto jeszcze raz.
 * Używany przez: components/vm/app-shell.tsx.
 * Uwagi: fetch owijamy raz na całą appkę (AppShell montuje się na każdym ekranie od nowa),
 *   a router podmieniamy przy każdym montowaniu. Logowanie i tak robi pełne przeładowanie strony.
 *   Zapytania do /api bez odpowiedzi przerywamy po 30 s.
 */
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { WifiOff } from "lucide-react"
import { ZDARZENIE_SESJI } from "./use-sesja"

let odswiez: (() => void) | null = null
let owiniety = false
const ZAKLADKA_MS = 10_000 // starsze dane odświeżamy w tle przy wejściu na ekran
let pobrano = Date.now() // kiedy cała pamięć zakładek była ostatnio świeża; start = pełne wczytanie strony
const MIN_W_TLE_MS = 5000 // krótkie wyjścia (zrzut ekranu, przełączenie okna) nie pytają serwera
let ostatnieKonto: string | null = null // odpowiedź serwera „kto jest zalogowany” z poprzedniego razu, "" = nikt

/**
 * Najpierw lekkie pytanie do serwera: router.refresh() bez sieci przechodzi na pełne wczytanie strony,
 * a tuż po odblokowaniu telefonu sieć często jeszcze nie działa i zamiast appki byłby błąd przeglądarki.
 */
async function odswiezGdyJestSiec(aktualne: () => boolean) {
  for (const czekaj of [0, 1500, 4000]) {
    if (czekaj) await new Promise((ok) => setTimeout(ok, czekaj))
    if (!aktualne() || document.hidden) return
    try {
      const r = await fetch("/api/auth/ja", { cache: "no-store", signal: AbortSignal.timeout?.(8000) })
      const konto = r.ok ? await r.text() : r.status === 401 ? "" : null
      if (konto === null || !aktualne()) return
      if (konto) odswiez?.()
      // Nagłówek sam pyta o konto tylko przy wejściu na ekran. Gdy w drugiej karcie zalogował się ktoś inny, nad jego
      // pieniędzmi zostawało poprzednie imię. Po wygaśnięciu sesji pokaże „Zaloguj się”, a ekran zostaje, bo może
      // na nim być niezapisany tekst.
      if (konto !== ostatnieKonto) window.dispatchEvent(new Event(ZDARZENIE_SESJI))
      ostatnieKonto = konto
      return
    } catch {
      // jeszcze bez sieci, próbujemy ponownie
    }
  }
}

function owinFetch() {
  if (owiniety) return
  owiniety = true
  const oryginal = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    // Telefon „z kreskami”, ale bez danych, czekał kilka minut, a przycisk stał zablokowany bez słowa. Po 30 s ekran dostaje
    // TypeError, jak przy zerwanej sieci, i mówi „Brak połączenia”.
    const limit = typeof input === "string" && input.startsWith("/api/") && !init?.signal ? AbortSignal.timeout?.(30_000) : undefined
    const r = await oryginal(input, limit ? { ...init, signal: limit } : init).catch((e) => { throw limit?.aborted ? new TypeError("Brak odpowiedzi serwera") : e })
    try {
      const metoda = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase()
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
      const sciezka = new URL(url, location.href).pathname
      // Zapis urządzenia do powiadomień (przy każdym otwarciu appki) nie zmienia danych na ekranach.
      const nowyStan = r.ok || r.status === 404 || r.status === 409
      if (nowyStan && metoda !== "GET" && metoda !== "HEAD" && sciezka.startsWith("/api/") && !sciezka.startsWith("/api/push/")) odswiez?.()
      // Sesja wygasła przy otwartej appce. Komunikat mówi „Zaloguj się.”, więc w nagłówku ma być taki przycisk.
      if (r.status === 401 && sciezka.startsWith("/api/") && !sciezka.startsWith("/api/auth/")) window.dispatchEvent(new Event(ZDARZENIE_SESJI))
    } catch {
      // nietypowy adres — po prostu bez odświeżania
    }
    return r
  }
}

export function Siec() {
  const router = useRouter()
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    owinFetch()
    odswiez = () => {
      pobrano = Date.now()
      router.refresh()
    }
  }, [router])

  useEffect(() => {
    let zyje = true, ukrytaOd: number | null = document.hidden ? Date.now() : null
    const wroc = () => { void odswiezGdyJestSiec(() => zyje) }
    // Zakładka z pamięci otwiera się od razu, a świeże dane dochodzą chwilę później.
    if (navigator.onLine && Date.now() - pobrano > ZAKLADKA_MS) wroc()
    const zmiana = () => {
      if (document.hidden) { ukrytaOd = Date.now(); return }
      if (ukrytaOd !== null && Date.now() - ukrytaOd >= MIN_W_TLE_MS) wroc()
      ukrytaOd = null
    }
    // „Wstecz” z obcej strony (np. mapa, kalendarz) oddaje ekran zamrożony w pamięci przeglądarki.
    const zPamieci = (e: PageTransitionEvent) => { if (e.persisted) wroc() }
    document.addEventListener("visibilitychange", zmiana)
    window.addEventListener("pageshow", zPamieci)
    window.addEventListener("online", wroc)
    return () => {
      zyje = false
      document.removeEventListener("visibilitychange", zmiana)
      window.removeEventListener("pageshow", zPamieci)
      window.removeEventListener("online", wroc)
    }
  }, [])

  useEffect(() => {
    const ustaw = () => setOffline(!navigator.onLine)
    ustaw()
    window.addEventListener("online", ustaw)
    window.addEventListener("offline", ustaw)
    return () => {
      window.removeEventListener("online", ustaw)
      window.removeEventListener("offline", ustaw)
    }
  }, [])

  if (!offline) return null
  return (
    <div className="offl" role="status">
      <WifiOff className="i" aria-hidden="true" />
      <span><b>Brak internetu.</b> Widzisz ostatnio wczytane dane — zapisy i zmiany zadziałają po powrocie sieci.</span>
    </div>
  )
}
