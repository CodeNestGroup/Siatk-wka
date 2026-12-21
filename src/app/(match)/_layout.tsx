// Konfiguracja nawigacji dla widoków związanych z meczem.
import { Stack } from 'expo-router';

// Definicja komponentu układu nawigacyjnego Stack.
export default function MatchLayout() {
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
