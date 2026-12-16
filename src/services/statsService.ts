import { supabase } from '@/lib/supabase';
import {
  computeSeason,
  isCancelled,
  isPlayed,
  StatMatch,
  StatReg,
  StatVote,
  StatPlayer,
  SeasonStats,
} from '@/lib/stats';

export type StatSeason = {
  id: string;
  name: string;
  startedAt: string | null;
  closedAt: string | null;
  current: boolean;
};

// 40 meczów × ok. 20 zapisów < 1000 wierszy (domyślny limit PostgREST).
const chunk = <T,>(arr: T[], n = 40): T[][] => {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += n) {
    result.push(arr.slice(i, i + n));
  }
  return result;
};

export async function fetchSeasons(): Promise<StatSeason[]> {
  try {
    const { data, error } = await supabase
      .from('seasons')
      .select('id, name, started_at, closed_at')
      .order('started_at', { ascending: false })
      .limit(50);

    if (error) {
      console.warn('Statystyki: Pobieranie sezonów', error.message);
      throw new Error('Nie udało się wczytać statystyk.');
    }

    return (data ?? []).map((s) => {
      let name = s.name?.trim() ?? '';
      name = name.replace(/^sezon\s+/i, '');
      if (!name) {
        name = s.started_at ? s.started_at.slice(0, 4) : 'Sezon';
      }
      return {
        id: s.id,
        name,
        startedAt: s.started_at,
        closedAt: s.closed_at,
        current: s.closed_at == null,
      };
    });
  } catch (err: any) {
    if (err instanceof Error && err.message === 'Nie udało się wczytać statystyk.') {
      throw err;
    }
    console.warn('Statystyki: Pobieranie sezonów', err.message);
    throw new Error('Nie udało się wczytać statystyk.');
  }
}

export async function fetchSeasonStats(
  season: StatSeason,
  meId: string | null,
  now: Date = new Date(),
): Promise<SeasonStats> {
  try {
    // 1. Pobierz mecze
    const { data: matchesData, error: matchesError } = await supabase
      .from('matches')
      .select('id, date, time_end, price_per_player, capacity, max_players, status_id')
      .eq('season_id', season.id)
      .order('date', { ascending: true })
      .limit(400);

    if (matchesError) {
      console.warn('Statystyki: Pobieranie meczów', matchesError.message);
      throw new Error('Nie udało się wczytać statystyk.');
    }

    const matches: StatMatch[] = (matchesData ?? []).map((m) => ({
      id: m.id,
      date: m.date,
      timeEnd: m.time_end ?? null,
      price: Number(m.price_per_player) || 0,
      capacity: m.capacity,
      maxPlayers: m.max_players,
      statusId: m.status_id ?? null,
    }));

    // 2. Filtruj ID meczów (odwołane i rozegrane)
    const ids = matches
      .filter((m) => !isCancelled(m) && isPlayed(m, now))
      .map((m) => m.id);

    let regs: StatReg[] = [];
    let votes: StatVote[] = [];

    if (ids.length > 0) {
      const chunks = chunk(ids);

      // 3. Pobierz rejestracje kawałkami
      for (const chunkIds of chunks) {
        const { data: regsData, error: regsError } = await supabase
          .from('match_registrations')
          .select('id, match_id, player_id, created_at, is_paid, paid_from_credit')
          .in('match_id', chunkIds)
          .limit(5000);

        if (regsError) {
          console.warn('Statystyki: Pobieranie rejestracji', regsError.message);
          throw new Error('Nie udało się wczytać statystyk.');
        }

        regs = regs.concat(
          (regsData ?? []).map((r) => ({
            id: String(r.id),
            matchId: r.match_id,
            playerId: r.player_id,
            createdAt: r.created_at ?? null,
            isPaid: !!r.is_paid,
            paidFromCredit: !!r.paid_from_credit,
          })),
        );
      }

      // 4. Pobierz głosy kawałkami
      for (const chunkIds of chunks) {
        const { data: votesData, error: votesError } = await supabase
          .from('match_mvp_votes')
          .select('match_id, voted_for_id')
          .in('match_id', chunkIds)
          .limit(10000);

        if (votesError) {
          console.warn('Statystyki: Pobieranie głosów', votesError.message);
          throw new Error('Nie udało się wczytać statystyk.');
        }

        votes = votes.concat(
          (votesData ?? []).map((v) => ({
            matchId: v.match_id,
            votedForId: v.voted_for_id,
          })),
        );
      }
    }

    // 5. Pobierz graczy
    const playerMap = new Map<string, StatPlayer>();

    // Jeśli sezon aktualny, pobierz aktywnych zawodników
    if (season.current) {
      const { data: activePlayersData, error: activePlayersError } = await supabase
        .from('players')
        .select('id, full_name, player_status_id, is_core_roster, core_order')
        .eq('player_status_id', 1)
        .limit(500);

      if (activePlayersError) {
        console.warn('Statystyki: Pobieranie aktywnych zawodników', activePlayersError.message);
        throw new Error('Nie udało się wczytać statystyk.');
      }

      for (const p of activePlayersData ?? []) {
        playerMap.set(p.id, {
          id: p.id,
          name: p.full_name?.trim() || 'Zawodnik',
          active: p.player_status_id === 1,
          position: p.is_core_roster ? (p.core_order ?? null) : null,
        });
      }
    }

    // Zbierz brakujące ID z rejestracji i głosów
    const missingIds = new Set<string>();
    for (const r of regs) {
      if (!playerMap.has(r.playerId)) {
        missingIds.add(r.playerId);
      }
    }
    for (const v of votes) {
      if (!playerMap.has(v.votedForId)) {
        missingIds.add(v.votedForId);
      }
    }

    // Pobierz brakujących graczy kawałkami
    if (missingIds.size > 0) {
      const missingIdsArray = Array.from(missingIds);
      const missingChunks = chunk(missingIdsArray);

      for (const chunkIds of missingChunks) {
        const { data: missingPlayersData, error: missingPlayersError } = await supabase
          .from('players')
          .select('id, full_name, player_status_id, is_core_roster, core_order')
          .in('id', chunkIds)
          .limit(500);

        if (missingPlayersError) {
          console.warn('Statystyki: Pobieranie brakujących zawodników', missingPlayersError.message);
          throw new Error('Nie udało się wczytać statystyk.');
        }

        for (const p of missingPlayersData ?? []) {
          playerMap.set(p.id, {
            id: p.id,
            name: p.full_name?.trim() || 'Zawodnik',
            active: p.player_status_id === 1,
            position: p.is_core_roster ? (p.core_order ?? null) : null,
          });
        }
      }
    }

    // 6. Oblicz statystyki
    return computeSeason({
      current: season.current,
      matches,
      regs,
      votes,
      players: [...playerMap.values()],
      meId,
      now,
    });
  } catch (err: any) {
    if (err instanceof Error && err.message === 'Nie udało się wczytać statystyk.') {
      throw err;
    }
    console.warn('Statystyki: Pobieranie statystyk sezonu', err.message);
    throw new Error('Nie udało się wczytać statystyk.');
  }
}
