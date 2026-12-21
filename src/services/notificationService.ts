// Obsługa powiadomień lokalnych oraz importy zależności API i logiki czasu.
import * as Notifications from 'expo-notifications';
import { fetchNotificationMatches, type NotificationMatch } from '@/api/api';
import { matchInstant, warsawToday } from '@/lib/matchTime';
import { isCancelledStatus } from '@/lib/match-rules';
import { logError, logWarn } from '@/lib/log';

// Synchronizuje powiadomienia dla podanej listy meczów, usuwając stare plany.
export async function syncMatchNotifications(
  matches: Array<Omit<NotificationMatch, 'isRegistered'> & { isRegistered?: boolean }>
) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();

    const pending: Promise<string>[] = [];
    // Iteruje po meczach, pomijając odwołane i niezarejestrowane spotkania.
    for (const match of matches) {
      if (isCancelledStatus(match.status_id) || !match.isRegistered) continue;

      const matchDateTime = matchInstant(match.date, match.time_start);
      if (Number.isNaN(matchDateTime.getTime())) continue;
      const triggerTime = new Date(matchDateTime.getTime() - 24 * 60 * 60 * 1000);

      if (triggerTime.getTime() > Date.now()) {
        // Planuje powiadomienie z przypomnieniem o meczu na dzień wcześniej.
        pending.push(Notifications.scheduleNotificationAsync({
          content: {
            title: "Mecz już jutro!",
            body: `Przypomnienie: ${match.title || 'Trening'} odbędzie się jutro o ${match.time_start.slice(0, 5)}. Miejsce: ${match.location}`,
            data: { screen: 'match-detail', matchId: match.id },
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerTime,
          },
        }));
      }
    }
    await Promise.all(pending);
  } catch (error) {
    logError('Błąd synchronizacji powiadomień:', error);
  }
}

export async function resyncNotificationsForPlayer(playerId: string): Promise<void> {
  const fromDate = warsawToday(new Date(Date.now() - 24 * 60 * 60 * 1000));
  try {
    const matches = await fetchNotificationMatches(playerId, fromDate);
    await syncMatchNotifications(matches);
  } catch (error) {
    logWarn('Przypomnienia: nie udało się odświeżyć', error);
  }
}
