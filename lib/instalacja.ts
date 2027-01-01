/**
 * Instalacja appki na telefonie
 *
 * Co to jest: rozpoznanie urządzenia i przechwycenie zgody Chrome na instalację appki.
 * Eksportuje: System, jakiSystem, czyZainstalowana, zainstalujSama.
 * Używany przez: components/vm/instalacja-appki.tsx, components/pwa/service-worker-register.tsx
 * (sam import, żeby nasłuch działał od wejścia na dowolny ekran).
 * Uwagi: Chrome na Androidzie wysyła `beforeinstallprompt` raz na wczytanie strony, często długo przed
 * wejściem w ustawienia. Dlatego zapamiętujemy je tutaj, a nie w komponencie z przyciskiem.
 * Safari nie ma takiego zdarzenia, więc iPhone dostaje pokaz krok po kroku.
 */

export type System = "iphone" | "android" | "komputer"

type ZgodaNaInstalacje = Event & { prompt: () => Promise<unknown> }

let zgoda: ZgodaNaInstalacje | null = null

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    // Na komputerze zostawiamy Chrome jego własne zachowanie.
    if (jakiSystem() !== "android") return
    e.preventDefault()
    zgoda = e as ZgodaNaInstalacje
  })
  window.addEventListener("appinstalled", () => { zgoda = null })
}

export function jakiSystem(): System {
  const ua = navigator.userAgent
  if (/android/i.test(ua)) return "android"
  // iPad podaje się za Maca, zdradza go dopiero ekran dotykowy.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone"
  return "komputer"
}

/** Czy appka działa już z ekranu głównego. */
export function czyZainstalowana(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true
}

/** Otwiera systemowe okno instalacji. false = przeglądarka go nie daje i trzeba pokazać instrukcję. */
export async function zainstalujSama(): Promise<boolean> {
  const z = zgoda
  if (!z) return false
  zgoda = null // jednego zdarzenia można użyć tylko raz
  try {
    await z.prompt()
    return true
  } catch {
    return false
  }
}
