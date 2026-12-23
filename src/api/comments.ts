// Moduł API do obsługi komentarzy pod ogłoszeniami meczowymi.
import { db } from './client';
import { ApiError, toApiError } from './errors';
import { one } from './shared';
import type { Comment } from './types';
import { invalidate } from '@/lib/freshness';

// Maksymalna długość treści komentarza w znakach.
export const COMMENT_MAX_LENGTH = 1000;

// Definicja kolumn do pobrania z bazy danych wraz z powiązanymi danymi gracza.
const COMMENT_SELECT =
  'id, announcement_id, author_id, content, created_at, players:author_id ( full_name, roles:role_id ( name ) )';

// Normalizuje surowe dane z Supabase do typowego obiektu Comment.
function normalize(c: any): Comment {
  const p = one(c.players) as any;
  return { ...c, players: p ? { ...p, roles: one(p.roles) } : null };
}

// Pobiera listę komentarzy dla konkretnego ogłoszenia, posortowaną chronologicznie.
export async function fetchComments(announcementId: string): Promise<Comment[]> {
  const { data, error } = await db
    .from('announcement_comments')
    .select(COMMENT_SELECT)
    .eq('announcement_id', announcementId)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) throw toApiError(error, 'komentarze');
  return (data ?? []).map(normalize);
}

// Dodaje nowy komentarz po weryfikacji treści i unikalności dla użytkownika.
export async function addComment(announcementId: string, authorId: string, content: string): Promise<Comment | null> {
  const text = content.trim().slice(0, COMMENT_MAX_LENGTH);
  if (!text) return null;
  const { data, error } = await db
    .from('announcement_comments')
    .insert({ announcement_id: announcementId, author_id: authorId, content: text })
    .select(COMMENT_SELECT)
    .single();
  if (error || !data) {
    const apiError = toApiError(error, 'dodanie komentarza');
    if (apiError.code === 'duplicate') {
      throw new ApiError('duplicate', 'Możesz dodać tylko jeden komentarz do ogłoszenia.', error);
    }
    throw apiError;
  }
  // Liczba komentarzy jest na liście ogłoszeń, a treść w szczegółach.
  invalidate('announcement');
  return normalize(data);
}

// Usuwa komentarz tylko jeśli jest on własnością zalogowanego użytkownika.
export async function deleteComment(commentId: string, authorId: string): Promise<void> {
  const { data, error } = await db
    .from('announcement_comments')
    .delete()
    .eq('id', commentId)
    .eq('author_id', authorId)
    .select('id');
  if (error) throw toApiError(error, 'usunięcie komentarza');
  if (!data?.length) throw new ApiError('not_found', 'Nie udało się usunąć komentarza — nie istnieje albo brak uprawnień.');
  invalidate('announcement');
}
