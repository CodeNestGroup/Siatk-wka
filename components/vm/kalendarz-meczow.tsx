"use client"

/**
 * Karta „Mecze w kalendarzu” (Ustawienia zawodnika)
 *
 * Co to jest: przełącznik osobistego kalendarza meczów, dodanie go do telefonu i kopiowanie linku.
 * Eksportuje: KalendarzMeczow({ poczatkowy }).
 * Używany przez: app/ustawienia/ustawienia-ekran.tsx.
 * Uwagi:
 * - iPhone, iPad i Mac otwierają adres webcal:// systemowym oknem subskrypcji. Kalendarz Google na Androidzie nie
 *   przyjmuje linków, więc tam pokazujemy instrukcję na komputer.
 * - Rodzaj urządzenia sprawdzamy dopiero w przeglądarce (useEffect), żeby HTML z serwera się nie różnił.
 */
import { useEffect, useState } from "react"
import { CalendarPlus, Copy } from "lucide-react"
import type { StanKalendarza } from "@/lib/kalendarz-meczow"
import { PrzyciskOdRazu } from "@/components/vm/przycisk-akcji"
import { Przelacznik, useToast } from "@/components/vm/ui"

export function KalendarzMeczow({ poczatkowy }: { poczatkowy: StanKalendarza }) {
  const toast = useToast()
  const [stan, setStan] = useState(poczatkowy)
  const [zapis, setZapis] = useState(false)
  const [apple, setApple] = useState<boolean | null>(null)
  useEffect(() => setApple(/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)), [])

  async function przelacz(wlaczony: boolean) {
    if (zapis) return
    setZapis(true)
    try {
      const r = await fetch("/api/kalendarz/subskrypcja", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ wlaczony }) })
      const d = (await r.json().catch(() => null)) as (StanKalendarza & { blad?: string }) | null
      if (!r.ok || !d) { toast("err", d?.blad ?? "Nie udało się zapisać zmian."); return }
      setStan(d)
      if (!wlaczony) toast("ok", "Wyłączono. Mecze znikną z kalendarza przy następnym odświeżeniu.")
    } catch {
      toast("err", "Brak połączenia. Spróbuj ponownie.")
    } finally {
      setZapis(false)
    }
  }

  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(window.location.origin + stan.sciezka)
      toast("ok", "Skopiowano link do kalendarza.")
      return true
    } catch {
      toast("err", "Nie udało się skopiować linku.")
      return false
    }
  }

  return (
    <section className="card" aria-labelledby="u6" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
      <h3 id="u6" className="h3">Mecze w kalendarzu</h3>
      <Przelacznik wlaczony={stan.wlaczony} onZmiana={przelacz} etykieta="Mój kalendarz meczów" opis="Mecze z Twoim zapisem same trafiają do kalendarza telefonu." />
      {stan.sciezka && apple !== null ? (
        <>
          {apple ? null : (
            <ol className="mut" style={{ margin: 0, paddingLeft: 20, listStyle: "decimal", fontSize: 14, lineHeight: 1.6 }}>
              <li>Otwórz te ustawienia na komputerze i skopiuj link.</li>
              <li>Wejdź na calendar.google.com. Przy „Inne kalendarze” kliknij plus i wybierz „Z adresu URL”.</li>
              <li>Wklej link i dodaj kalendarz. Mecze pojawią się też w telefonie z tym samym kontem Google.</li>
            </ol>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {apple ? <a className="b2" href={`webcal://${window.location.host}${stan.sciezka}`} style={{ textDecoration: "none" }}><CalendarPlus className="i i18" aria-hidden="true" />Dodaj do kalendarza</a> : null}
            <PrzyciskOdRazu wariant="b2" ikona={Copy} gotowe="Skopiowano" onWykonaj={kopiuj}>Kopiuj link</PrzyciskOdRazu>
          </div>
          <p className="mut3" style={{ margin: 0, fontSize: 13 }}>
            Zmiany dochodzą z opóźnieniem, w Google nawet po dobie. O odwołaniu meczu szybciej powie powiadomienie z appki.
            Link jest tylko dla Ciebie: kto go ma, widzi daty i miejsca Twoich meczów.
          </p>
        </>
      ) : null}
    </section>
  )
}
