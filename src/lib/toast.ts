// Moduł do wyświetlania powiadomień (toast) za pomocą zdarzeń systemowych.
import { DeviceEventEmitter } from 'react-native';

export const TOAST_EVENT = 'app-toast';

export type ToastPayload = { id: number; message: string; icon: string };

let counter = 0;

// Wysyła zdarzenie z treścią i ikoną powiadomienia.
export function showToast(message: string, icon: string = 'checkmark-circle') {
  counter += 1;
  DeviceEventEmitter.emit(TOAST_EVENT, { id: counter, message, icon } as ToastPayload);
}
