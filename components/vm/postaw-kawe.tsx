"use client"

/**
 * PostawKawe — karta „Postaw kawę” (wsparcie autora appki BLIK-iem na telefon)
 *
 * Co to jest: dyskretna karta na dole ekranu Ustawień z numerem telefonu do przelewu BLIK
 * i przyciskiem „Kopiuj numer”. Bez zewnętrznych stron i bez płatności w appce — tylko numer.
 * Eksportuje: PostawKawe({ telefon, odbiorca }).
 * Używany przez: app/ustawienia/ustawienia-ekran.tsx (prop `kawa` z app/ustawienia/page.tsx).
 * Uwagi:
 * - Numer przychodzi z serwera ze zmiennej KAWA_BLIK_TELEFON (opcjonalnie KAWA_BLIK_ODBIORCA),
 *   a nie z kodu — repo jest publiczne. Bez zmiennej karta się nie pokazuje.
 * - Kopiujemy same cyfry (bez spacji), bo tak wkleja się je w aplikacji banku.
 */
import { Coffee, Copy } from "lucide-react"
import { PrzyciskOdRazu } from "@/components/vm/przycisk-akcji"
import { useToast } from "@/components/vm/ui"

/** „+48600100200” → „+48 600 100 200” — czytelniej do przepisania z ekranu. */
function formatuj(tel: string) {
  const cyfry = tel.replace(/[^\d+]/g, "")
  const plus = cyfry.startsWith("+") ? cyfry.slice(0, 3) + " " : ""
  const reszta = plus ? cyfry.slice(3) : cyfry
  return plus + reszta.replace(/(\d{3})(?=\d)/g, "$1 ")
}

export function PostawKawe({ telefon, odbiorca }: { telefon: string; odbiorca?: string | null }) {
  const toast = useToast()
  const doSchowka = telefon.replace(/[^\d+]/g, "")

  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(doSchowka)
      toast("ok", "Numer skopiowany — wklej go w przelewie na telefon (BLIK).")
      return true
    } catch {
      toast("err", "Nie udało się skopiować — przepisz numer z ekranu.")
      return false
    }
  }

  return (
    <section className="card" aria-labelledby="u-kawa" style={{ padding: 24, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 24px" }}>
      <div style={{ flex: "1 1 220px" }}>
        <h3 id="u-kawa" className="h3" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Coffee className="i" aria-hidden="true" />Postaw kawę
        </h3>
        <p className="mut" style={{ margin: "4px 0 0", fontSize: 14 }}>
          Appkę rozwijamy po godzinach. Jeśli Ci się przydaje, możesz postawić kawę przelewem BLIK na telefon
          {odbiorca ? <> ({odbiorca})</> : null}. Dobrowolnie, w dowolnej kwocie.
        </p>
      </div>
      <div className="num" style={{ fontSize: 24, lineHeight: 1, whiteSpace: "nowrap" }} aria-label={`Numer telefonu do BLIK: ${formatuj(telefon)}`}>
        {formatuj(telefon)}
      </div>
      <PrzyciskOdRazu wariant="b2" ikona={Copy} gotowe="Skopiowano" onWykonaj={kopiuj}>Kopiuj numer</PrzyciskOdRazu>
    </section>
  )
}
