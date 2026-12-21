// Moduł do pobierania i przetwarzania danych ogłoszeń z bazy Supabase.
import { db } from './client';
import { toApiError } from './errors';
import { one } from './shared';
import { logWarn } from '@/lib/log';
import type { AnnouncementDetail, AnnouncementListItem, CreatedStamp } from './types';

// Pobiera listę ostatnich ogłoszeń wraz z powiązanymi kategoriami i autorami.
export async function fetchAnnouncements(): Promise<AnnouncementListItem[]> {
  const { data, error } = await db
    .from('announcements')
    .select(
      `
      id, title, content, is_pinned, category_id, match_id, created_at, author_id,
      announcements_category ( id, name ),
      players:author_id ( full_name ),
      announcement_comments ( count )
    `
    )
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw toApiError(error, 'ogłoszenia');
  return (data ?? []).map((a: any) => {
    const { announcement_comments, ...rest } = a;
    return {
      ...rest,
      announcements_category: one(a.announcements_category),
      players: one(a.players),
      comment_count: one<{ count: number }>(announcement_comments)?.count ?? 0,
    };
  }) as AnnouncementListItem[];
}

// Pobiera szczegółowe dane pojedynczego ogłoszenia na podstawie jego ID.
export async function fetchAnnouncementById(id: string): Promise<AnnouncementDetail> {
  const { data, error } = await db
    .from('announcements')
    .select(
      `
      id, title, content, category_id, is_pinned, author_id, created_at, match_id,
      announcements_category ( id, name ),
      matches ( id, title, date, time_start, time_end, location, max_players, capacity, price_per_player, status_id ),
      players:author_id ( full_name, roles:role_id ( name ) )
    `
    )
    .eq('id', id)
    .single();
  if (error || !data) throw toApiError(error, 'ogłoszenie');
  const author = one(data.players as any) as any;
  return {
    ...data,
    announcements_category: one(data.announcements_category as any),
    matches: one(data.matches as any),
    players: author ? { ...author, roles: one(author.roles) } : null,
  } as AnnouncementDetail;
}

// Pobiera znaczniki czasu nowości dla podanej tabeli od określonego momentu.
export async function fetchCreatedStamps(kind: 'announcements' | 'matches', since: string | null): Promise<CreatedStamp[]> {
  const base = db.from(kind).select('id, created_at');
  const { data, error } = await (since ? base.gt('created_at', since) : base)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) {
    logWarn(`API: znaczniki nowości (${kind})`, error.message);
    return [];
  }
  return (data ?? []) as CreatedStamp[];
}
