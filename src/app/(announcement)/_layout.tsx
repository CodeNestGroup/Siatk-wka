// Konfiguracja nawigacji dla sekcji ogłoszeń.
import { Stack } from 'expo-router';

// Definicja układu ekranów z ukrytym nagłówkiem i animacjami.
export default function AnnouncementLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        gestureEnabled: true,
        gestureDirection: 'horizontal',
        animationDuration: 320,
      }}
    />
  );
}
