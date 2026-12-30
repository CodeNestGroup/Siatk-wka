/**
 * Co to jest: ratunek dla formularza, który ktoś wypełnił, zanim wczytały się skrypty (wolna sieć).
 * Eksportuje: useWczesneDane(odczytaj) — zwraca ref i action do wstawienia w <form>.
 * Używany przez: app/logowanie/page.tsx, app/rejestracja/page.tsx, app/wyprobuj/formularz-proby.tsx.
 * Uwagi:
 * - React nie zauważa tekstu wpisanego przed startem. Pola wyglądały na pełne, a appka pisała „Wpisz hasło”.
 *   Dlatego `odczytaj` przepisuje pola do stanu od razu po starcie.
 * - Kliknięcie przed startem przeładowywało stronę i kasowało wszystko. Przy funkcji w `action` React sam wstrzymuje
 *   takie wysłanie i powtarza je po starcie. Później każde wysłanie obsługuje onSubmit, a action nie jest wołane.
 */
import { useLayoutEffect, useRef } from "react"

export function useWczesneDane(odczytaj: (formularz: HTMLFormElement) => void) {
  const ref = useRef<HTMLFormElement>(null)
  // Layout, nie zwykły efekt: stan musi być gotowy, zanim React powtórzy wstrzymane wysłanie.
  useLayoutEffect(() => {
    if (ref.current) odczytaj(ref.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tylko raz, przy starcie
  }, [])
  return { ref, action: () => ref.current?.requestSubmit() }
}
