/**
 * Plik zawiera funkcję do otwierania lokalizacji w aplikacji Google Maps.
 * Wykorzystuje Linking z React Native oraz helper do budowania URL.
 */

import { Linking } from 'react-native';
import { buildGoogleMapsUrl } from './mapsUrl';
import { logWarn } from '@/lib/log';

export async function openInGoogleMaps(location: string): Promise<boolean> {
  const url = buildGoogleMapsUrl(location);
  if (!url) {
    return false;
  }

  try {
    await Linking.openURL(url);
    return true;
  } catch (e) {
    logWarn('Nie udało się otworzyć Map Google:', e);
    return false;
  }
}
