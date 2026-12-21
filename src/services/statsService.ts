import { fetchActivePlayers, fetchSeasonData, fetchSeasonRows } from '@/api/api';
import { computeSeason, isCancelled, isPlayed, StatPlayer, SeasonStats } from '@/lib/stats';
import { logWarn } from '@/lib/log';

export type StatSeason = {
  id: string;
  name: string;
  startedAt: string | null;
  closedAt: string | null;
  current: boolean;
};

// Sezony zmieniają się rzadko, a pytają o nie Finanse i Statystyki — pamięć w module na 5 min.
const SEASONS_TTL_MS = 5 * 60 * 1000;
let seasonsCache: { at: number; data: StatSeason[] } | null = null;
const LOAD_ERROR = 'Nie udało się wczytać statystyk.';

export async function fetchSeasons(force = false): Promise<StatSeason[]> {
  if (!force && seasonsCache && Date.now() - seasonsCache.at < SEASONS_TTL_MS) return seasonsCache.data;
  try {
    const rows = await fetchSeasonRows();
    const data = rows.map((s) => {
      let name = s.name?.trim() ?? '';
      name = name.replace(/^sezon\s+/i, '');
      if (!name) {
        name = s.startedAt ? s.startedAt.slice(0, 4) : 'Sezon';
      }
      return {
        id: s.id,
        name,
        startedAt: s.startedAt,
        closedAt: s.closedAt,
        current: s.closedAt == null,
      };
    });
    seasonsCache = { at: Date.now(), data };
    return data;
  } catch (err: any) {
    logWarn('Statystyki: sezony', err?.message);
    throw new Error(LOAD_ERROR);
  }
}

export async function fetchSeasonStats(
  season: StatSeason,
  meId: string | null,
  now: Date = new Date(),
): Promise<SeasonStats> {
  try {
    // Mecze sezonu z zapisami, głosami i graczami (jedno zapytanie) oraz aktywni zawodnicy
    // (tylko sezon bieżący) — równolegle.
    const [seasonData, activePlayers] = await Promise.all([
      fetchSeasonData(season.id),
      season.current ? fetchActivePlayers() : Promise.resolve([] as StatPlayer[]),
    ]);

    // Liczą się tylko rozegrane i nieodwołane mecze — jak wcześniej.
    const matches = seasonData.matches;
    const counted = new Set(matches.filter((m) => !isCancelled(m) && isPlayed(m, now)).map((m) => m.id));
    const regs = seasonData.regs.filter((r) => counted.has(r.matchId));
    const votes = seasonData.votes.filter((v) => counted.has(v.matchId));

    // Gracze: aktywni + ci, którzy występują w liczonych zapisach i głosach.
    const playerMap = new Map<string, StatPlayer>(activePlayers.map((p) => [p.id, p]));
    const known = new Map(seasonData.players.map((p) => [p.id, p]));
    for (const id of [...regs.map((r) => r.playerId), ...votes.map((v) => v.votedForId)]) {
      const p = known.get(id);
      if (p && !playerMap.has(id)) playerMap.set(id, p);
    }

    // 4. Oblicz statystyki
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
    logWarn('Statystyki: sezon', err?.message);
    throw new Error(LOAD_ERROR);
  }
}
