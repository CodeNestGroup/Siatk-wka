// Kształty danych zwracanych przez warstwę API. To jest KONTRAKT z ekranami:
// pola można dodawać, ale nie wolno ich zmieniać ani usuwać przy przenosinach na inny hosting.
// Nazwy pól odpowiadają kolumnom obecnej bazy (snake_case), bo tak czytają je ekrany.

export type NamedRef = { name: string };

/** Mecz w pełnej postaci, której używają ekrany (terminarz, widok meczu, ogłoszenie). */
export type Match = {
  id: string;
  title: string | null;
  date: string; // YYYY-MM-DD
  time_start: string; // HH:MM:SS
  time_end: string; // HH:MM:SS
  location: string;
  max_players: number;
  capacity: number | null;
  price_per_player: number;
  status_id: number;
  created_at: string;
};

/** Mecz do planowania przypomnień 24h przed startem. */
export type NotificationMatch = {
  id: string;
  title: string | null;
  date: string;
  time_start: string;
  location: string;
  status_id: number;
  isRegistered: boolean;
};

/** Zapis gracza na mecz — minimalna postać do liczenia składu/rezerwy (kolejność = created_at rosnąco). */
export type RegistrationOrderRow = {
  match_id: string;
  player_id: string;
  is_paid: boolean;
  created_at: string;
};

/** Zapis zalogowanego gracza razem z meczem (ekran Moje zapisy). */
export type MyRegistrationRow = {
  id: string;
  match_id: string;
  player_id: string;
  is_paid: boolean;
  created_at: string;
  matches: Omit<Match, 'created_at'> | null;
};

/** Uczestnik meczu z danymi gracza (widok meczu). */
export type MatchParticipant = {
  id: string;
  match_id: string;
  player_id: string;
  is_paid: boolean;
  created_at: string;
  players: {
    full_name: string;
    is_core_roster: boolean | null;
    core_order: number | null;
    roles: NamedRef | null;
  } | null;
};

/** Ogłoszenie na liście (zakładka Ogłoszenia). */
export type AnnouncementListItem = {
  id: string;
  title: string;
  content: string;
  is_pinned: boolean;
  category_id: number | null;
  match_id: string | null;
  created_at: string;
  author_id: string;
  announcements_category: { id: number; name: string } | null;
  players: { full_name: string } | null;
  comment_count: number;
};

/** Pełne ogłoszenie (ekran szczegółów). */
export type AnnouncementDetail = {
  id: string;
  title: string;
  content: string;
  category_id: number | null;
  is_pinned: boolean;
  author_id: string;
  created_at: string;
  match_id: string | null;
  announcements_category: { id: number; name: string } | null;
  matches: Omit<Match, 'created_at'> | null;
  players: { full_name: string; roles: NamedRef | null } | null;
};

/** Ogłoszenie przypięte do meczu (widok meczu). */
export type MatchAnnouncement = {
  id: string;
  title: string;
  content: string;
  category_id: number | null;
  is_pinned: boolean;
  author_id: string;
  created_at: string;
  match_id: string | null;
  players: { full_name: string } | null;
};

/** Znacznik "nowej pozycji" do kropek na zakładkach. */
export type CreatedStamp = { id: string; created_at: string };

export type Comment = {
  id: string;
  announcement_id: string;
  author_id: string;
  content: string;
  created_at: string;
  players: { full_name: string; roles: NamedRef | null } | null;
};

/** Gracz w sesji (getCurrentPlayer). */
export type SessionPlayer = {
  id: string;
  full_name: string;
  email?: string;
  phone?: string | null;
  role_id?: number | null;
  roles?: NamedRef | null;
  calendar_sync_enabled?: boolean;
};

/** Dane ekranu Profil. */
export type PlayerProfile = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  notif_match_reminders: boolean | null;
  calendar_sync_enabled: boolean | null;
  roles: NamedRef | null;
  player_status: NamedRef | null;
};

export type PlayerSettings = Partial<{
  notif_match_reminders: boolean;
  calendar_sync_enabled: boolean;
}>;

export type LoginResult =
  | { ok: true; playerId: string }
  | { ok: false; reason: 'pending' | 'invalid' };

export type ChangePasswordResult = 'ok' | 'wrong_password' | 'failed';

export type SeasonRow = {
  id: string;
  name: string | null;
  startedAt: string | null;
  closedAt: string | null;
};

// ── Dane ekranów pobierane jednym zapytaniem (embedding) ──────────────────────

/** Terminarz: mecze + zapisy do liczenia składu/rezerwy. */
export type ScheduleData = {
  matches: Match[];
  registrations: RegistrationOrderRow[];
};

/** Moje zapisy: moje zapisy z meczami + kolejność wszystkich zapisów na te mecze. */
export type MyRegistrationsData = {
  registrations: MyRegistrationRow[];
  order: RegistrationOrderRow[];
};

/** Widok meczu: mecz, skład, ogłoszenia i czy to najbliższy mecz (ekran Start). */
export type MatchViewData = {
  match: Match;
  participants: MatchParticipant[];
  announcements: MatchAnnouncement[];
  isNearest: boolean;
};
