// Walidacja formularzy po stronie telefonu — tylko podpowiedź dla użytkownika.
// Te same reguły musi sprawdzać serwer (telefon da się ominąć).

/** Znaki niewidoczne i sterujące (zero-width, RTL, bajt zerowy, nowa linia…). */
const INVISIBLE_OR_CONTROL = /[\p{Cc}\p{Cf}\u2028\u2029]/u;

/** Normalizacja tekstu z formularza: NFC + przycięcie spacji. */
export function normalizeInput(text: string): string {
  return text.normalize('NFC').trim();
}

/** Normalizuje e-mail do zapisu i logowania (NFC, bez spacji z brzegów, małe litery). */
export function normalizeEmail(email: string): string {
  return normalizeInput(email).toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const trimmed = normalizeInput(email);
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  if (INVISIBLE_OR_CONTROL.test(trimmed)) return false;
  if (/[\s,()'"\\;<>]/.test(trimmed)) return false;
  const at = trimmed.split('@');
  if (at.length !== 2) return false;
  const [local, domain] = at;
  if (!local || local.length > 64) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = domain.split('.');
  if (labels.length < 2) return false;
  if (!labels.every((l) => /^[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?$/u.test(l))) return false;
  return /^\p{L}{2,}$/u.test(labels[labels.length - 1]);
}

/** Imię i nazwisko: litery (także polskie), pojedyncze spacje i myślniki między członami. */
export function validatePersonName(name: string): string | null {
  const trimmed = normalizeInput(name);
  if (trimmed.length < 2) return 'Imię i nazwisko musi mieć co najmniej 2 znaki.';
  if (trimmed.length > 60) return 'Imię i nazwisko może mieć najwyżej 60 znaków.';
  if (INVISIBLE_OR_CONTROL.test(trimmed)) return 'Imię i nazwisko zawiera niedozwolone znaki.';
  if (!/^[\p{L}\p{M}]+(?:[ -][\p{L}\p{M}]+)*$/u.test(trimmed)) {
    return 'Imię i nazwisko może zawierać tylko litery, pojedyncze spacje i myślniki.';
  }
  return null;
}

export const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_LABELS = [`min. ${PASSWORD_MIN_LENGTH} znaków`, 'duża litera', 'cyfra', 'znak specjalny'];

/** [długość bez spacji, wielka litera (także Ą, Ś…), cyfra, znak specjalny]. */
export function passwordChecks(password: string): boolean[] {
  return [
    password.replace(/\s/g, '').length >= PASSWORD_MIN_LENGTH,
    /\p{Lu}/u.test(password),
    /\p{Nd}/u.test(password),
    /[^\p{L}\p{N}\s]/u.test(password),
  ];
}

export function isPasswordStrong(password: string): boolean {
  if (password.length > PASSWORD_MAX_LENGTH || INVISIBLE_OR_CONTROL.test(password)) return false;
  return passwordChecks(password).every(Boolean);
}

export const PASSWORD_RULE_MESSAGE = `Hasło musi mieć co najmniej ${PASSWORD_MIN_LENGTH} znaków (bez spacji), zawierać wielką literę, cyfrę oraz znak specjalny, bez znaków niewidocznych.`;

export function validatePassword(password: string): string | null {
  return isPasswordStrong(password) ? null : PASSWORD_RULE_MESSAGE;
}
