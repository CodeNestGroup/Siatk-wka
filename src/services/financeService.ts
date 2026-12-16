import { supabase } from '@/lib/supabase';
import { computeMyFees, hasStarted, FinMatch, MyReg, FeeSummary } from '@/lib/finance';
import type { StatReg } from '@/lib/stats';

export type MyFinance = { summary: FeeSummary; balance: number };

// 40 meczów × ok. 20 zapisów < 1000 wierszy (domyślny limit PostgREST).
const chunk = <T,>(arr: T[], n = 40): T[][] => {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += n) {
    result.push(arr.slice(i, i + n));
  }
  return result;
};

export async function fetchMyFinance(meId: string, now: Date = new Date()): Promise<MyFinance> {
  // 1. Moje zapisy
  let myRegsData: any[] | null = null;
  let myRegsError: any = null;
  let hasReportedColumns = true;

  try {
    const { data, error } = await supabase
      .from('match_registrations')
      .select('id, match_id, is_paid, paid_from_credit, payment_reported_at, payment_method')
      .eq('player_id', meId)
      .order('created_at', { ascending: false })
      .limit(1000);

    if (error) {
      myRegsError = error;
      myRegsData = null;
    } else {
      myRegsData = data;
    }
  } catch (err: any) {
    myRegsError = err;
  }

  if (myRegsError) {
    // Sprawdź czy błąd dotyczy braku kolumn (np. payment_reported_at)
    const msg = myRegsError.message || '';
    if (msg.includes('payment_reported_at') || msg.includes('payment_method')) {
      hasReportedColumns = false;
      // Ponów z select bez kolumn płatności
      try {
        const { data, error } = await supabase
          .from('match_registrations')
          .select('id, match_id, is_paid, paid_from_credit')
          .eq('player_id', meId)
          .order('created_at', { ascending: false })
          .limit(1000);

        if (error) {
          console.warn('Finanse: Pobieranie moich rejestracji (retry)', error.message);
          throw new Error('Nie udało się wczytać finansów.');
        }
        myRegsData = data;
      } catch (retryErr: any) {
        console.warn('Finanse: Pobieranie moich rejestracji (retry)', retryErr.message);
        throw new Error('Nie udało się wczytać finansów.');
      }
    } else {
      console.warn('Finanse: Pobieranie moich rejestracji', myRegsError.message);
      throw new Error('Nie udało się wczytać finansów.');
    }
  }

  const myRegs: MyReg[] = (myRegsData ?? []).map((r) => ({
    id: String(r.id),
    matchId: r.match_id,
    isPaid: !!r.is_paid,
    paidFromCredit: !!r.paid_from_credit,
    reportedAt: hasReportedColumns ? r.payment_reported_at : null,
    method: hasReportedColumns ? r.payment_method : null,
  }));

  // 2. Mecze tych zapisów (unikalne match_id, kawałki 40)
  const matchIds = Array.from(new Set(myRegs.map((r) => r.matchId)));
  const matches: FinMatch[] = [];

  if (matchIds.length > 0) {
    const chunks = chunk(matchIds);
    let hasSettledColumn = true;

    for (const chunkIds of chunks) {
      let matchesData: any[] | null = null;
      let matchesError: any = null;

      try {
        const { data, error } = await supabase
          .from('matches')
          .select('id, date, time_start, title, price_per_player, capacity, max_players, status_id, season_id, is_settled')
          .in('id', chunkIds)
          .limit(1000);

        if (error) {
          matchesError = error;
          matchesData = null;
        } else {
          matchesData = data;
        }
      } catch (err: any) {
        matchesError = err;
      }

      if (matchesError) {
        const msg = matchesError.message || '';
        if (msg.includes('is_settled')) {
          hasSettledColumn = false;
          // Ponów bez is_settled
          try {
            const { data, error } = await supabase
              .from('matches')
              .select('id, date, time_start, title, price_per_player, capacity, max_players, status_id, season_id')
              .in('id', chunkIds)
              .limit(1000);

            if (error) {
              console.warn('Finanse: Pobieranie meczów (retry)', error.message);
              throw new Error('Nie udało się wczytać finansów.');
            }
            matchesData = data;
          } catch (retryErr: any) {
            console.warn('Finanse: Pobieranie meczów (retry)', retryErr.message);
            throw new Error('Nie udało się wczytać finansów.');
          }
        } else {
          console.warn('Finanse: Pobieranie meczów', matchesError.message);
          throw new Error('Nie udało się wczytać finansów.');
        }
      }

      if (matchesData) {
        matches.push(
          ...matchesData.map((m) => ({
            id: m.id,
            date: m.date,
            timeStart: m.time_start ?? null,
            title: m.title ?? null,
            price: Number(m.price_per_player) || 0,
            capacity: m.capacity,
            maxPlayers: m.max_players,
            statusId: m.status_id ?? null,
            seasonId: m.season_id ?? null,
            settled: hasSettledColumn ? !!m.is_settled : false,
          })),
        );
      }
    }
  }

  // 3. Zapisy wszystkich graczy TYLKO do ustalenia składu
  const allRegs: StatReg[] = [];
  if (matchIds.length > 0) {
    const chunks = chunk(matchIds);
    for (const chunkIds of chunks) {
      // Filtruj: nieodwołane (status_id !== 2), cena > 0, rozpoczęte
      const validMatchIds = chunkIds.filter((id) => {
        const m = matches.find((match) => match.id === id);
        if (!m) return false;
        if (m.statusId === 2) return false;
        if (m.price <= 0) return false;
        if (!hasStarted(m, now)) return false;
        return true;
      });

      if (validMatchIds.length === 0) continue;

      const { data: allRegsData, error: allRegsError } = await supabase
        .from('match_registrations')
        .select('id, match_id, player_id, created_at')
        .in('match_id', validMatchIds)
        .limit(1000);

      if (allRegsError) {
        console.warn('Finanse: zapisy do ustalenia składu', allRegsError.message);
        throw new Error('Nie udało się wczytać finansów.');
      } else {
        allRegs.push(
          ...(allRegsData ?? []).map((r) => ({
            id: String(r.id),
            matchId: r.match_id,
            playerId: r.player_id,
            createdAt: r.created_at ?? null,
            isPaid: false,
            paidFromCredit: false,
          })),
        );
      }
    }
  }

  // 4. Saldo depozytu
  let balance = 0;
  try {
    const { data, error } = await supabase
      .from('player_balances')
      .select('balance')
      .eq('id', meId)
      .maybeSingle();

    if (error) {
      console.warn('Finanse: Pobieranie salda', error.message);
      balance = 0;
    } else {
      balance = Number(data?.balance) || 0;
    }
  } catch (err: any) {
    console.warn('Finanse: Pobieranie salda', err.message);
    balance = 0;
  }

  // 5. Zwróć wynik
  return {
    summary: computeMyFees({ meId, matches, myRegs, allRegs, now }),
    balance,
  };
}
