// Moduł obsługujący wibracje za pomocą expo-haptics.
import * as Haptics from 'expo-haptics';

function safeHaptic(run: () => Promise<void>) {
  run().catch(() => {});
}

// Wywołuje lekką wibrację typu impact.
export function tapHaptic() {
  safeHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

// Sygnalizuje sukces poprzez odpowiedni typ powiadomienia.
export function successHaptic() {
  safeHaptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}
