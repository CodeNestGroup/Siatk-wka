// Przypomnienia lokalne 24 h przed meczami, na które gracz jest zapisany.
import * as Notifications from 'expo-notifications';
import { fetchNotificationMatches, type NotificationMatch } from '@/api/api';
import { matchInstant, warsawToday } from '@/lib/matchTime';
import { isCancelledStatus } from '@/lib/match-rules';
import { logError, logWarn } from '@/lib/log';
import { createResponseOrder } from '@/lib/response-order';
import { Platform } from 'react-native';
import { formatTime } from '@/lib/format';

const DAY_MS = 24 * 60 * 60 * 1000;

export const REMINDER_CHANNEL_ID = 'default';
let channelReady: Promise<void> | null = null;

// Kanał przypomnień tworzony raz na uruchomienie; treść ukryta na zablokowanym ekranie.
export function ensureReminderChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return Promise.resolve();
  }

  if (!channelReady) {
    channelReady = Notifications.setNotificationChannelAsync(
      REMINDER_CHANNEL_ID,
      {
        name: 'Powiadomienia o meczach',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      }
    )
      .then(() => undefined)
      .catch((error: unknown) => {
        channelReady = null;
        throw error;
      });
  }

  return channelReady;
}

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

// Zaplanowane przypomnienia (id meczu → termin); null, gdy stan nie jest znany (start aplikacji, zmiana gracza, błąd).
let scheduled: Map<string, string> | null = null;
// Ustawienie z Profilu zmienione w tej sesji; ważniejsze niż wartość w zapamiętanym graczu.
const reminderOverrides = new Map<string, boolean>();

export function setReminderSession(playerId: string | null): void {
  if (playerId === sessionPlayerId) return;
  sessionPlayerId = playerId;
  scheduled = null;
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

// Termin przypomnienia do porównań: zmiana daty albo godziny meczu wymaga nowego przypomnienia.
function reminderKey(match: { date: string; time_start: string }): string {
  return `${match.date} ${match.time_start}`;
}

// Czy zaplanowane są dokładnie te mecze o tych samych terminach.
function sameReminders(a: Map<string, string>, b: Map<string, string>): boolean {
  return a.size === b.size && Array.from(b).every(([id, key]) => a.get(id) === key);
}

// Przypomnienie 24 h przed meczem (stały identyfikator: jedno na mecz) albo null, gdy ten czas już minął.
function reminderRequest(match: { id: string; date: string; time_start: string }): Notifications.NotificationRequestInput | null {
  const matchDateTime = matchInstant(match.date, match.time_start);
  if (Number.isNaN(matchDateTime.getTime())) return null;
  const triggerTime = new Date(matchDateTime.getTime() - DAY_MS);
  if (triggerTime.getTime() <= Date.now()) return null;
  return {
    identifier: `match-${match.id}`,
    content: {
      title: "Mecz już jutro!",
      body: `Masz jutro mecz o ${formatTime(match.time_start)}.`,
      data: { screen: 'match-detail', matchId: match.id },
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerTime,
      channelId: REMINDER_CHANNEL_ID,
    },
  };
}

// Planuje przypomnienia dla listy meczów. Gdy zaplanowane są już dokładnie te mecze o tych samych terminach,
// nic nie kasuje ani nie planuje od nowa.
async function schedule(matches: ReminderMatch[], player: ReminderPlayer, snapshot: number): Promise<void> {
  if (player.id !== sessionPlayerId || !snapshots.accept(snapshot)) return;
  const wanted = new Map<string, Notifications.NotificationRequestInput>();
  const keys = new Map<string, string>();
  if (remindersEnabled(player)) {
    for (const match of matches) {
      if (isCancelledStatus(match.status_id) || !match.isRegistered) continue;

      const request = reminderRequest(match);
      if (!request) continue;
      wanted.set(match.id, request);
      keys.set(match.id, reminderKey(match));
    }
  }
  if (scheduled && sameReminders(scheduled, keys)) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    scheduled = new Map();
    if (wanted.size > 0) await ensureReminderChannel();
    await Promise.all(Array.from(wanted.values(), (request) => Notifications.scheduleNotificationAsync(request)));
    scheduled = keys;
  } catch (error) {
    scheduled = null;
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

// Po zapisie: jedno przypomnienie dla tego meczu, w tej samej kolejce co pełne synchronizacje.
export function addMatchReminder(match: { id: string; date: string; time_start: string }, player: ReminderPlayer): Promise<void> {
  const snapshot = snapshots.start();
  return enqueue(async () => {
    if (player.id !== sessionPlayerId || !snapshots.accept(snapshot) || !remindersEnabled(player)) return;
    const request = reminderRequest(match);
    if (!request) return;
    try {
      await ensureReminderChannel();
      await Notifications.scheduleNotificationAsync(request);
      scheduled?.set(match.id, reminderKey(match));
    } catch (error) {
      scheduled = null;
      logError('Przypomnienia: planowanie po zapisie', error);
    }
  });
}

// Po wypisie: kasuje przypomnienia tych meczów, w tej samej kolejce co pełne synchronizacje.
export function removeMatchReminders(matchIds: string[], player: ReminderPlayer): Promise<void> {
  const snapshot = snapshots.start();
  return enqueue(async () => {
    if (player.id !== sessionPlayerId || !snapshots.accept(snapshot)) return;
    try {
      await Promise.all(matchIds.map((id) => Notifications.cancelScheduledNotificationAsync(`match-${id}`)));
      for (const id of matchIds) scheduled?.delete(id);
    } catch (error) {
      scheduled = null;
      logError('Przypomnienia: kasowanie po wypisie', error);
    }
  });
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
      scheduled = new Map();
    } catch (error) {
      scheduled = null;
      logError('Przypomnienia: kasowanie', error);
    }
  });
}

// Przełącznik w Profilu: od razu kasuje albo planuje przypomnienia.
export function setMatchReminders(player: { id: string }, enabled: boolean): Promise<void> {
  reminderOverrides.set(player.id, enabled);
  return resyncNotificationsForPlayer({ id: player.id, notif_match_reminders: enabled });
}
