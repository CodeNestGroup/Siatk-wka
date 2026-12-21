import { db } from './client';
import { ApiError, toApiError } from './errors';
import { one } from './shared';
import type { Comment } from './types';

// Komentarze pod ogłoszeniami. Baza pozwala na jeden komentarz na (announcement_id, author_id).

/** Maksymalna długość komentarza (to samo ograniczenie ma pole tekstowe na ekranie). */
export const COMMENT_MAX_LENGTH = 1000;

const COMMENT_SELECT =
  'id, announcement_id, author_id, content, created_at, players:author_id ( full_name, roles:role_id ( name ) )';

function normalize(c: any): Comment {
  const p = one(c.players) as any;
  return { ...c, players: p ? { ...p, roles: one(p.roles) } : null };
}

/** Do 200 komentarzy pod ogłoszeniem, od najstarszego. */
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

/**
 * Dodaje komentarz (przycięty do COMMENT_MAX_LENGTH). Pusty tekst = null (nic nie zapisano).
 * Drugi komentarz tego samego autora rzuca ApiError 'duplicate' z gotowym komunikatem.
 */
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
  return normalize(data);
}

/** Usuwa komentarz — tylko własny. */
export async function deleteComment(commentId: string, authorId: string): Promise<void> {
  const { error } = await db.from('announcement_comments').delete().eq('id', commentId).eq('author_id', authorId);
  if (error) throw toApiError(error, 'usunięcie komentarza');
}
