// Adresy dokumentów i kontaktu w sprawie danych z .env; pusty wpis ukrywa wiersz w aplikacji.

export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL?.trim() || undefined;
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL?.trim() || undefined;
export const DELETE_ACCOUNT_URL = process.env.EXPO_PUBLIC_DELETE_ACCOUNT_URL?.trim() || undefined;
export const DATA_CONTACT_EMAIL = process.env.EXPO_PUBLIC_DATA_CONTACT_EMAIL?.trim() || undefined;

export type LegalLink = { label: string; url: string };

// Wiersze sekcji „Dokumenty i kontakt” w Profilu: tylko te z ustawionym adresem.
export const LEGAL_LINKS: LegalLink[] = [
  { label: 'Regulamin', url: TERMS_URL },
  { label: 'Polityka prywatności', url: PRIVACY_URL },
  { label: 'Usuwanie konta przez stronę', url: DELETE_ACCOUNT_URL },
  { label: 'Kontakt w sprawie danych', url: DATA_CONTACT_EMAIL && `mailto:${encodeURIComponent(DATA_CONTACT_EMAIL)}` },
].filter((link): link is LegalLink => !!link.url);
