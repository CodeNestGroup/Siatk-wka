import { useCallback, useState } from 'react';

type AlertState = { visible: boolean; title: string; message: string; onClose?: () => void };

/**
 * Stan okna CustomAlert w jednym miejscu (wcześniej ta sama obsługa była w kilku ekranach).
 * Użycie: `const { showAlert, alertProps } = useAlert();` i `<CustomAlert {...alertProps} />`.
 * `onClose` z showAlert wykona się po zamknięciu okna (np. powrót do poprzedniego ekranu).
 */
export function useAlert() {
  const [state, setState] = useState<AlertState>({ visible: false, title: '', message: '' });

  // Stała referencja — można ją bezpiecznie podać w zależnościach useCallback/useEffect.
  const showAlert = useCallback((title: string, message: string, onClose?: () => void) => {
    setState({ visible: true, title, message, onClose });
  }, []);

  const alertProps = {
    visible: state.visible,
    title: state.title,
    message: state.message,
    onClose: () => {
      const callback = state.onClose;
      setState((s) => ({ ...s, visible: false, onClose: undefined }));
      callback?.();
    },
  };

  return { showAlert, alertProps };
}
