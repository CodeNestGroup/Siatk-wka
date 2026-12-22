// Eksportuje wszystkie funkcje API z modułów subpakietów.
export * from './types';
export { ApiError, type ApiErrorCode } from './errors';

export { verifyLogin, changePassword, checkRegistrationAvailability, registerPlayer } from './auth';

export { fetchSessionPlayer, fetchPlayerProfile, updatePlayerSettings, fetchActivePlayers } from './players';

export { fetchNotificationMatches } from './matches';

export { signUpForMatch, cancelRegistrations } from './registrations';

export { fetchAnnouncements, fetchAnnouncementById, fetchCreatedStamps } from './announcements';

export { fetchComments, addComment, deleteComment, COMMENT_MAX_LENGTH } from './comments';

export { fetchMatchVotes, castMvpVote } from './mvp';

export { fetchPlayerBalance } from './finance';

export { fetchSeasonRows } from './seasons';

export {
  fetchSchedule,
  fetchMyRegistrationsWithOrder,
  fetchMatchView,
  prefetchNearestMatchView,
  takeNearestMatchView,
  dropNearestMatchViewPrefetch,
  fetchMyFinanceData,
  fetchSeasonData,
} from './screens';
