// ─────────────────────────────────────────────────────────────────────────────
// WARSTWA API — jedyne wejście aplikacji do bazy danych.
//
// Zasady:
//  1. Ekrany, komponenty, hooki i serwisy importują funkcje WYŁĄCZNIE stąd:
//       import { fetchMatchById } from '@/api/api';
//     Nikt poza src/api/ nie importuje klienta bazy (src/api/client.ts).
//  2. Nazwa funkcji i kształt zwracanych danych (src/api/types.ts) NIE zmieniają się w czasie.
//     Przy zmianie hostingu przepisujemy tylko ciała funkcji w src/api/*.ts i client.ts.
//  3. Funkcje nie zwracają { data, error } — przy błędzie rzucają ApiError (src/api/errors.ts)
//     z kodem 'not_found' | 'duplicate' | 'unknown'.
//
// Mapa: plik → tabele/funkcje bazy
//   auth.ts          verify_login, change_player_password, players (rejestracja)
//   players.ts       players
//   matches.ts       matches (+ match_registrations dla przypomnień)
//   registrations.ts match_registrations
//   announcements.ts announcements
//   comments.ts      announcement_comments
//   mvp.ts           match_mvp_votes
//   finance.ts       player_balances
//   seasons.ts       seasons
//   screens.ts       całe ekrany jednym zapytaniem (terminarz, moje zapisy, mecz, finanse, statystyki)
// ─────────────────────────────────────────────────────────────────────────────

export * from './types';
export { ApiError, type ApiErrorCode } from './errors';

export { verifyLogin, changePassword, checkRegistrationAvailability, registerPlayer } from './auth';

export {
  fetchSessionPlayer,
  fetchPlayerProfile,
  updatePlayerSettings,
  fetchActivePlayers,
  fetchPlayersByIds,
} from './players';

export {
  fetchScheduleMatches,
  fetchMatchById,
  fetchNearestMatch,
  fetchNearestMatchId,
  fetchNotificationMatches,
  fetchSeasonMatches,
  fetchFinanceMatches,
} from './matches';

export {
  fetchRegistrationOrder,
  fetchMyRegistrations,
  fetchMatchParticipants,
  signUpForMatch,
  cancelMatchSignUp,
  cancelRegistrations,
  fetchRegistrationsForMatches,
  fetchMyFinanceRegistrations,
} from './registrations';

export {
  fetchAnnouncements,
  fetchAnnouncementById,
  fetchMatchAnnouncements,
  fetchCreatedStamps,
} from './announcements';

export { fetchComments, addComment, deleteComment } from './comments';

export { fetchMatchVotes, castMvpVote, fetchVotesForMatches } from './mvp';

export { fetchPlayerBalance } from './finance';

export { fetchSeasonRows } from './seasons';

export {
  fetchSchedule,
  fetchMyRegistrationsWithOrder,
  fetchMatchView,
  fetchMyFinanceData,
  fetchSeasonData,
} from './screens';
