import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Calendar from 'expo-calendar/legacy';
import { brand } from '@/constants/app-theme';
import { matchRange } from '@/lib/matchTime';
import { formatPln } from '@/lib/finance';
import { logError, logWarn } from '@/lib/log';

// Stałe konfiguracyjne dla nazwy kalendarza i klucza lokalnego magazynu.
const CALENDAR_TITLE = 'ESCO VolleyManager';
const EVENT_MAP_KEY = 'calendar_event_map';
const OWN_CALENDAR_KEY = 'calendar_own_id';
const AUTO_SYNC_KEY = 'calendar_auto_sync';

// Mechanizm kolejki do synchronizacji operacji na mapie wydarzeń.
let mapQueue: Promise<unknown> = Promise.resolve();
function withMapLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = mapQueue.then(fn, fn);
  mapQueue = run.catch(() => undefined);
  return run;
}

// Typ reprezentujący dane meczu wymagane do utworzenia wydarzenia w kalendarzu.
export type MatchForCalendar = {
  id: string;
  title: string | null;
  date: string;
  time_start: string;
  time_end: string;
  location: string;
  price_per_player: number;
};

// Wynik dodania albo usunięcia meczu z kalendarza: sukces albo kod błędu do pokazania w komunikacie.
export type CalendarAddResult = { ok: true } | { ok: false; code: string };
// removed: czy wydarzenie było w mapie i zostało usunięte (false: mecz nie był w kalendarzu).
export type CalendarRemoveResult = { ok: true; removed: boolean } | { ok: false; code: string };

// Czy zapis na mecz ma go sam dodawać do kalendarza (ustawienie tylko na tym telefonie, domyślnie wyłączone).
export async function isCalendarAutoSyncEnabled(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(AUTO_SYNC_KEY)) === '1';
  } catch (e) {
    logWarn('Kalendarz: odczyt ustawienia', e);
    return false;
  }
}

// Zapisuje ustawienie automatycznego dodawania meczów do kalendarza.
export async function setCalendarAutoSyncEnabled(enabled: boolean): Promise<void> {
  if (enabled) await AsyncStorage.setItem(AUTO_SYNC_KEY, '1');
  else await AsyncStorage.removeItem(AUTO_SYNC_KEY);
}

