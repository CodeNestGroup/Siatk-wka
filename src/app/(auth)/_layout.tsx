// Ustawia układ nawigacji dla ekranów uwierzytelniania.
import { Stack } from 'expo-router';
import { useAppTheme } from '@/hooks/use-theme';

// Główny komponent układu z konfiguracją stosu nawigacyjnego.
export default function AuthLayout() {
  const { c } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: {
          backgroundColor: c.bg,
        },
      }}
    />
  );
}
