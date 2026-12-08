/**
 * Plik zawiera funkcję do obliczania dat rozpoczęcia i zakończenia wydarzenia.
 * Obsługuje przypadki, gdy wydarzenie przechodzi przez północ.
 */

export function computeEventDates(date: string, timeStart: string, timeEnd: string): { start: Date; end: Date } {
  const start = new Date(`${date}T${timeStart}`);
  const end = new Date(`${date}T${timeEnd}`);

  if (end.getTime() <= start.getTime()) {
    end.setDate(end.getDate() + 1);
  }

  return { start, end };
}
