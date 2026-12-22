"use client"

/**
 * Co to jest: zgłoszenie grupy na darmowy miesiąc z prośbą o cenę. Pod polami widać gotową wiadomość, dokładnie taką,
 *   jaka trafi do poczty albo schowka. Zmieniona odpowiedź zaznacza się w niej żółtym markerem.
 * Eksportuje: Zapytanie.
 * Robi: przygotowuje tę samą wiadomość dla programu pocztowego i schowka.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi: dane zostają w przeglądarce do czasu przekazania ich do poczty lub schowka.
 * Bez NEXT_PUBLIC_VOLLEYMANAGER_KONTAKT dostępne jest tylko kopiowanie.
 */
import { useState } from "react"
import { ArrowUpRight, Copy } from "lucide-react"
import { Odbijanka } from "./odbijanka"

const ADRES = process.env.NEXT_PUBLIC_VOLLEYMANAGER_KONTAKT?.trim()
if (process.env.NODE_ENV === "development" && !ADRES) {
  console.warn("Brak NEXT_PUBLIC_VOLLEYMANAGER_KONTAKT. W ofercie dostępne jest tylko kopiowanie.")
}

export function Zapytanie() {
  const [ile, ustawIle] = useState("12–15")
  const [kiedy, ustawKiedy] = useState("raz w tygodniu")
  const [grupa, ustawGrupe] = useState("")
  const [miasto, ustawMiasto] = useState("")
  const [otwarto, ustawOtwarto] = useState(false)
  const [wynik, ustawWynik] = useState<"sukces" | "blad" | null>(null)

  // Każdy wiersz to [przed, odpowiedź, po]. Z tego samego zapisu powstaje podgląd i wysyłany tekst.
  const wiersze = [
    ["Dzień dobry,"],
    ["chcemy wypróbować VolleyManagera przez darmowy miesiąc."],
    ["Prosimy też o cenę na dalszy czas."],
    ["Liczba zawodników: ", ile],
    ["Gramy ", kiedy, "."],
    grupa.trim() && ["Grupa: ", grupa.trim()],
    miasto.trim() && ["Miasto: ", miasto.trim()],
  ].filter(w => Array.isArray(w))
  const tekst = wiersze.map(w => w.join("")).join("\r\n")
  const mailto = ADRES && `mailto:${ADRES}?subject=${encodeURIComponent("VolleyManager: darmowy miesiąc próbny")}&body=${encodeURIComponent(tekst)}`

  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(tekst)
      ustawWynik("sukces")
    } catch {
      ustawWynik("blad")
    }
  }

  return (
    <div className="os-zap-obszar" data-wejdz="karta">
      <Odbijanka />
      <form className="os-zap" aria-label="Zgłoszenie grupy na darmowy miesiąc" onSubmit={(e) => e.preventDefault()}
        onChange={() => {
          ustawWynik(null)
          ustawOtwarto(false)
        }}>
        <div className="os-zap-pola">
          <label>
            Liczba zawodników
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
          <label>
            Nazwa grupy (opcjonalnie)
            <input value={grupa} maxLength={80} onChange={(e) => ustawGrupe(e.target.value)} />
          </label>
          <label>
            Miasto (opcjonalnie)
            <input value={miasto} maxLength={60} onChange={(e) => ustawMiasto(e.target.value)} />
          </label>
        </div>
        <p className="os-list" aria-label="Treść wiadomości">
          {wiersze.map(([przed, odpowiedz, po]) => (
            <span key={przed}>
              {przed}
              {/* Pola tekstowe zaznaczamy raz, listy przy każdej zmianie. Inaczej marker migałby przy pisaniu. */}
              {odpowiedz && <mark key={przed === "Grupa: " || przed === "Miasto: " ? przed : odpowiedz}>{odpowiedz}</mark>}
              {po}
            </span>
          ))}
        </p>
        <div className="os-zap-akcje">
          {mailto && (
            <a className="os-btn os-btn-zolty" href={mailto} onClick={() => ustawOtwarto(true)}>
              Otwórz wiadomość e-mail <span className="os-btn-ikona"><ArrowUpRight aria-hidden="true" /></span>
            </a>
          )}
          <button type="button" className={`os-btn ${mailto ? "os-btn-drugi" : "os-btn-zolty"}`} onClick={kopiuj}>
            <Copy aria-hidden="true" /> Skopiuj treść
          </button>
        </div>
        <div role="status">
          {!ADRES && <p>Adres kontaktowy pojawi się wkrótce.</p>}
          {ADRES && otwarto && <p>Nie otworzyła się poczta? Skopiuj treść i wyślij na: <strong>{ADRES}</strong></p>}
          {wynik === "sukces" && <p>Skopiowano treść zapytania.</p>}
          {wynik === "blad" && (
            <label>
              Nie udało się skopiować. Zaznacz i skopiuj treść ręcznie.
              <textarea readOnly rows={6} value={tekst} onFocus={(e) => e.target.select()} />
            </label>
          )}
        </div>
        <p>O tym, jak przetwarzamy dane, przeczytasz w <a href="/polityka-prywatnosci">polityce prywatności</a>.</p>
      </form>
    </div>
  )
}
