"use client"

/**
 * Formularz „Zapytaj o cenę” na końcu /o-aplikacji
 *
 * Co to jest: dwa pola (wielkość grupy, jak często gracie) składają gotową treść zapytania;
 *   przycisk otwiera ją w programie pocztowym, drugi kopiuje do schowka.
 * Eksportuje: Zapytanie().
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Nic nie idzie na nasz serwer i nic nie zapisujemy — wysyła dopiero użytkownik w swojej poczcie.
 * - Adres z NEXT_PUBLIC_VOLLEYMANAGER_KONTAKT; bez niej przykładowy w domenie .example (zarezerwowanej,
 *   nikt jej nie przejmie) i podpis „adres przykładowy”. Prawdziwy adres ustawić przed publikacją.
 */
import { useState, type CSSProperties } from "react"
import { ArrowUpRight, Check, Copy } from "lucide-react"

const odbiorca = process.env.NEXT_PUBLIC_VOLLEYMANAGER_KONTAKT?.trim()
const ADRES = odbiorca || "kontakt@volleymanager.example"

export function Zapytanie() {
  const [ile, ustawIle] = useState("12–15")
  const [kiedy, ustawKiedy] = useState("raz w tygodniu")
  const [wynik, ustawWynik] = useState("")
  const tekst = `Dzień dobry, proszę o wycenę ESCO VolleyManager dla grupy ${ile} osób. Gramy ${kiedy}. Jak możemy zacząć?`
  const mailto = `mailto:${ADRES}?subject=${encodeURIComponent("ESCO VolleyManager — wycena")}&body=${encodeURIComponent(tekst)}`

  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(tekst)
      ustawWynik("Skopiowano treść zapytania.")
    } catch {
      ustawWynik("Nie udało się skopiować. Zaznacz treść powyżej.")
    }
  }

  return (
    <div className="os-zap os-wejdz" style={{ "--d": 1 } as CSSProperties}>
      <div className="os-zap-pola" onChange={() => ustawWynik("")}>
        <label>
          Liczba osób
          <select value={ile} onChange={(e) => ustawIle(e.target.value)}>
            {["do 11", "12–15", "16–20", "21–30", "powyżej 30"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Jak często gracie?
          <select value={kiedy} onChange={(e) => ustawKiedy(e.target.value)}>
            {["raz w tygodniu", "dwa razy w tygodniu", "kilka razy w tygodniu", "nieregularnie"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="os-zap-tekst">{tekst}</p>
      <div className="os-zap-akcje">
        <a className="os-btn" href={mailto}>
          Wyślij zapytanie <span className="os-btn-ikona"><ArrowUpRight aria-hidden="true" /></span>
        </a>
        <button type="button" className="os-btn os-btn-drugi" onClick={kopiuj}>
          {wynik.startsWith("Skopiowano") ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          Kopiuj treść
        </button>
      </div>
      <p className="os-zap-adres">
        {ADRES}
        {!odbiorca && " · adres przykładowy"}
      </p>
      <p className="os-zap-wynik" role="status">{wynik}</p>
    </div>
  )
}
