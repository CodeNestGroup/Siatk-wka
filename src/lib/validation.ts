export const FORBIDDEN_NAME_CHARS = /[,()"'\\]/;

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) {
    return false;
  }
  if (/\s|,|\(|\)|'|"|\\|;|<|>/.test(trimmed)) {
    return false;
  }
  return /^[^@]+@[^@]+\.[^@.]{2,}$/.test(trimmed);
}

export function validatePersonName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0 || trimmed.length < 2) {
    return 'Imię i nazwisko musi mieć co najmniej 2 znaki.';
  }
  if (trimmed.length > 60) {
    return 'Imię i nazwisko może mieć najwyżej 60 znaków.';
  }
  if (FORBIDDEN_NAME_CHARS.test(trimmed)) {
    return 'Imię i nazwisko zawiera niedozwolone znaki (, ( ) " \' \\).';
  }
  return null;
}

export const PASSWORD_LABELS = ['min. 8 znaków', 'duża litera', 'cyfra', 'znak specjalny'];

export function passwordChecks(password: string): boolean[] {
  return [
    password.length >= 8,
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[\W_]/.test(password),
  ];
}

export function isPasswordStrong(password: string): boolean {
  const checks = passwordChecks(password);
  return checks[0] && checks[1] && checks[2] && checks[3];
}

export const PASSWORD_RULE_MESSAGE = 'Hasło musi mieć co najmniej 8 znaków, zawierać jedną wielką literę, jedną cyfrę oraz jeden znak specjalny.';

export function validatePassword(password: string): string | null {
  if (!isPasswordStrong(password)) {
    return PASSWORD_RULE_MESSAGE;
  }
  return null;
}
