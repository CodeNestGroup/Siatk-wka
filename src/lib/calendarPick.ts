// Wybór kalendarza z listy dostępnych kalendarzy.
// Moduł czystego TypeScript, bez zależności zewnętrznych.

export type CalendarLike = {
  id: string;
  title?: string | null;
  allowsModifications?: boolean;
  isPrimary?: boolean;
  isVisible?: boolean;
  isSynced?: boolean;
  source?: { type?: string | null; isLocalAccount?: boolean } | null;
};

export type CalendarPickReason = 'google-primary' | 'google' | 'app' | 'local' | 'other';
export type CalendarPick = { id: string; reason: CalendarPickReason } | null;

// Sprawdza, czy kalendarz jest nadający się do zapisu (modyfikacji).
// Uwzględnia specyfikę iOS, gdzie isVisible/isSynced mogą być undefined.
function isWritable(cal: CalendarLike): boolean {
  if (cal.allowsModifications !== true) {
    return false;
  }
  if (cal.isVisible === false) {
    return false;
  }
  if (cal.isSynced === false) {
    return false;
  }
  return true;
}

// Główna funkcja wybierająca kalendarz do zapisu zdarzenia.
// Priorytety: google-primary > google > app > local > other.
export function pickWritableCalendar(calendars: CalendarLike[], appTitle: string): CalendarPick {
  if (!calendars || calendars.length === 0) {
    return null;
  }

  // Grupowanie kandydatów według priorytetu
  const candidates: {
    googlePrimary: CalendarLike | null;
    google: CalendarLike | null;
    app: CalendarLike | null;
    localPrimary: CalendarLike | null;
    local: CalendarLike | null;
    otherPrimary: CalendarLike | null;
    other: CalendarLike | null;
  } = {
    googlePrimary: null,
    google: null,
    app: null,
    localPrimary: null,
    local: null,
    otherPrimary: null,
    other: null,
  };

  for (const cal of calendars) {
    if (!isWritable(cal)) {
      continue;
    }

    const isGoogle = cal.source?.type === 'com.google';
    const isLocal = cal.source?.isLocalAccount === true || cal.source?.type === 'LOCAL' || cal.source?.type === 'local';
    const isPrimary = cal.isPrimary === true;
    const isApp = cal.title === appTitle;

    // Priorytet 1: Google Primary
    if (isGoogle && isPrimary && candidates.googlePrimary === null) {
      candidates.googlePrimary = cal;
      continue;
    }

    // Priorytet 2: Google (ogólnie)
    if (isGoogle && candidates.google === null) {
      candidates.google = cal;
      continue;
    }

    // Priorytet 3: App (dopasowanie po tytule)
    if (isApp && candidates.app === null) {
      candidates.app = cal;
      continue;
    }

    // Priorytet 4: Local
    if (isLocal) {
      if (isPrimary && candidates.localPrimary === null) {
        candidates.localPrimary = cal;
      } else if (candidates.local === null) {
        candidates.local = cal;
      }
      continue;
    }

    // Priorytet 5: Other
    if (isPrimary && candidates.otherPrimary === null) {
      candidates.otherPrimary = cal;
    } else if (candidates.other === null) {
      candidates.other = cal;
    }
  }

  // Wybór pierwszego dostępnego kandydata zgodnie z priorytetami
  if (candidates.googlePrimary) {
    return { id: candidates.googlePrimary.id, reason: 'google-primary' };
  }
  if (candidates.google) {
    return { id: candidates.google.id, reason: 'google' };
  }
  if (candidates.app) {
    return { id: candidates.app.id, reason: 'app' };
  }
  if (candidates.localPrimary) {
    return { id: candidates.localPrimary.id, reason: 'local' };
  }
  if (candidates.local) {
    return { id: candidates.local.id, reason: 'local' };
  }
  if (candidates.otherPrimary) {
    return { id: candidates.otherPrimary.id, reason: 'other' };
  }
  if (candidates.other) {
    return { id: candidates.other.id, reason: 'other' };
  }

  return null;
}

// Generuje krótki opis kalendarza do logów, bez danych wrażliwych.
export function describeCalendars(calendars: CalendarLike[]): string[] {
  return calendars.map((cal) => {
    const type = cal.source?.type ?? (cal.source?.isLocalAccount ? 'local' : '?');
    const mod = cal.allowsModifications === true ? '1' : '0';
    const vis = cal.isVisible === true ? '1' : cal.isVisible === false ? '0' : '?';
    const sync = cal.isSynced === true ? '1' : cal.isSynced === false ? '0' : '?';
    const prim = cal.isPrimary === true ? '1' : '0';

    return `${type}|mod=${mod}|vis=${vis}|sync=${sync}|prim=${prim}`;
  });
}

// Zwraca kod błędu w standardowym formacie.
export function calendarErrorCode(e: unknown): string {
  if (e && typeof e === 'object' && 'code' in e && typeof (e as { code: unknown }).code === 'string') {
    return (e as { code: string }).code;
  }
  if (e instanceof Error) {
    if (e.name !== 'Error') {
      return e.name;
    }
    return 'ERR_UNKNOWN';
  }
  return 'ERR_UNKNOWN';
}
