// ─────────────────────────────────────────────────────────────────────────────
// WARSTWA API — jedyne wejście aplikacji do bazy danych.
//
// Zasady:
//  1. Ekrany, komponenty, hooki i serwisy importują funkcje WYŁĄCZNIE stąd:
//       import { fetchMatchView } from '@/api/api';
//     Nikt poza src/api/ nie importuje klienta bazy (src/api/client.ts).
//  2. Nazwa funkcji i kształt zwracanych danych (src/api/types.ts) NIE zmieniają się w czasie.
//     Przy zmianie hostingu przepisujemy tylko ciała funkcji w src/api/*.ts i client.ts.
//  3. Funkcje nie zwracają { data, error } — przy błędzie rzucają ApiError (src/api/errors.ts)
//     z kodem 'not_found' | 'duplicate' | 'unknown' i komunikatem bezpiecznym do pokazania.
//
// Mapa: plik → tabele/funkcje bazy
//   auth.ts          verify_login, change_player_password, players (rejestracja)
//   players.ts       players
//   matches.ts       match_registrations → matches (przypomnienia)
//   registrations.ts match_registrations (zapis / wypis)
//   announcements.ts announcements
//   comments.ts      announcement_comments
//   mvp.ts           match_mvp_votes
//   finance.ts       player_balances
//   seasons.ts       seasons
//   screens.ts       całe ekrany jednym zapytaniem (terminarz, moje zapisy, mecz, finanse, statystyki)
//   shared.ts        wspólne listy kolumn i mapowanie wierszy (tylko dla src/api/)
// ─────────────────────────────────────────────────────────────────────────────

export * from './types';
export { ApiError, type ApiErrorCode } from './errors';

export { verifyLogin, changePassword, checkRegistrationAvailability, registerPlayer } from './auth';

export { fetchSessionPlayer, fetchPlayerProfile, updatePlayerSettings, fetchActivePlayers } from './players';

export { fetchNotificationMatches } from './matches';

export { signUpForMatch, cancelMatchSignUp, cancelRegistrations } from './registrations';

export { fetchAnnouncements, fetchAnnouncementById, fetchCreatedStamps } from './announcements';

export { fetchComments, addComment, deleteComment, COMMENT_MAX_LENGTH } from './comments';

export { fetchMatchVotes, castMvpVote } from './mvp';

export { fetchPlayerBalance } from './finance';

export { fetchSeasonRows } from './seasons';

export {
  fetchSchedule,
  fetchMyRegistrationsWithOrder,
  fetchMatchView,
  fetchMyFinanceData,
  fetchSeasonData,
} from './screens';
