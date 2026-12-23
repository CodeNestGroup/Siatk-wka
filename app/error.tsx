"use client"

/**
 * Błąd ekranu — gdy strona się wysypie albo baza nie odpowie przy wczytywaniu
 *
 * Co to jest: granica błędów Next.js dla wszystkich ekranów. „Spróbuj ponownie” wczytuje ekran jeszcze raz.
 * Używa: components/vm/ekran-bledu.tsx. Błędy samego app/layout.tsx łapie app/global-error.tsx.
 */
import { useEffect } from "react"
import { EkranBledu } from "@/components/vm/ekran-bledu"

export default function Blad({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error) }, [error])
  return <EkranBledu tytul="Nie udało się wczytać ekranu" opis="Sprawdź internet i spróbuj ponownie. Jeśli to się powtarza, napisz do administratora grupy." onPonow={() => retry()} />
}
