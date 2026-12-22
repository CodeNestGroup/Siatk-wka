// Konfiguracja nawigacji dla sekcji ogłoszeń.
import { Stack } from 'expo-router';
import { DETAIL_STACK_OPTIONS } from '@/constants/navigation';

// Stos ekranów ogłoszeń ze wspólnymi opcjami ekranów szczegółów.
export default function AnnouncementLayout() {
  return <Stack screenOptions={DETAIL_STACK_OPTIONS} />;
}
