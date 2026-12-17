/**
 * Najbliższy prawdziwy mecz dla publicznej strony /o-aplikacji
 *
 * Co to jest: zapytanie o najbliższy nadchodzący mecz i jego zapisy, przerobione tak, żeby dało się je
 *   pokazać gościowi bez logowania (bilet w sekcji „Najbliższy mecz”).
 * Eksportuje: pobierzNajblizszyMeczPubliczny() → MeczPulpitu | null.
 * Używany przez: app/o-aplikacji/page.tsx (strona odświeżana co minutę, `revalidate`).
 * Uwagi:
 * - RODO / prywatność: do strony wychodzą tylko inicjały („J.K.”). Pełne imiona i nazwiska zostają
 *   na serwerze. Nie podajemy też id zawodników ani tego, kto zapłacił (zaplacone/wyslane zawsze false),
 *   bo to dane o konkretnych osobach. Inicjały w małej grupie dalej mogą kogoś wskazać — to decyzja
 *   Mateusza (2026-12-17), świadomie zamiast samej liczby zapisanych.
 * - Tytuł meczu ukryty (null → bilet pisze np. „Mecz poniedziałkowy”): w bazie bywają tytuły robocze
 *   („Test”, „X – nie zapisuj się”), których gość nie powinien oglądać.
 * - Pomijamy tylko mecze-blokady „… nie zapisuj się”. Testowe mecze „Test” celowo zostają
 *   (decyzja Mateusza 2026-12-17: strona jest na razie do pokazania, baza będzie czyszczona).
 * - Błąd bazy (np. przy buildzie bez dostępu) → null, a strona pokazuje przykładowy mecz.
 * - Zapytania po kolei, nie w Promise.all (pooler Supabase — patrz AGENTS.md).
 */
import { sql } from "@/lib/db"
import { kolumnyMeczu, type MeczPulpitu, type WierszMeczu, type ZawodnikWSkladzie } from "@/lib/mecze"

/** „Jan Kowalski” → „J.K.”, „Anna Maria Nowak-Lis” → „A.N.”, „Marek” → „M.”. */
export function inicjaly(nazwa: string | null): string {
  const czesci = (nazwa ?? "").normalize("NFC").trim().split(/\s+/).filter(Boolean)
  if (czesci.length === 0) return "?"
  const litera = (s: string) => (Array.from(s)[0] ?? "").toLocaleUpperCase("pl")
  return czesci.length === 1 ? `${litera(czesci[0])}.` : `${litera(czesci[0])}.${litera(czesci[czesci.length - 1])}.`
}

export async function pobierzNajblizszyMeczPubliczny(): Promise<MeczPulpitu | null> {
  try {
    const [m] = await sql<WierszMeczu[]>`
      select ${kolumnyMeczu(sql)}
      from matches m
      left join matches_status s on s.id = m.status_id
      where m.date >= (now() at time zone 'Europe/Warsaw')::date
        and (m.date + coalesce(m.time_start, time '00:00')) > (now() at time zone 'Europe/Warsaw')
        and not coalesce(s.name ilike '%odwo%', false)
        and coalesce(m.title, '') not ilike '%nie zapisuj%'
      order by m.date, m.time_start nulls last
      limit 1
    `
    if (!m) return null

    // Tylko id (do pominięcia podwójnych zapisów) i nazwa do inicjałów — nic więcej z players.
    const zapisy = await sql<{ player_id: string; nazwa: string | null }[]>`
      select r.player_id, p.full_name as nazwa
      from match_registrations r
      join players p on p.id = r.player_id
      where r.match_id = ${m.id}
      order by r.created_at nulls last, r.id
    `
    const widziani = new Set<string>()
    const lista: ZawodnikWSkladzie[] = []
    for (const z of zapisy) {
      if (widziani.has(z.player_id)) continue
      widziani.add(z.player_id)
      lista.push({ id: `z${lista.length + 1}`, nazwa: inicjaly(z.nazwa), zaplacone: false, wyslane: false, ja: false, druzyna: null })
    }

    return {
      id: m.id,
      data: m.data,
      start: m.start,
      koniec: m.koniec,
      poczatekIso: m.poczatek_iso,
      miejsce: m.miejsce?.trim() || "Hala Sportowa ESCO Jaworze",
      tytul: null,
      pojemnosc: m.pojemnosc,
      skladka: m.skladka,
      odwolany: false,
      rozliczony: m.rozliczony,
      rozpoczety: m.rozpoczety,
      wypisZamkniety: m.wypis_zamkniety,
      wypisDoMs: m.wypis_do_ms,
      sklad: lista.slice(0, m.pojemnosc),
      rezerwa: lista.slice(m.pojemnosc),
      moj: null,
      nieobecny: false,
    }
  } catch (e) {
    console.error("[o-aplikacji] Nie udało się pobrać najbliższego meczu:", e instanceof Error ? e.message : e)
    return null
  }
}
