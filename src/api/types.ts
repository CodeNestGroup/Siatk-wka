// Definicje typów TypeScript dla modelu danych aplikacji ESCO VolleyManager.
export type NamedRef = { name: string };

// Reprezentacja meczu z danymi logistycznymi i statusami.
export type Match = {
  id: string;
  title: string | null;
  date: string;
  time_start: string;
  time_end: string;
  location: string;
  max_players: number;
  capacity: number | null;
  price_per_player: number;
  status_id: number;
  created_at: string;
};

// Skrócony obiekt meczu do wyświetlania w powiadomieniach listy.
export type NotificationMatch = {
  id: string;
  title: string | null;
  date: string;
  time_start: string;
  location: string;
  status_id: number;
  isRegistered: boolean;
};

// Zapis gracza na mecz; created_at ustala kolejność składu.
export type RegistrationOrderRow = {
  match_id: string;
  player_id: string;
  created_at: string;
};

// Szczegółowe dane o rejestracji użytkownika wraz z informacją o płatności.
export type MyRegistrationRow = {
  id: string;
  match_id: string;
  player_id: string;
  is_paid: boolean;
  created_at: string;
  matches: Omit<Match, 'created_at'> | null;
};

// Pełny skład uczestników meczu z danymi osobowymi zawodników.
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

// Pozycja ogłoszenia w liście z podstawowymi metadanymi i licznikiem komentarzy.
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

// Szczegółowe dane ogłoszenia wraz z powiązanym meczem i autorem.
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

// Wersja ogłoszenia specyficzna dla widoku szczegółowego pojedynczego meczu.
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

// Minimalny typ zawierający identyfikator oraz datę utworzenia rekordu.
export type CreatedStamp = { id: string; created_at: string };

// Reprezentacja komentarza pod ogłoszeniem z danymi autora.
export type Comment = {
  id: string;
  announcement_id: string;
  author_id: string;
  content: string;
  created_at: string;
  players: { full_name: string; roles: NamedRef | null } | null;
};

// Dane sesji zalogowanego gracza potrzebne do zarządzania profilem.
export type SessionPlayer = {
  id: string;
  full_name: string;
  role_id?: number | null;
  player_status_id?: number | null;
  roles?: NamedRef | null;
  calendar_sync_enabled?: boolean;
};

// Pełny profil zawodnika z danymi kontaktowymi i preferencjami powiadomień.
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

// Typ dla częściowej aktualizacji ustawień powiadamiania użytkownika.
export type PlayerSettings = Partial<{
  notif_match_reminders: boolean;
  calendar_sync_enabled: boolean;
}>;

// Unia typów określająca wynik operacji logowania z informacją o błędzie.
export type LoginResult =
  | { ok: true; playerId: string }
  | { ok: false; reason: 'pending' | 'invalid' };

// Wynik operacji zmiany hasła w formacie prostego ciągu znaków.
export type ChangePasswordResult = 'ok' | 'wrong_password' | 'failed';

// Sezon z datą rozpoczęcia i zamknięcia.
export type SeasonRow = {
  id: string;
  name: string | null;
  startedAt: string | null;
  closedAt: string | null;
};

// Zestaw danych wymaganych do renderowania pełnego harmonogramu meczów.
export type ScheduleData = {
  matches: Match[];
  registrations: RegistrationOrderRow[];
};

// Dane potrzebne do wyświetlenia listy własnych rejestracji gracza.
export type MyRegistrationsData = {
  registrations: MyRegistrationRow[];
  order: RegistrationOrderRow[];
};

// Kompletny kontekst widoku pojedynczego meczu z uczestnikami i ogłoszeniami.
export type MatchViewData = {
  match: Match;
  participants: MatchParticipant[];
  announcements: MatchAnnouncement[];
  isNearest: boolean;
};
