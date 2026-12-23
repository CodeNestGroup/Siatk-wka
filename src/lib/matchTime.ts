// Moduł do parsowania i formatowania czasu meczu w strefie Europe/Warsaw.
const TZ = 'Europe/Warsaw';

// Liczba jako dwie cyfry z wiodącym zerem (godziny, minuty, dni).
export const pad2 = (n: number) => String(n).padStart(2, '0');

let formatter: Intl.DateTimeFormat | null | undefined;
function getFormatter(): Intl.DateTimeFormat | null {
  if (formatter === undefined) {
    try {
      formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: TZ,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      formatter = null;
    }
  }
  return formatter;
}

function warsawParts(ts: number): Record<string, number> | null {
  const f = getFormatter();
  if (!f) return null;
  const out: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(ts))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return out;
}

function warsawOffset(ts: number): number | null {
  const p = warsawParts(ts);
  if (!p) return null;
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wall - Math.floor(ts / 1000) * 1000;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})(?::(\d{2}))?/;

// Ostatnie wyniki matchInstant: listy liczą czas tych samych meczów wiele razy przy każdym renderze.
const INSTANT_CACHE_MAX = 500;
const instantCache = new Map<string, number>();

// Konwertuje datę i godzinę na obiekt Date z uwzględnieniem przesunięcia czasowego Warszawy (zawsze nowy obiekt).
export function matchInstant(date: string, time: string | null | undefined): Date {
  const key = `${date}|${time ?? ''}`;
  const hit = instantCache.get(key);
  if (hit !== undefined) return new Date(hit);
  const d = DATE_RE.exec(date ?? '');
  const t = TIME_RE.exec(time ?? '');
  if (!d || !t) return new Date(NaN);
  const [y, mo, da] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const [h, mi, s] = [Number(t[1]), Number(t[2]), Number(t[3] ?? 0)];
  if (mo < 1 || mo > 12 || da < 1 || da > 31 || h > 23 || mi > 59 || s > 59) return new Date(NaN);
  const guess = Date.UTC(y, mo - 1, da, h, mi, s);
  const off1 = warsawOffset(guess);
  if (off1 == null) return new Date(y, mo - 1, da, h, mi, s);
  const off2 = warsawOffset(guess - off1) ?? off1;
  const ts = guess - off2;
  // Najstarszy wpis wypada pierwszy (Map trzyma kolejność dodania).
  if (instantCache.size >= INSTANT_CACHE_MAX) instantCache.delete(instantCache.keys().next().value as string);
  instantCache.set(key, ts);
  return new Date(ts);
}

// Oblicza zakres czasu meczu, dodając dobę jeśli koniec jest przed początkiem.
export function matchRange(date: string, timeStart: string, timeEnd: string | null | undefined): { start: Date; end: Date } {
  const start = matchInstant(date, timeStart);
  const end = matchInstant(date, timeEnd || timeStart);
  if (!Number.isNaN(end.getTime()) && end.getTime() <= start.getTime() && timeEnd) {
    end.setTime(end.getTime() + 24 * 60 * 60 * 1000);
  }
  return { start, end };
}

// Zwraca aktualną datę w formacie YYYY-MM-DD zgodnie z czasem warszawskim.
export function warsawToday(now: Date = new Date()): string {
  const p = warsawParts(now.getTime());
  if (!p) return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

// Formatuje datę i godzinę meczu jako DD.MM, godz. HH:mm dla czasu warszawskiego.
export function formatWarsawDayTime(d: Date): string {
  const ts = d.getTime();
  if (Number.isNaN(ts)) return '';
  const p = warsawParts(ts);
  if (!p) return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}, godz. ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return `${pad2(p.day)}.${pad2(p.month)}, godz. ${pad2(p.hour)}:${pad2(p.minute)}`;
}
