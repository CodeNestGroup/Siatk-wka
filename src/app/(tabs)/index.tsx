import { useLayoutEffect } from 'react';
import { useNavigation } from 'expo-router';
import MatchView from '@/components/MatchView';

export default function StartScreen() {
  const navigation = useNavigation();
  // Start: widoki przełączamy guzikami, przesunięcie palcem nie zmienia zakładki.
  useLayoutEffect(() => {
    navigation.setOptions({ swipeEnabled: false } as never);
  }, [navigation]);

  return <MatchView />;
}
