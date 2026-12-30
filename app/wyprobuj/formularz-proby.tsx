"use client"

/**
 * Co to jest: formularz zgłoszenia grupy na /wyprobuj i potwierdzenie po wysłaniu.
 * Eksportuje: FormularzProby. Używany przez: app/wyprobuj/page.tsx.
 * Robi: sprawdza pola (lib/zgloszenie-grupy.ts, to samo sprawdza serwer) i wysyła je do POST /api/wyprobuj.
 * Uwagi:
 * - Błędy pól pokazują się po pierwszej próbie wysłania, a fokus trafia na pierwsze złe pole.
 * - Pole „strona” to pułapka na boty, jak w rejestracji.
 * - Dane wpisane i wysłane, zanim wczyta się JS, nie giną ani nie trafiają do adresu strony (useWczesneDane).
 */
import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from "react"
import { ArrowUpRight } from "lucide-react"
import { useWczesneDane } from "@/components/vm/use-wczesne-dane"
import { sprawdzZgloszenie, type BledyZgloszenia, type PolaZgloszenia } from "@/lib/zgloszenie-grupy"

const POLA: { k: keyof PolaZgloszenia; l: string; atrybuty: InputHTMLAttributes<HTMLInputElement> }[] = [
  { k: "imie", l: "Imię", atrybuty: { autoComplete: "given-name", maxLength: 80 } },
  { k: "email", l: "E-mail", atrybuty: { type: "email", autoComplete: "email", maxLength: 254 } },
  { k: "grupa", l: "Nazwa grupy (opcjonalnie)", atrybuty: { required: false, autoComplete: "off", maxLength: 80 } },
  { k: "ile", l: "Liczba zawodników", atrybuty: { inputMode: "numeric", autoComplete: "off", maxLength: 3 } },
]

export function FormularzProby() {
  const [pola, ustawPola] = useState<PolaZgloszenia>({ imie: "", email: "", grupa: "", ile: "" })
  const [strona, ustawStrone] = useState("")
  const [bledy, ustawBledy] = useState<BledyZgloszenia>({})
  const [blad, ustawBlad] = useState<string | null>(null)
  const [stan, ustawStan] = useState<"pisze" | "wysyla" | "gotowe">("pisze")
  const wczesne = useWczesneDane((f) => {
    const dane = new FormData(f), wartosc = (k: string) => String(dane.get(k) ?? "")
    ustawPola({ imie: wartosc("imie"), email: wartosc("email"), grupa: wartosc("grupa"), ile: wartosc("ile") })
    ustawStrone(wartosc("strona"))
  })
  const potwierdzenie = useRef<HTMLHeadingElement>(null)

  // Formularz znika razem z przyciskiem, więc fokus przenosimy na potwierdzenie. Czytnik od razu je przeczyta.
  useEffect(() => {
    if (stan === "gotowe") potwierdzenie.current?.focus()
  }, [stan])

  function pokazBledy(nowe: BledyZgloszenia) {
    ustawBledy(nowe)
    const pierwsze = POLA.find(({ k }) => nowe[k])
    if (pierwsze) wczesne.ref.current?.querySelector<HTMLInputElement>(`#wy-${pierwsze.k}`)?.focus()
  }

  async function wyslij(e: FormEvent) {
    e.preventDefault()
    if (stan !== "pisze") return
    ustawBlad(null)
    const nowe = sprawdzZgloszenie(pola).bledy
    pokazBledy(nowe)
    if (Object.keys(nowe).length) return

    ustawStan("wysyla")
    try {
      const odp = await fetch("/api/wyprobuj", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...pola, strona }),
        signal: AbortSignal.timeout?.(30_000), // jak w logowaniu
      })
      if (odp.ok) return ustawStan("gotowe")
      const tresc = (await odp.json().catch(() => null)) as { blad?: string; bledy?: BledyZgloszenia } | null
      ustawBlad(tresc?.blad ?? "Nie udało się wysłać zgłoszenia. Spróbuj ponownie za chwilę.")
      if (tresc?.bledy) pokazBledy(tresc.bledy)
    } catch {
      ustawBlad("Brak połączenia. Sprawdź internet i spróbuj ponownie.")
    }
    ustawStan("pisze")
  }

  if (stan === "gotowe") {
    return (
      <div className="os-zap wy-gotowe">
        <h2 ref={potwierdzenie} tabIndex={-1}>Mamy to. Odezwiemy się w&nbsp;ciągu 24&nbsp;godzin.</h2>
      </div>
    )
  }

  return (
    <form {...wczesne} className="os-zap" noValidate aria-label="Zgłoszenie grupy" aria-busy={stan === "wysyla"} onSubmit={wyslij}>
      {POLA.map(({ k, l, atrybuty }) => (
        <div className="wy-pole" key={k}>
          <label htmlFor={`wy-${k}`}>{l}</label>
          <input
            required {...atrybuty} id={`wy-${k}`} name={k} value={pola[k]}
            aria-invalid={!!bledy[k]} aria-describedby={bledy[k] ? `wy-${k}-blad` : undefined}
            onChange={(e) => {
              ustawPola({ ...pola, [k]: e.target.value })
              if (bledy[k]) ustawBledy({ ...bledy, [k]: undefined })
            }}
          />
          {bledy[k] && <p className="wy-blad" id={`wy-${k}-blad`}>{bledy[k]}</p>}
        </div>
      ))}
      <div className="wy-pulapka" aria-hidden="true">
        <label>Strona<input name="strona" tabIndex={-1} autoComplete="off" value={strona} onChange={(e) => ustawStrone(e.target.value)} /></label>
      </div>
      <button type="submit" className="os-btn os-btn-zolty" aria-disabled={stan === "wysyla"}>
        {stan === "wysyla" ? "Wysyłam…" : "Wyślij zgłoszenie"}
        <span className="os-btn-ikona"><ArrowUpRight aria-hidden="true" /></span>
      </button>
      <div role="alert">{blad && <p className="wy-blad">{blad}</p>}</div>
      <p>Co robimy z tymi danymi? <a href="/polityka-prywatnosci" target="_blank" rel="noopener">Polityka prywatności</a></p>
    </form>
  )
}
