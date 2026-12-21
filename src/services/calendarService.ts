import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Calendar from 'expo-calendar/legacy';
import { brand } from '@/constants/app-theme';
import { matchRange } from '@/lib/matchTime';
import { formatPln } from '@/lib/finance';
import { logError, logWarn } from '@/lib/log';

// Stałe konfiguracyjne dla nazwy kalendarza i klucza lokalnego magazynu.
const CALENDAR_TITLE = 'ESCO VolleyManager';
const EVENT_MAP_KEY = 'calendar_event_map';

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

// Tworzenie obiektu źródła dla lokalnego konta kalendarza.
async function resolveLocalSource(): Promise<Calendar.Source> {
  return { isLocalAccount: true, name: CALENDAR_TITLE, type: Calendar.SourceType.LOCAL };
}

// Wyszukiwanie ID pierwszego dostępnego kalendarza Google na urządzeniu.
async function findGoogleCalendarId(): Promise<string | null> {
  try {
    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    const googleCalendars = calendars.filter(
      (c) => c.allowsModifications && c.source?.type === 'com.google'
    );
    if (googleCalendars.length === 0) return null;
    return (googleCalendars.find((c) => c.isPrimary) ?? googleCalendars[0]).id;
  } catch {
    return null;
  }
}

// Pobranie ID istniejącego lub utworzenie nowego kalendarza aplikacji.
async function getOrCreateCalendarId(): Promise<string | null> {
  try {
    const googleId = await findGoogleCalendarId();
    if (googleId) return googleId;

    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    const existing = calendars.find((c) => c.title === CALENDAR_TITLE && c.allowsModifications);
    if (existing) return existing.id;

    const source = await resolveLocalSource();
    return await Calendar.createCalendarAsync({
      title: CALENDAR_TITLE,
      color: brand.primary,
      entityType: Calendar.EntityTypes.EVENT,
      source,
      name: 'escoVolleyManagerLocalCalendar',
      ownerAccount: CALENDAR_TITLE,
      accessLevel: Calendar.CalendarAccessLevel.OWNER,
    });
  } catch (e) {
    logError('Kalendarz: tworzenie kalendarza', e);
    return null;
  }
}

// Dodanie meczu do kalendarza systemowego z zabezpieczeniem przed duplikatami.
export async function addMatchToCalendar(match: MatchForCalendar): Promise<boolean> {
  const granted = await ensureCalendarPermission();
  if (!granted) return false;

  const calendarId = await getOrCreateCalendarId();
  if (!calendarId) return false;

  // Obliczenie poprawnych dat rozpoczęcia i zakończenia wydarzenia.
  try {
    const title = match.title?.trim() || 'Trening Siatkówki';
    const { start, end } = matchRange(match.date, match.time_start, match.time_end);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false;
    return await withMapLock(async () => {
      const map = await readEventMap();
      const existingId = map[match.id];
      // Sprawdzenie czy wydarzenie o tym ID już istnieje w systemie.
      if (existingId) {
        try {
          await Calendar.getEventAsync(existingId);
          return true;
        } catch {
        }
      }
      const eventId = await Calendar.createEventAsync(calendarId, {
        title,
        location: match.location,
        startDate: start,
        endDate: end,
        notes: `${CALENDAR_TITLE} — ${formatPln(Number(match.price_per_player))}/os.`,
      });
      map[match.id] = eventId;
      await writeEventMap(map);
      return true;
    });
  } catch (e) {
    logError('Kalendarz: dodawanie meczu', e);
    return false;
  }
}

// Usunięcie meczu z kalendarza systemowego na podstawie jego ID.
export async function removeMatchFromCalendar(matchId: string): Promise<void> {
  await withMapLock(async () => {
    const map = await readEventMap();
    const eventId = map[matchId];
    if (!eventId) return;

    try {
      await Calendar.deleteEventAsync(eventId);
    } catch (e) {
      logWarn('Kalendarz: usuwanie wydarzenia (mogło już nie istnieć)', e);
    } finally {
      delete map[matchId];
      await writeEventMap(map);
    }
  });
}

// Sprawdzenie czy dany mecz jest obecny w kalendarzu systemowym.
export async function isMatchInCalendar(matchId: string): Promise<boolean> {
  try {
    return await withMapLock(async () => {
      const map = await readEventMap();
      const eventId = map[matchId];
      if (!eventId) return false;
      try {
        await Calendar.getEventAsync(eventId);
        return true;
      } catch {
        delete map[matchId];
        await writeEventMap(map);
        return false;
      }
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
    } catch (e) {
      logError('Kalendarz: czyszczenie mapy wydarzeń', e);
    }
  });
}
