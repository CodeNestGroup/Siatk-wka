"use client"

/**
 * Błąd całej appki — gdy wysypie się app/layout.tsx
 *
 * Co to jest: ostatnia siatka bezpieczeństwa; zastępuje layout, więc sama daje <html>, <body> i style.
 * Używa: components/vm/ekran-bledu.tsx.
 */
import "./globals.css"
import "./nowy-wyglad.css"
import { EkranBledu } from "@/components/vm/ekran-bledu"

export default function BladAppki({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pl">
      <body>
        <title>ESCO VolleyManager</title>
        <EkranBledu tytul="Nie udało się wczytać appki" opis="Sprawdź internet i spróbuj ponownie. Jeśli to się powtarza, napisz do administratora grupy." onPonow={() => retry()} />
      </body>
    </html>
  )
}
