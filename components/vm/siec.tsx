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
 * Używany przez: components/vm/app-shell.tsx.
 * Uwagi: fetch owijamy raz na całą appkę (AppShell montuje się na każdym ekranie od nowa),
 *   a router podmieniamy przy każdym montowaniu. Logowanie i tak robi pełne przeładowanie strony.
 *   Zapytania do /api bez odpowiedzi przerywamy po 30 s.
 */
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { WifiOff } from "lucide-react"

let odswiez: (() => void) | null = null
let owiniety = false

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
      if (r.ok && metoda !== "GET" && metoda !== "HEAD" && sciezka.startsWith("/api/") && !sciezka.startsWith("/api/push/")) odswiez?.()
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
    odswiez = () => router.refresh()
  }, [router])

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
