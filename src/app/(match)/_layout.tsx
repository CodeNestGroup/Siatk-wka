// Konfiguracja nawigacji dla widoków związanych z meczem.
import { Stack } from 'expo-router';
import { DETAIL_STACK_OPTIONS } from '@/constants/navigation';

// Stos ekranów meczu ze wspólnymi opcjami ekranów szczegółów.
export default function MatchLayout() {
  return <Stack screenOptions={DETAIL_STACK_OPTIONS} />;
}
