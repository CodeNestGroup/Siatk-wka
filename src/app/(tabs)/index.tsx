// Plik definiuje ekran startowy aplikacji z widokiem meczu (przesuwanie kart wyłączone w (tabs)/_layout.tsx).
import MatchView from '@/components/MatchView';

// Komponent ekranu startowego renderujący MatchView.
export default function StartScreen() {
  return <MatchView />;
}