// Czytanie mapy powiązań ID meczu z ID wydarzeń w lokalnym magazynie.
async function readEventMap(): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(EVENT_MAP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

// Zapisywanie aktualnej mapy powiązań do lokalnego magazynu danych.
async function writeEventMap(map: Record<string, string>) {
  try {
    await AsyncStorage.setItem(EVENT_MAP_KEY, JSON.stringify(map));
  } catch (e) {
    logError('Kalendarz: zapis mapy wydarzeń', e);
  }
}

// Zwraca kod błędu natywnego (np. E_EVENT_NOT_SAVED) albo kod zapasowy.
function errorCode(e: unknown, fallback: string): string {
  const code = (e as { code?: unknown } | null)?.code;
  return typeof code === 'string' && code.length > 0 ? code : fallback;
}

// Czy błąd oznacza, że kalendarz o podanym ID już nie istnieje (np. usunięty przez użytkownika).
function isMissingCalendar(e: unknown): boolean {
  const message = (e as { message?: unknown } | null)?.message;
  return /find calendar/i.test(String(message ?? ''));
}

// Czy błąd oznacza, że wydarzenia już nie ma (usunięte w kalendarzu albo przez system).
function isEventNotFound(e: unknown): boolean {
  if (errorCode(e, '') === 'E_EVENT_NOT_FOUND') return true;
  const message = (e as { message?: unknown } | null)?.message;
  return /could not be found/i.test(String(message ?? ''));
}

// Zgoda na kalendarz bez pytania użytkownika.
async function hasCalendarPermission(): Promise<boolean> {
  try {
    return (await Calendar.getCalendarPermissionsAsync()).status === 'granted';
  } catch (e) {
    logWarn('Kalendarz: sprawdzanie zgody', e);
    return false;
  }
}

// Stan wydarzenia: jest, nie ma albo nie wiadomo (np. brak zgody lub błąd systemu). Tylko „nie ma” pozwala usunąć wpis z mapy.
async function eventState(eventId: string): Promise<{ state: 'present' | 'missing' } | { state: 'unknown'; error: unknown }> {
  try {
    await Calendar.getEventAsync(eventId);
    return { state: 'present' };
  } catch (e) {
    if (isEventNotFound(e)) return { state: 'missing' };
    logWarn('Kalendarz: sprawdzanie wydarzenia', e);
    return { state: 'unknown', error: e };
  }
}

// Weryfikacja i ewentualne poproszenie o uprawnienia do kalendarza systemowego.
export async function ensureCalendarPermission(): Promise<boolean> {
  try {
    const current = await Calendar.getCalendarPermissionsAsync();
    if (current.status === 'granted') return true;
    const requested = await Calendar.requestCalendarPermissionsAsync();
    return requested.status === 'granted';
  } catch (e) {
    logError('Kalendarz: uprawnienia', e);
    return false;
  }
}

// Lista kalendarzy albo null, gdy system jej nie zwróci (np. na Xiaomi kalendarz innej aplikacji ma puste kolumny i natywna lista rzuca wyjątek).
async function listCalendars(): Promise<Calendar.Calendar[] | null> {
  try {
    return await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  } catch (e) {
    logWarn('Kalendarz: lista kalendarzy', e);
    return null;
  }
}

// Własny (główny) kalendarz Google użytkownika, widoczny i synchronizowany; kalendarzy udostępnionych przez innych nie używamy.
function pickGoogleCalendarId(calendars: Calendar.Calendar[]): string | null {
  const usable = calendars.filter(
    (c) => c.allowsModifications && c.source?.type === 'com.google' && c.isVisible !== false && c.isSynced !== false
  );
  const own =
    usable.find((c) => c.isPrimary) ??
    usable.find((c) => !!c.ownerAccount && c.ownerAccount === c.source?.name);
  return own?.id ?? null;
}

// Tworzy lokalny kalendarz aplikacji; pola ustawione jawnie, bo niektóre telefony nie uzupełniają wartości domyślnych.
async function createOwnCalendar(): Promise<string> {
  const id = await Calendar.createCalendarAsync({
    title: CALENDAR_TITLE,
    color: brand.primary,
    entityType: Calendar.EntityTypes.EVENT,
    source: { isLocalAccount: true, name: CALENDAR_TITLE, type: Calendar.SourceType.LOCAL },
    name: 'escoVolleyManagerLocalCalendar',
    ownerAccount: CALENDAR_TITLE,
    accessLevel: Calendar.CalendarAccessLevel.OWNER,
    isVisible: true,
    isSynced: true,
    allowedReminders: [Calendar.AlarmMethod.DEFAULT, Calendar.AlarmMethod.ALERT],
    allowedAvailabilities: [Calendar.Availability.BUSY, Calendar.Availability.FREE],
    allowedAttendeeTypes: [Calendar.AttendeeType.NONE, Calendar.AttendeeType.REQUIRED, Calendar.AttendeeType.OPTIONAL],
  });
  try {
    await AsyncStorage.setItem(OWN_CALENDAR_KEY, id);
  } catch (e) {
    logWarn('Kalendarz: zapis ID kalendarza', e);
  }
  return id;
}

// ID lokalnego kalendarza aplikacji: z listy, z pamięci (gdy listy brak) albo nowo utworzony.
async function getOwnCalendarId(calendars: Calendar.Calendar[] | null): Promise<string> {
  if (calendars !== null) {
    const existing = calendars.find((c) => c.title === CALENDAR_TITLE && c.allowsModifications);
    if (existing) {
      // Kalendarz utworzony starszą wersją aplikacji mógł być ukryty lub niesynchronizowany.
      if (existing.isVisible === false || existing.isSynced === false) {
        try {
          await Calendar.updateCalendarAsync(existing.id, { isVisible: true, isSynced: true });
        } catch (e) {
          logWarn('Kalendarz: włączanie widoczności', e);
        }
      }
      return existing.id;
    }
  } else {
    let stored: string | null = null;
    try {
      stored = await AsyncStorage.getItem(OWN_CALENDAR_KEY);
    } catch (e) {
      logWarn('Kalendarz: odczyt ID kalendarza', e);
    }
    if (stored) return stored;
  }
  return await createOwnCalendar();
}

// Dane wydarzenia w formacie przyjmowanym przez createEventAsync.
type EventDetails = Parameters<typeof Calendar.createEventAsync>[1];

// Zapisuje wydarzenie w kalendarzu Google, a gdy to się nie uda — w lokalnym kalendarzu aplikacji.
async function createEventWithFallback(details: EventDetails): Promise<string> {
  const calendars = await listCalendars();
  const googleId = calendars ? pickGoogleCalendarId(calendars) : null;
  if (googleId) {
    try {
      return await Calendar.createEventAsync(googleId, details);
    } catch (e) {
      logWarn('Kalendarz: zapis w kalendarzu Google', e);
    }
  }
  const ownId = await getOwnCalendarId(calendars);
  try {
    return await Calendar.createEventAsync(ownId, details);
  } catch (e) {
    // Zapamiętane ID może wskazywać usunięty kalendarz — wtedy tworzymy nowy i próbujemy raz jeszcze.
    if (calendars !== null || !isMissingCalendar(e)) throw e;
    const freshId = await createOwnCalendar();
    return await Calendar.createEventAsync(freshId, details);
  }
}

// Dodanie meczu do kalendarza systemowego z zabezpieczeniem przed duplikatami.
export async function addMatchToCalendar(match: MatchForCalendar): Promise<CalendarAddResult> {
  const granted = await ensureCalendarPermission();
  if (!granted) return { ok: false, code: 'E_PERMISSION' };

  // Obliczenie poprawnych dat rozpoczęcia i zakończenia wydarzenia.
  let range: { start: Date; end: Date };
  try {
    range = matchRange(match.date, match.time_start, match.time_end);
  } catch {
    return { ok: false, code: 'E_DATE' };
  }
  if (Number.isNaN(range.start.getTime()) || Number.isNaN(range.end.getTime())) {
    return { ok: false, code: 'E_DATE' };
  }

  const details: EventDetails = {
    title: match.title?.trim() || 'Trening Siatkówki',
    location: match.location,
    startDate: range.start,
    endDate: range.end,
    notes: `${CALENDAR_TITLE} — ${formatPln(Number(match.price_per_player))}/os.`,
  };

  try {
    return await withMapLock(async (): Promise<CalendarAddResult> => {
      const map = await readEventMap();
      const existingId = map[match.id];
      if (existingId) {
        const existing = await eventState(existingId);
        if (existing.state === 'present') return { ok: true };
        // Nie wiadomo, czy wydarzenie jest: nowe mogłoby być duplikatem, więc zgłaszamy błąd i zostawiamy wpis.
        if (existing.state === 'unknown') return { ok: false, code: errorCode(existing.error, 'E_UNKNOWN') };
        // Wydarzenie usunięto z kalendarza — dodajemy je ponownie.
      }
      const eventId = await createEventWithFallback(details);
      map[match.id] = eventId;
      await writeEventMap(map);
      return { ok: true };
    });
  } catch (e) {
    logError('Kalendarz: dodawanie meczu', e);
    return { ok: false, code: errorCode(e, 'E_UNKNOWN') };
  }
}

// Usunięcie meczu z kalendarza systemowego. Wpis z mapy znika tylko wtedy, gdy wydarzenia na pewno już nie ma.
export async function removeMatchFromCalendar(matchId: string): Promise<CalendarRemoveResult> {
  try {
    return await withMapLock(async (): Promise<CalendarRemoveResult> => {
      const map = await readEventMap();
      const eventId = map[matchId];
      if (!eventId) return { ok: true, removed: false };
      // Bez zgody nie da się ani usunąć, ani sprawdzić wydarzenia: wpis zostaje na później.
      if (!(await hasCalendarPermission())) return { ok: false, code: 'E_PERMISSION' };

      try {
        await Calendar.deleteEventAsync(eventId);
      } catch (e) {
        const existing = await eventState(eventId);
        if (existing.state !== 'missing') {
          logWarn('Kalendarz: usuwanie wydarzenia', e);
          return { ok: false, code: errorCode(e, 'E_UNKNOWN') };
        }
      }
      delete map[matchId];
      await writeEventMap(map);
      return { ok: true, removed: true };
    });
  } catch (e) {
    logError('Kalendarz: usuwanie meczu', e);
    return { ok: false, code: errorCode(e, 'E_UNKNOWN') };
  }
}

// Sprawdzenie czy dany mecz jest obecny w kalendarzu systemowym. Przy braku zgody albo błędzie wpis zostaje.
export async function isMatchInCalendar(matchId: string): Promise<boolean> {
  try {
    return await withMapLock(async () => {
      const map = await readEventMap();
      const eventId = map[matchId];
      if (!eventId) return false;
      if (!(await hasCalendarPermission())) return true;
      const existing = await eventState(eventId);
      if (existing.state !== 'missing') return true;
      delete map[matchId];
      await writeEventMap(map);
      return false;
    });
  } catch (e) {
    logWarn('Kalendarz: sprawdzanie wydarzenia', e);
    return false;
  }
}

// Czyszczenie wszystkich wydarzeń i mapy przy wylogowaniu użytkownika.
export async function removeAllMatchEvents(): Promise<void> {
  await withMapLock(async () => {
    const map = await readEventMap();
    const ids = Object.values(map);
    if (ids.length > 0) {
      try {
        const { status } = await Calendar.getCalendarPermissionsAsync();
        if (status === 'granted') {
          for (const eventId of ids) {
            try {
              await Calendar.deleteEventAsync(eventId);
            } catch {
            }
          }
        }
      } catch (e) {
        logWarn('Kalendarz: usuwanie wydarzeń przy wylogowaniu', e);
      }
    }
    try {
      await AsyncStorage.removeItem(EVENT_MAP_KEY);
      await AsyncStorage.removeItem(AUTO_SYNC_KEY);
    } catch (e) {
      logError('Kalendarz: czyszczenie mapy wydarzeń', e);
    }
  });
}
