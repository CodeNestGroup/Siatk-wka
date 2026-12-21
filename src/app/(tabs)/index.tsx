// Plik definiuje ekran startowy aplikacji z widokiem meczu.
import { useLayoutEffect } from 'react';
import { useNavigation } from 'expo-router';
import MatchView from '@/components/MatchView';

// Komponent ekranu startowego blokujący przewijanie i renderujący MatchView.
export default function StartScreen() {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({ swipeEnabled: false } as never);
  }, [navigation]);

  return <MatchView />;
}
