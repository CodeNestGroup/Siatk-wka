// Obsługa rejestracji i wypisania z meczów oraz synchronizacja kalendarza.
import { formatShortDate } from '@/lib/format';
import { successHaptic } from '@/lib/haptics';
import { showToast } from '@/lib/toast';
import type { Player } from '@/lib/player';
import { addMatchReminder, removeMatchReminders } from './notificationService';
import {
  addMatchToCalendar,
  isCalendarAutoSyncEnabled,
  removeMatchFromCalendar,
  type MatchForCalendar,
} from './calendarService';

// Dopisek do komunikatu, gdy operacja kalendarza się nie udała; kod pozwala ustalić przyczynę na telefonie.
function calendarFailure(action: 'dodać do' | 'usunąć z', code: string): string {
  if (code === 'E_PERMISSION') return ` Nie udało się ${action} kalendarza: brak zgody w ustawieniach telefonu.`;
  return ` Nie udało się ${action} kalendarza (${code}).`;
}

// Po zapisie: przypomnienia, komunikat i (przy włączonym przełączniku w Profilu) dodanie do kalendarza.
export async function afterSignUp(
  match: MatchForCalendar,
  player: Player,
  opts: { isFull: boolean }
): Promise<void> {
  void addMatchReminder(match, player);
  successHaptic();

  const dateLbl = formatShortDate(match.date);
  let message = opts.isFull
    ? `Zapisano Cię na listę rezerwową na mecz ${dateLbl}.`
    : `Zapisano Cię na mecz ${dateLbl}.`;

  if (await isCalendarAutoSyncEnabled()) {
    const added = await addMatchToCalendar(match);
    message += added.ok ? ' Dodano do kalendarza.' : calendarFailure('dodać do', added.code);
  }

  showToast(message, 'checkmark-circle');
}

// Po wypisie: mecz zawsze znika z kalendarza (także dodany ręcznie przyciskiem), jeśli tam był.
export async function afterCancel(
  match: MatchForCalendar,
  player: Player,
  opts: { willPromote: boolean }
): Promise<void> {
  void removeMatchReminders([match.id], player);
  successHaptic();

  const removed = await removeMatchFromCalendar(match.id);

  const dateLbl = formatShortDate(match.date);
  let message = opts.willPromote
    ? `Wypisano Cię z meczu ${dateLbl} — miejsce przeszło do pierwszej osoby z rezerwy.`
    : `Wypisano Cię z meczu ${dateLbl}.`;
  if (!removed.ok) message += calendarFailure('usunąć z', removed.code);
  else if (removed.removed) message += ' Usunięto z kalendarza.';

  showToast(message, 'exit-outline');
}

// Po wypisie zbiorczym: usuwa mecze z kalendarza i podsumowuje w jednym komunikacie.
export async function afterBulkCancel(matches: MatchForCalendar[], player: Player, skipped: number): Promise<void> {
  void removeMatchReminders(matches.map((m) => m.id), player);
  successHaptic();
  const results = await Promise.all(matches.map((m) => removeMatchFromCalendar(m.id)));
  const failed = results.filter((r) => !r.ok).length;
  const n = matches.length;
  showToast(
    `Wypisano Cię z ${n} ${n === 1 ? 'meczu' : 'meczów'}.` +
      (skipped > 0 ? ` Pominięto ${skipped} (mniej niż 2 h do startu).` : '') +
      (failed > 0 ? ` Nie udało się usunąć z kalendarza: ${failed}.` : ''),
    'exit-outline'
  );
}
