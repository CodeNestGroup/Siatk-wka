// Moduł walidacji danych wejściowych użytkowników i formularzy.
const INVISIBLE_OR_CONTROL = /[\p{Cc}\p{Cf}\u2028\u2029]/u;

// Normalizuje tekst do NFC i usuwa białe znaki z końców.
export function normalizeInput(text: string): string {
  return text.normalize('NFC').trim();
}

// Normalizuje adres e-mail do małych liter i bez spacji.
export function normalizeEmail(email: string): string {
  return normalizeInput(email).toLowerCase();
}

// Sprawdza poprawność formatu adresu e-mail według standardów.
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

// Waliduje długość oraz dopuszczalne znaki w imieniu i nazwisku.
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

// Stałe definiujące minimalną i maksymalną długość hasła.
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

// Etykiety opisujące wymagania dla silnego hasła.
export const PASSWORD_LABELS = [`min. ${PASSWORD_MIN_LENGTH} znaków`, 'duża litera', 'cyfra', 'znak specjalny'];

// Zwraca tablicę logiczną spełnienia poszczególnych kryteriów hasła.
export function passwordChecks(password: string): boolean[] {
  return [
    password.replace(/\s/g, '').length >= PASSWORD_MIN_LENGTH,
    /\p{Lu}/u.test(password),
    /\p{Nd}/u.test(password),
    /[^\p{L}\p{N}\s]/u.test(password),
  ];
}

// Sprawdza czy hasło jest wystarczająco silne i bezpieczne.
function isPasswordStrong(password: string): boolean {
  if (password.length > PASSWORD_MAX_LENGTH || INVISIBLE_OR_CONTROL.test(password)) return false;
  return passwordChecks(password).every(Boolean);
}

// Komunikat błędu opisujący wymagania dla poprawnego hasła.
const PASSWORD_RULE_MESSAGE = `Hasło musi mieć co najmniej ${PASSWORD_MIN_LENGTH} znaków (bez spacji), zawierać wielką literę, cyfrę oraz znak specjalny, bez znaków niewidocznych.`;

// Zwraca null jeśli hasło spełnia kryteria, inaczej komunikat błędu.
export function validatePassword(password: string): string | null {
  return isPasswordStrong(password) ? null : PASSWORD_RULE_MESSAGE;
}
