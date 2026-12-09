/**
 * Mecze i zapisy — logika serwerowa nowej wersji appki
 *
 * Co to jest: zapytania SQL do pulpitu (lista meczów ze składami) oraz zapis i wypis zawodnika
 * w transakcji. Jedyne miejsce, które w nowej wersji zmienia `match_registrations`.
 * Eksportuje: typy MeczPulpitu/ZawodnikWSkladzie, pobierzMeczePulpitu(idGracza),
 * zapiszNaMecz(idMeczu, idGracza), wypiszZMeczu(idMeczu, idGracza), zglosNieobecnosc(idMeczu, idGracza),
 * cofnijNieobecnosc(idMeczu, idGracza), kwotaZwrotuDepozytu(tx, idMeczu, idGracza, skladka),
 * awansZRezerwy(...), powiadomOAwansie(awans, dataPl), wypiszZNadchodzacych(tx, idGracza, kto), BladZapisu.
 * Używany przez: app/api/pulpit/route.ts, app/api/mecze/[id]/zapis/route.ts,
 * app/api/mecze/nieobecnosc/route.ts, app/pulpit/page.tsx.
 * Uwagi (reguły przeniesione ze starego kodu, starej appki (usunięty components/dashboard/match-detail.tsx)):
 * - Skład = pierwsze `capacity` zapisów wg created_at, reszta to rezerwa.
 * - Zapis do składu z wystarczającym depozytem od razu go zużywa (paid_from_credit + wpis -składka
 *   w player_credit_ledger). Rezerwa depozytu nie zużywa — nie wiadomo, czy zagra.
 * - Wypis z miejsca opłaconego depozytem oddaje do depozytu to, co za ten mecz faktycznie z niego
 *   zeszło (suma wpisów w ledgerze), a nie bieżącą składkę — admin mógł ją zmienić po zapisie
 *   i zwrot bieżącej ceny dopisywał albo zabierał pieniądze (kwotaZwrotuDepozytu).
 * - Awans z rezerwy (ktoś ze składu się wypisał / admin zmienił skład lub limit): kto wszedł do składu,
 *   płaci depozytem jak przy zapisie do składu (gdy starcza) i dostaje push — wcześniej awans był „cichy”
 *   (lista liczona na nowo), bez depozytu i bez informacji, że gra.
 * - Dezaktywacja/usunięcie konta wypisuje z nadchodzących meczów (wypiszZNadchodzacych), żeby nie
 *   blokować miejsca w składzie kimś, kto nie może się już zalogować.
 * - Nowy zapis bez depozytu ma is_paid = false (gotówka zbierana na hali). Stary kod wstawiał
 *   is_paid = true każdemu, przez co rozliczenie meczu pokazywało wpłaty, których nie było.
 * - Tabela nie ma unikalnego klucza (mecz, zawodnik), więc zapis i wypis biorą blokadę na mecz
 *   (pg_advisory_xact_lock) — dwa szybkie kliknięcia nie wstawią dwóch wierszy i nie przepełnią składu.
 * - „Odwołany” rozpoznajemy po nazwie statusu (w bazie id 2 „Odwołany”), tak jak isMatchCancelled
 *   w lib/data.ts. Zapis/wypis możliwy do rozpoczęcia meczu (czas Europe/Warsaw).
 * - Nieobecność (tabela match_absences, supabase/nieobecnosci-migration.sql): zgłoszenie wypisuje
 *   z meczu (ze zwrotem depozytu jak wypis) i zostawia ślad dla admina; zapis na mecz je kasuje.
 *   Bez tabeli w bazie `nieobecny` jest zawsze false, a zgłoszenie kończy się błędem 503.
 */
import { after } from "next/server"
import type postgres from "postgres"
import { sql } from "@/lib/db"
import { sendPushToAll } from "@/lib/push-server"
import { czyJestNieobecnosc, czyJestZgloszenie } from "@/lib/zgloszenia"

// wyslane: zawodnik zgłosił wpłatę („Oznacz jako wysłane”), admin jeszcze nie potwierdził (lib/finanse.ts).
export type ZawodnikWSkladzie = { id: string; nazwa: string; zaplacone: boolean; wyslane: boolean; ja: boolean }

