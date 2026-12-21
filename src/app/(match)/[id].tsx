// Ekrany szczegółów meczu z parametrami trasy.
import { useLocalSearchParams } from 'expo-router';
import MatchView from '@/components/MatchView';

// Mapa etykiet przycisku powrotu dla różnych ekranów źródłowych.
const BACK_LABELS: Record<string, string> = {
  terminarz: 'TERMINARZ',
  'moje-zapisy': 'MOJE ZAPISY',
  ogloszenie: 'OGŁOSZENIE',
};

// Główny komponent ekranu szczegółów meczu.
export default function MatchDetailScreen() {
  const { id, from, fromId } = useLocalSearchParams<{ id: string; from?: string; fromId?: string }>();
  const backLabel = (from && Object.prototype.hasOwnProperty.call(BACK_LABELS, from) && BACK_LABELS[from]) || BACK_LABELS.terminarz;
  const originAnnouncementId = from === 'ogloszenie' ? fromId : undefined;

  return <MatchView matchId={id} showBack backLabel={backLabel} originAnnouncementId={originAnnouncementId} />;
}
