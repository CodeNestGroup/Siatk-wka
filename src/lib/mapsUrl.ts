/**
 * Plik zawiera funkcję do budowania URL do Google Maps.
 * Funkcja obsługuje walidację lokalizacji i kodowanie parametru zapytania.
 */

export function buildGoogleMapsUrl(location: string): string | null {
  if (!location || location.trim() === '') {
    return null;
  }

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.trim())}`;
}