export type MeczPulpitu = {
  id: string
  data: string // RRRR-MM-DD
  start: string | null // GG:MM
  koniec: string | null
  poczatekIso: string // moment rozpoczęcia (strefa Europe/Warsaw) do odliczania
  miejsce: string
  tytul: string | null
  pojemnosc: number
  skladka: number
  odwolany: boolean
  rozliczony: boolean
  rozpoczety: boolean
  sklad: ZawodnikWSkladzie[]
  rezerwa: ZawodnikWSkladzie[]
  moj: "sklad" | "rezerwa" | null
  nieobecny: boolean // zalogowany zgłosił nieobecność na ten mecz
}

export class BladZapisu extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const czyUuid = (s: string) => UUID.test(s)

// Tytuł z bazy bywa po prostu datą (stary formularz wpisywał ją domyślnie) — wtedy traktujemy
// mecz jako „bez tytułu”, a ekran pokazuje np. „Mecz piątkowy”, jak w prototypie.
function czystyTytul(tytul: string | null, data: string): string | null {
  const t = tytul?.trim()
  return t && t !== data ? t : null
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export type Tx = postgres.TransactionSql<{}>

type WierszMeczu = {
  id: string; data: string; start: string | null; koniec: string | null; poczatek_iso: string; miejsce: string | null
  tytul: string | null; pojemnosc: number; skladka: number; odwolany: boolean; rozliczony: boolean; rozpoczety: boolean
}

// Funkcja, a nie stała: fragment SQL powstaje dopiero przy zapytaniu (build nie łączy się z bazą),
// i z tym samym klientem co zapytanie (także wewnątrz transakcji).
const kolumnyMeczu = (t: typeof sql | Tx) => t`
  m.id,
  to_char(m.date, 'YYYY-MM-DD') as data,
  to_char(m.time_start, 'HH24:MI') as start,
  to_char(m.time_end, 'HH24:MI') as koniec,
  to_char(((m.date + coalesce(m.time_start, time '19:00')) at time zone 'Europe/Warsaw') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as poczatek_iso,
  m.location as miejsce,
  m.title as tytul,
  coalesce(m.capacity, m.max_players, 12)::int as pojemnosc,
  coalesce(m.price_per_player, 0)::float8 as skladka,
  coalesce(s.name ilike '%odwo%', false) as odwolany,
  coalesce(m.is_settled, false) as rozliczony,
  (m.date + coalesce(m.time_start, time '00:00')) <= (now() at time zone 'Europe/Warsaw') as rozpoczety
`

/** Mecze od roku wstecz w przód, ze składem i rezerwą, z perspektywy zalogowanego zawodnika. */
export async function pobierzMeczePulpitu(idGracza: string): Promise<MeczPulpitu[]> {
  // poczatek_iso: godzina meczu w Polsce przeliczona jawnie na UTC ("Z"), niezależnie od strefy sesji bazy.
  const mecze = await sql<WierszMeczu[]>`
    select ${kolumnyMeczu(sql)}
    from matches m
    left join matches_status s on s.id = m.status_id
    where m.date >= (now() at time zone 'Europe/Warsaw')::date - 366
    order by m.date, m.time_start nulls last
  `
  if (mecze.length === 0) return []

  // Kolumna zgłoszenia wpłaty dochodzi migracją (supabase/zgloszenie-wplaty-migration.sql) — bez niej „false”.
  const kolWyslane = (await czyJestZgloszenie()) ? sql`r.payment_reported_at is not null` : sql`false`
  const zapisy = await sql<{ match_id: string; player_id: string; nazwa: string | null; zaplacone: boolean; wyslane: boolean }[]>`
    select r.match_id, r.player_id, p.full_name as nazwa, coalesce(r.is_paid, false) as zaplacone, ${kolWyslane} as wyslane
    from match_registrations r
    join players p on p.id = r.player_id
    where r.match_id = any(${mecze.map((m) => m.id)}::uuid[])
    order by r.created_at nulls last, r.id
  `
  const nieobecnosci = (await czyJestNieobecnosc())
    ? await sql<{ match_id: string }[]>`select match_id from match_absences where player_id = ${idGracza} and match_id = any(${mecze.map((m) => m.id)}::uuid[])`
    : []
  const nieobecny = new Set(nieobecnosci.map((n) => n.match_id))
  const wgMeczu = new Map<string, ZawodnikWSkladzie[]>()
  for (const z of zapisy) {
    const lista = wgMeczu.get(z.match_id) ?? []
    // Drugi zapis tej samej osoby (stary kod potrafił je wstawić) pomijamy, żeby nie zajmował miejsca.
    if (!lista.some((x) => x.id === z.player_id)) lista.push({ id: z.player_id, nazwa: z.nazwa?.trim() || "Zawodnik", zaplacone: z.zaplacone, wyslane: z.wyslane && !z.zaplacone, ja: z.player_id === idGracza })
    wgMeczu.set(z.match_id, lista)
  }

  return mecze.map((m) => {
    const lista = m.odwolany ? [] : wgMeczu.get(m.id) ?? []
    const sklad = lista.slice(0, m.pojemnosc)
    const rezerwa = lista.slice(m.pojemnosc)
    return {
      id: m.id,
      data: m.data,
      start: m.start,
      koniec: m.koniec,
      poczatekIso: m.poczatek_iso,
      miejsce: m.miejsce?.trim() || "Hala Sportowa ESCO Jaworze",
      tytul: czystyTytul(m.tytul, m.data),
      pojemnosc: m.pojemnosc,
      skladka: m.skladka,
      odwolany: m.odwolany,
      rozliczony: m.rozliczony,
      rozpoczety: m.rozpoczety,
      sklad,
      rezerwa,
      moj: sklad.some((z) => z.ja) ? "sklad" : rezerwa.some((z) => z.ja) ? "rezerwa" : null,
      nieobecny: nieobecny.has(m.id),
    }
  })
}

async function meczDoZmiany(tx: Tx, idMeczu: string) {
  await tx`select pg_advisory_xact_lock(hashtext(${idMeczu}))`
  const [m] = await tx<(WierszMeczu & { data_pl: string })[]>`
    select ${kolumnyMeczu(tx)}, to_char(m.date, 'DD.MM.YYYY') as data_pl
    from matches m left join matches_status s on s.id = m.status_id
    where m.id = ${idMeczu}
  `
  if (!m) throw new BladZapisu(404, "Nie ma takiego meczu.")
  if (m.odwolany) throw new BladZapisu(409, "Mecz jest odwołany.")
  if (m.rozliczony) throw new BladZapisu(409, "Mecz jest już rozliczony.")
  if (m.rozpoczety) throw new BladZapisu(409, "Mecz już się rozpoczął — zapis i wypis są zamknięte.")
  return m
}

/** Zapis na mecz. Zwraca, gdzie trafił zawodnik i czy składkę pokrył depozyt. Powtórny zapis nic nie zmienia. */
export async function zapiszNaMecz(idMeczu: string, idGracza: string) {
  const zNieobecnoscia = await czyJestNieobecnosc()
  return sql.begin(async (tx) => {
    const m = await meczDoZmiany(tx, idMeczu)
    // Zapis = „jednak będę”: zgłoszona wcześniej nieobecność na ten mecz przestaje obowiązywać.
    if (zNieobecnoscia) await tx`delete from match_absences where match_id = ${idMeczu} and player_id = ${idGracza}`
    const zapisani = await tx<{ player_id: string }[]>`
      select player_id from match_registrations where match_id = ${idMeczu} order by created_at nulls last, id
    `
    const ids = [...new Set(zapisani.map((z) => z.player_id))]
    const juz = ids.indexOf(idGracza)
    if (juz >= 0) return { miejsce: juz < m.pojemnosc ? ("sklad" as const) : ("rezerwa" as const), zDepozytu: false }

    const naRezerwe = ids.length >= m.pojemnosc
    // Blokada wiersza gracza: dwa zapisy na różne mecze (inna blokada meczu) albo wypłata depozytu w tym samym
    // czasie widziały to samo saldo i mogły zejść poniżej zera.
    await tx`select 1 from players where id = ${idGracza} for update`
    const [saldo] = await tx<{ balance: number }[]>`select coalesce(balance, 0)::float8 as balance from player_balances where id = ${idGracza}`
    const zDepozytu = !naRezerwe && m.skladka > 0 && (saldo?.balance ?? 0) >= m.skladka

    await tx`
      insert into match_registrations (match_id, player_id, is_paid, paid_from_credit)
      values (${idMeczu}, ${idGracza}, ${zDepozytu}, ${zDepozytu})
    `
    if (zDepozytu) {
      await tx`
        insert into player_credit_ledger (player_id, amount, reason, match_id, created_by)
        values (${idGracza}, ${-m.skladka}, ${"Wykorzystano depozyt — mecz " + m.data_pl}, ${idMeczu}, ${idGracza})
      `
    }
    return { miejsce: naRezerwe ? ("rezerwa" as const) : ("sklad" as const), zDepozytu }
  })
}

/** Wypis z meczu. Gdy miejsce było opłacone depozytem — zwrot składki do depozytu. */
export async function wypiszZMeczu(idMeczu: string, idGracza: string) {
  const w = await sql.begin(async (tx) => {
    const m = await meczDoZmiany(tx, idMeczu)
    return { ...(await wypiszWTransakcji(tx, m, idMeczu, idGracza)), data: m.data_pl }
  })
  powiadomOAwansie(w.awans, w.data)
  return { zwrot: w.zwrot, usunieto: w.usunieto }
}

async function listaZapisow(tx: Tx, idMeczu: string) {
  const w = await tx<{ player_id: string; is_paid: boolean }[]>`
    select player_id, coalesce(is_paid, false) as is_paid from match_registrations where match_id = ${idMeczu} order by created_at nulls last, id`
  const ids: string[] = []
  for (const z of w) if (!ids.includes(z.player_id)) ids.push(z.player_id)
  return { ids, oplaceni: new Set(w.filter((z) => z.is_paid).map((z) => z.player_id)) }
}

export type Awans = { id: string; zDepozytu: boolean }

/**
 * Po zmianie listy: kto był na rezerwie (indeks >= pojemnoscPrzed na liście `przed`), a teraz jest w składzie,
 * płaci depozytem (gdy nieopłacony i saldo starcza). Nowo dopisani (spoza `przed`) się nie liczą.
 */
export async function awansZRezerwy(
  tx: Tx, idMeczu: string, przed: string[], pojemnoscPrzed: number, pojemnoscPo: number, skladka: number, dataPl: string, kto: string,
): Promise<Awans[]> {
  const po = await listaZapisow(tx, idMeczu)
  const awans: Awans[] = []
  for (const id of po.ids.slice(0, pojemnoscPo)) {
    if (przed.indexOf(id) < pojemnoscPrzed) continue
    let zDepozytu = false
    if (skladka > 0 && !po.oplaceni.has(id)) {
      await tx`select 1 from players where id = ${id} for update` // jak w zapiszNaMecz
      const [s] = await tx<{ balance: number }[]>`select coalesce(balance, 0)::float8 as balance from player_balances where id = ${id}`
      zDepozytu = (s?.balance ?? 0) >= skladka
    }
    if (zDepozytu) {
      await tx`update match_registrations set is_paid = true, paid_from_credit = true where match_id = ${idMeczu} and player_id = ${id}`
      await tx`
        insert into player_credit_ledger (player_id, amount, reason, match_id, created_by)
        values (${id}, ${-skladka}, ${"Wykorzystano depozyt — mecz " + dataPl}, ${idMeczu}, ${kto})`
    }
    awans.push({ id, zDepozytu })
  }
  return awans
}

/** Push do tych, którzy weszli z rezerwy do składu. Wołać po zatwierdzeniu transakcji. */
export function powiadomOAwansie(awans: Awans[], dataPl: string) {
  for (const zDep of [true, false]) {
    const ids = awans.filter((a) => a.zDepozytu === zDep).map((a) => a.id)
    if (!ids.length) continue
    after(() =>
      sendPushToAll({
        title: `Wchodzisz do składu — mecz ${dataPl.slice(0, 5)}`,
        body: zDep ? "Zwolniło się miejsce i jesteś w składzie. Składkę pokrył depozyt." : "Zwolniło się miejsce i jesteś w składzie.",
        url: "/pulpit",
        onlyPlayerIds: ids,
      }).catch((e) => console.error("[mecze/awans-push]", e instanceof Error ? e.message : e)),
    )
  }
}

/**
 * Wypis ze wszystkich nadchodzących (nierozpoczętych, nieodwołanych, nierozliczonych) meczów — przy dezaktywacji
 * i usunięciu konta. Ze zwrotem depozytu i awansem z rezerwy. Zwraca awanse do powiadomienia po transakcji.
 */
export async function wypiszZNadchodzacych(tx: Tx, idGracza: string, kto: string) {
  const mecze = await tx<{ id: string }[]>`
    select distinct r.match_id as id from match_registrations r
    join matches m on m.id = r.match_id left join matches_status s on s.id = m.status_id
    where r.player_id = ${idGracza} and not coalesce(m.is_settled, false) and not coalesce(s.name ilike '%odwo%', false)
      and (m.date + coalesce(m.time_start, time '00:00')) > (now() at time zone 'Europe/Warsaw')`
  const awanse: { awans: Awans[]; data: string }[] = []
  for (const { id } of mecze) {
    let m: Awaited<ReturnType<typeof meczDoZmiany>>
    try {
      m = await meczDoZmiany(tx, id)
    } catch (e) {
      if (e instanceof BladZapisu) continue // mecz właśnie się zaczął / zmienił status — zostawiamy zapis
      throw e
    }
    const w = await wypiszWTransakcji(tx, m, id, idGracza, kto)
    if (w.awans.length) awanse.push({ awans: w.awans, data: m.data_pl })
  }
  return awanse
}

/**
 * Ile oddać do depozytu za mecz: minus suma wpisów w ledgerze dla (mecz, zawodnik), czyli to, co netto
 * zeszło z depozytu. Gdy wpisów z match_id nie ma wcale (zapisy ze starej appki), zwracamy bieżącą składkę.
 */
export async function kwotaZwrotuDepozytu(tx: Tx, idMeczu: string, idGracza: string, skladka: number): Promise<number> {
  const [w] = await tx<{ ile: number; netto: number }[]>`
    select count(*)::int as ile, coalesce(-sum(amount), 0)::float8 as netto
    from player_credit_ledger where match_id = ${idMeczu} and player_id = ${idGracza}`
  const kwota = w && w.ile > 0 ? w.netto : skladka
  return Math.max(0, Math.round(kwota * 100) / 100)
}

async function wypiszWTransakcji(tx: Tx, m: WierszMeczu & { data_pl: string }, idMeczu: string, idGracza: string, kto = idGracza) {
  const { ids: przed } = await listaZapisow(tx, idMeczu)
  const usuniete = await tx<{ paid_from_credit: boolean }[]>`
    delete from match_registrations where match_id = ${idMeczu} and player_id = ${idGracza}
    returning coalesce(paid_from_credit, false) as paid_from_credit
  `
  if (usuniete.length === 0) return { zwrot: false, usunieto: false, awans: [] as Awans[] }
  const kwota = usuniete.some((u) => u.paid_from_credit) ? await kwotaZwrotuDepozytu(tx, idMeczu, idGracza, m.skladka) : 0
  const zwrot = kwota > 0
  if (zwrot) {
    await tx`
      insert into player_credit_ledger (player_id, amount, reason, match_id, created_by)
      values (${idGracza}, ${kwota}, ${"Zwrot depozytu — wypisano z meczu " + m.data_pl}, ${idMeczu}, ${kto})
    `
  }
  const awans = await awansZRezerwy(tx, idMeczu, przed, m.pojemnosc, m.pojemnosc, m.skladka, m.data_pl, kto)
  return { zwrot, usunieto: true, awans }
}

/** Zgłoszenie nieobecności na mecz: wypis (jeśli był zapis, ze zwrotem depozytu) + ślad dla admina. */
export async function zglosNieobecnosc(idMeczu: string, idGracza: string) {
  if (!(await czyJestNieobecnosc())) throw new BladZapisu(503, "Zgłaszanie nieobecności nie jest jeszcze włączone.")
  const w = await sql.begin(async (tx) => {
    const m = await meczDoZmiany(tx, idMeczu)
    const { zwrot, usunieto, awans } = await wypiszWTransakcji(tx, m, idMeczu, idGracza)
    await tx`insert into match_absences (match_id, player_id) values (${idMeczu}, ${idGracza}) on conflict (match_id, player_id) do nothing`
    return { wypisany: usunieto, zwrot, awans, data: m.data_pl }
  })
  powiadomOAwansie(w.awans, w.data)
  return { wypisany: w.wypisany, zwrot: w.zwrot }
}

/** Cofnięcie zgłoszonej nieobecności (bez ponownego zapisu — ten robi zapiszNaMecz). */
export async function cofnijNieobecnosc(idMeczu: string, idGracza: string) {
  if (!(await czyJestNieobecnosc())) return
  await sql`delete from match_absences where match_id = ${idMeczu} and player_id = ${idGracza}`
}
