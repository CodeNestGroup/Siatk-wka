// Otwieranie lokalizacji meczu w Mapach Google.
import { Linking } from 'react-native';
import { logWarn } from '@/lib/log';

/** Link wyszukiwania w Mapach Google; pusta lokalizacja → null. */
export function buildGoogleMapsUrl(location: string): string | null {
  const query = location?.trim();
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export async function openInGoogleMaps(location: string): Promise<boolean> {
  const url = buildGoogleMapsUrl(location);
  if (!url) return false;
  try {
    await Linking.openURL(url);
    return true;
  } catch (e) {
    logWarn('Nie udało się otworzyć Map Google:', e);
    return false;
  }
}
