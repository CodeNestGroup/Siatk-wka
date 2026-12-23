// Zgłaszanie komentarzy e-mailem do administratora (do czasu zgłoszeń przez API).
import { Linking } from 'react-native';
import { logWarn } from '@/lib/log';

export const REPORT_REASONS = ['Obraźliwy', 'Nękanie', 'Dane osobowe', 'Niezgodny z prawem', 'Inny'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export type CommentReport = {
  announcementTitle: string;
  author: string;
  date: string;
  content: string;
  reason: ReportReason;
  note: string;
};

// Adres zgłoszeń: osobny, a gdy go nie ma, adres administratora.
function reportEmail(): string | undefined {
  return process.env.EXPO_PUBLIC_REPORT_EMAIL?.trim() || process.env.EXPO_PUBLIC_ADMIN_EMAIL?.trim() || undefined;
}

// Otwiera klienta poczty z gotowym zgłoszeniem komentarza i zwraca wynik operacji.
export async function sendCommentReport(report: CommentReport): Promise<boolean> {
  const to = reportEmail();
  if (!to) return false;

  const subject = `Zgłoszenie komentarza: ${report.reason}`;
  const lines: string[] = [];
  lines.push(`Ogłoszenie: ${report.announcementTitle}`);
  lines.push(`Autor komentarza: ${report.author}`);
  lines.push(`Data komentarza: ${report.date}`);
  lines.push(`Powód: ${report.reason}`);
  if (report.note) {
    lines.push(`Opis: ${report.note}`);
  }
  lines.push('');
  lines.push('Treść komentarza:');
  lines.push(report.content);

  const body = lines.join('\n');
  const url = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return Linking.openURL(url).then(
    () => true,
    (e) => {
      logWarn('Zgłoszenie: brak aplikacji poczty', e);
      return false;
    }
  );
}
