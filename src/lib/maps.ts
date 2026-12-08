/**
 * Plik zawiera funkcję do otwierania lokalizacji w aplikacji Google Maps.
 * Wykorzystuje Linking z React Native oraz helper do budowania URL.
 */

import { Linking } from 'react-native';
import { buildGoogleMapsUrl } from './mapsUrl';

export async function openInGoogleMaps(location: string): Promise<boolean> {
  const url = buildGoogleMapsUrl(location);
  if (!url) {
    return false;
  }

  try {
    await Linking.openURL(url);
    return true;
  } catch (e) {
    console.warn('Nie udało się otworzyć Map Google:', e);
    return false;
  }
}
