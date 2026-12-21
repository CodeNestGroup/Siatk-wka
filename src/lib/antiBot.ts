// Hook do weryfikacji użytkownika jako człowieka (honeypot + czas + suwak).
import { useCallback, useRef, useState } from 'react';

// Minimalny czas wymagany na wypełnienie formularza przed weryfikacją.
const MIN_FILL_MS = 3000;

// Główny hook zarządzający stanem weryfikacji i resetowaniem widgetu.
export function useHumanCheck() {
  const startedAtRef = useRef(Date.now());
  const [honeypot, setHoneypot] = useState('');
  const [sliderVerified, setSliderVerified] = useState(false);
  const [widgetResetKey, setWidgetResetKey] = useState(0);

  // Resetuje licznik czasu i stan suwaka, wymuszając ponowne wypełnienie.
  const regenerate = useCallback(() => {
    startedAtRef.current = Date.now();
    setSliderVerified(false);
    setWidgetResetKey((k) => k + 1);
  }, []);

  // Sprawdza poprawność danych: puste pole honeypot, odpowiedni czas i aktywny suwak.
  const verifyHuman = useCallback((): boolean => {
    if (honeypot.trim().length > 0) return false;
    if (Date.now() - startedAtRef.current < MIN_FILL_MS) return false;
    return sliderVerified;
  }, [honeypot, sliderVerified]);

  return { honeypot, setHoneypot, sliderVerified, setSliderVerified, widgetResetKey, verifyHuman, regenerate };
}
