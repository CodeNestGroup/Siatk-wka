// Przypomnienia lokalne 24 h przed meczami, na które gracz jest zapisany.
import * as Notifications from 'expo-notifications';
import { fetchNotificationMatches, type NotificationMatch } from '@/api/api';
import { matchInstant, warsawToday } from '@/lib/matchTime';
import { isCancelledStatus } from '@/lib/match-rules';
import { logError, logWarn } from '@/lib/log';
import { createResponseOrder } from '@/lib/response-order';

const DAY_MS = 24 * 60 * 60 * 1000;

// Gracz, dla którego planujemy przypomnienia; brak ustawienia (null) oznacza „włączone”.
export type ReminderPlayer = { id: string; notif_match_reminders?: boolean | null };

type ReminderMatch = Omit<NotificationMatch, 'isRegistered'> & { isRegistered?: boolean };

// Jedna kolejka: synchronizacje nie nakładają się, więc mecz nie dostanie dwóch przypomnień.
let queue: Promise<void> = Promise.resolve();
function enqueue(task: () => Promise<void>): Promise<void> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

// Gracz z sesji (ustawia player.ts). Spóźniona synchronizacja innego gracza nic nie planuje.
let sessionPlayerId: string | null = null;
// Ustawienie z Profilu zmienione w tej sesji; ważniejsze niż wartość w zapamiętanym graczu.
const reminderOverrides = new Map<string, boolean>();

export function setReminderSession(playerId: string | null): void {
  if (playerId === sessionPlayerId) return;
  sessionPlayerId = playerId;
  reminderOverrides.clear();
}

// Dane meczów pobrane wcześniej, a zaplanowane później niż nowsze (np. sprzed wypisu), nie nadpisują przypomnień.
const snapshots = createResponseOrder();

// Numer danych do przypomnień; brać przed pobraniem meczów, z których powstaną (np. w Terminarzu).
export function startReminderSnapshot(): number {
  return snapshots.start();
}

function remindersEnabled(player: ReminderPlayer): boolean {
  return reminderOverrides.get(player.id) ?? player.notif_match_reminders !== false;
}

// Kasuje wszystkie przypomnienia i planuje je od nowa (stały identyfikator: jedno przypomnienie na mecz).
async function schedule(matches: ReminderMatch[], player: ReminderPlayer, snapshot: number): Promise<void> {
  if (player.id !== sessionPlayerId || !snapshots.accept(snapshot)) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!remindersEnabled(player)) return;

    const pending: Promise<string>[] = [];
    // Iteruje po meczach, pomijając odwołane i niezarejestrowane spotkania.
    for (const match of matches) {
      if (isCancelledStatus(match.status_id) || !match.isRegistered) continue;

      const matchDateTime = matchInstant(match.date, match.time_start);
      if (Number.isNaN(matchDateTime.getTime())) continue;
      const triggerTime = new Date(matchDateTime.getTime() - DAY_MS);

      if (triggerTime.getTime() > Date.now()) {
        // Planuje powiadomienie z przypomnieniem o meczu na dzień wcześniej.
        pending.push(Notifications.scheduleNotificationAsync({
          identifier: `match-${match.id}`,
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

// Synchronizuje przypomnienia dla gotowej listy meczów (np. z Terminarza).
export function syncMatchNotifications(
  matches: ReminderMatch[],
  player: ReminderPlayer,
  snapshot: number = snapshots.start()
): Promise<void> {
  return enqueue(() => schedule(matches, player, snapshot));
}

// Pobiera mecze gracza i planuje przypomnienia od nowa.
export async function resyncNotificationsForPlayer(player: ReminderPlayer): Promise<void> {
  const snapshot = snapshots.start();
  if (!remindersEnabled(player)) return enqueue(() => schedule([], player, snapshot));
  const fromDate = warsawToday(new Date(Date.now() - DAY_MS));
  try {
    const matches = await fetchNotificationMatches(player.id, fromDate);
    await enqueue(() => schedule(matches, player, snapshot));
  } catch (error) {
    logWarn('Przypomnienia: nie udało się odświeżyć', error);
  }
}

// Kasuje wszystkie przypomnienia (wylogowanie).
export function cancelMatchNotifications(): Promise<void> {
  return enqueue(async () => {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch (error) {
      logError('Przypomnienia: kasowanie', error);
    }
  });
}

// Przełącznik w Profilu: od razu kasuje albo planuje przypomnienia.
export function setMatchReminders(player: { id: string }, enabled: boolean): Promise<void> {
  reminderOverrides.set(player.id, enabled);
  return resyncNotificationsForPlayer({ id: player.id, notif_match_reminders: enabled });
}
