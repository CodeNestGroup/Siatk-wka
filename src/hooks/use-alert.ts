// Hook do zarządzania stanem powiadomień (alertów) w aplikacji.
import { useCallback, useState } from 'react';

// Definicja typów dostępnych powiadomień systemowych.
export type AlertType = 'error' | 'success' | 'info';

// Struktura stanu aktualnie wyświetlanego okna dialogowego.
type AlertState = {
  visible: boolean;
  title: string;
  message: string;
  type?: AlertType;
  confirmText?: string;
  cancelText?: string;
  onClose?: () => void;
  onCancel?: () => void;
};

// Domyślny stan ukryty dla komponentu alertu.
const HIDDEN: AlertState = { visible: false, title: '', message: '' };

// Hook udostępniający metody wywoływania i konfigurację alertów.
export function useAlert() {
  const [state, setState] = useState<AlertState>(HIDDEN);

  // Wyświetla proste powiadomienie z opcjonalnym zamknięciem.
  const showAlert = useCallback((title: string, message: string, onClose?: () => void, type?: AlertType) => {
    setState({ visible: true, title, message, type, onClose });
  }, []);

  // Wyświetla okno potwierdzenia z dwoma przyciskami akcji.
  const showConfirm = useCallback(
    (title: string, message: string, confirmText: string, onConfirm: () => void, cancelText = 'Anuluj') => {
      setState({ visible: true, title, message, confirmText, cancelText, onClose: onConfirm, onCancel: () => undefined });
    },
    []
  );

  // Przygotowuje obiekty propsów dla komponentu UI alertu.
  const alertProps = {
    visible: state.visible,
    title: state.title,
    message: state.message,
    type: state.type,
    confirmText: state.confirmText,
    cancelText: state.cancelText,
    onClose: () => {
      const callback = state.onClose;
      setState(HIDDEN);
      callback?.();
    },
    onCancel: state.onCancel
      ? () => {
          const callback = state.onCancel;
          setState(HIDDEN);
          callback?.();
        }
      : undefined,
  };

  return { showAlert, showConfirm, alertProps };
}
