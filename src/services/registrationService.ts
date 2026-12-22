// Obsługa rejestracji i wypisania z meczów oraz synchronizacja kalendarza.
import { formatShortDate } from '@/lib/format';
import { successHaptic } from '@/lib/haptics';
import { showToast } from '@/lib/toast';
import { logWarn } from '@/lib/log';
import type { Player } from '@/lib/player';
import { resyncNotificationsForPlayer } from './notificationService';
import { addMatchToCalendar, removeMatchFromCalendar, type MatchForCalendar } from './calendarService';

// Wyświetla komunikat sukcesu po zapisie na mecz lub listę rezerwową.
export async function afterSignUp(
  match: MatchForCalendar,
  player: Player,
  opts: { isFull: boolean }
): Promise<void> {
  void resyncNotificationsForPlayer(player.id);
  successHaptic();

  const dateLbl = formatShortDate(match.date);
  let message = opts.isFull
    ? `Zapisano Cię na listę rezerwową na mecz ${dateLbl}.`
    : `Zapisano Cię na mecz ${dateLbl}.`;

  if (player.calendar_sync_enabled) {
    const added = await addMatchToCalendar(match);
    message += added.ok ? ' Dodano do kalendarza.' : ' Nie udało się dodać do kalendarza.';
  }

  showToast(message, 'checkmark-circle');
}

// Wyświetla komunikat sukcesu po usunięciu z meczu.
export async function afterCancel(
  match: MatchForCalendar,
  player: Player,
  opts: { willPromote: boolean }
): Promise<void> {
  void resyncNotificationsForPlayer(player.id);
  successHaptic();

  await removeMatchFromCalendar(match.id);

  const dateLbl = formatShortDate(match.date);
  const message = opts.willPromote
    ? `Wypisano Cię z meczu ${dateLbl} — miejsce przeszło do pierwszej osoby z rezerwy.`
    : `Wypisano Cię z meczu ${dateLbl}.`;

  showToast(message, 'exit-outline');
}

// Masowo wypisuje gracza z wielu meczów i aktualizuje kalendarz.
export async function afterBulkCancel(matches: MatchForCalendar[], player: Player, skipped: number): Promise<void> {
  void resyncNotificationsForPlayer(player.id);
  successHaptic();
  try {
    await Promise.all(matches.map((m) => removeMatchFromCalendar(m.id)));
  } catch (e) {
    logWarn('Wypis zbiorczy: kalendarz', e);
  }
  showToast(
    `Wypisano Cię z ${matches.length} meczów.` + (skipped > 0 ? ` Pominięto ${skipped} (mniej niż 2 h do startu).` : ''),
    'exit-outline'
  );
}
