/**
 * Mecze i zapisy — logika serwerowa nowej wersji appki
 *
 * Co to jest: zapytania SQL do pulpitu (lista meczów ze składami i drużynami) oraz zapis i wypis zawodnika
 * w transakcji.
 * Eksportuje: typy MeczPulpitu/ZawodnikWSkladzie, pobierzMeczePulpitu(idGracza, ids?), kolumnyMeczu/WierszMeczu (też dla lib/oferta-mecz.ts),
 * zapiszNaMecz(idMeczu, idGracza), wypiszZMeczu(idMeczu, idGracza), zglosNieobecnosc(idMeczu, idGracza),
 * cofnijNieobecnosc(idMeczu, idGracza), kwotaZwrotuDepozytu(tx, idMeczu, idGracza, skladka),
 * pobierzDepozytPrzyAwansie(tx, mecz, skladPrzed, skladPo, kto), powiadomOAwansie(awans), terminWypisu,
 * zablokujDepozyty, zablokujMecz, BladZapisu.
 * Używany przez: app/api/pulpit/route.ts, app/api/mecze/[id]/zapis/route.ts,
 * app/api/mecze/nieobecnosc/route.ts, app/pulpit/page.tsx, lib/ogloszenia.ts.
 * Uwagi (reguły przeniesione ze starego kodu, starej appki (usunięty components/dashboard/match-detail.tsx)):
 * - Zmiany płatności i rozliczenie biorą tę samą blokadę co zapisy, żeby wpłata
 *   trafiła do rozliczenia albo została zaksięgowana po nim.
 * - Przed odczytem dostępnych środków blokujemy depozyty po blokadzie meczu, bo ten sam
 *   zawodnik może równocześnie zapisywać się na inne mecze.
 * - Skład = pierwsze `capacity` zapisów wg created_at, reszta to rezerwa.
 * - Zapis do składu z wystarczającym depozytem od razu go zużywa (paid_from_credit + wpis -składka
 *   w player_credit_ledger). Rezerwa depozytu nie zużywa — nie wiadomo, czy zagra. Gdy osoba z rezerwy
 *   awansuje do składu, depozyt jest pobierany w tym momencie (pobierzDepozytPrzyAwansie, też z admin-mecze).
 * - Wypis z miejsca opłaconego depozytem oddaje do depozytu to, co za ten mecz faktycznie z niego
 *   zeszło (suma wpisów w ledgerze), a nie bieżącą składkę — admin mógł ją zmienić po zapisie
 *   i zwrot bieżącej ceny dopisywał albo zabierał pieniądze (kwotaZwrotuDepozytu).
 * - Nowy zapis bez depozytu ma is_paid = false (gotówka zbierana na hali). Stary kod wstawiał
 *   is_paid = true każdemu, przez co rozliczenie meczu pokazywało wpłaty, których nie było.
 * - Tabela nie ma unikalnego klucza (mecz, zawodnik), więc zapis i wypis biorą blokadę na mecz
 *   (pg_advisory_xact_lock) — dwa szybkie kliknięcia nie wstawią dwóch wierszy i nie przepełnią składu.
 * - „Odwołany” rozpoznajemy po nazwie statusu (w bazie id 2 „Odwołany”), tak jak isMatchCancelled
 *   w lib/data.ts. Zapis do rozpoczęcia, wypis do GODZ_WYPISU godzin wcześniej (Europe/Warsaw).
 * - Nieobecność (tabela match_absences, supabase/nieobecnosci-migration.sql): zgłoszenie wypisuje
 *   z meczu (ze zwrotem depozytu jak wypis) i zostawia ślad dla admina; zapis na mecz je kasuje.
 *   Bez tabeli w bazie `nieobecny` jest zawsze false, a zgłoszenie kończy się błędem 503.
 */
import type postgres from "postgres"
import { after } from "next/server"
import type { Druzyna } from "@/lib/druzyny"
import { sql } from "@/lib/db"
import { sendPushToAll } from "@/lib/push-server"
import { GODZ_WYPISU } from "@/lib/wypisy"
import { czyJestNieobecnosc, czyJestZgloszenie } from "@/lib/zgloszenia"

// wyslane: zawodnik zgłosił wpłatę („Oznacz jako wysłane”), admin jeszcze nie potwierdził (lib/finanse.ts).
export type ZawodnikWSkladzie = { id: string; nazwa: string; zaplacone: boolean; wyslane: boolean; ja: boolean; druzyna: Druzyna | null }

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
  wypisZamkniety: boolean
  wypisDoMs: number // termin z bazy do aktualizacji otwartego ekranu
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

/** Najdalsza data przyjmowana w formularzach admina: literówka w roku (2099) psuła kasę i statystyki. */
export const zaRok = () => new Date(Date.now() + 366 * 86_400_000).toISOString().slice(0, 10)

/** RRRR-MM-DD istniejącego dnia, lata 2000–2099. „2027-02-31” pasuje do wzorca, ale baza odpowiadała na niego
 *  błędem 500, a literówka w roku („0026”, „9026”) zakładała mecz albo wpis w kasie w innym tysiącleciu. */
export function czyData(v: unknown): v is string {
  if (typeof v !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(v + "T00:00:00Z")
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

// Tytuł z bazy bywa po prostu datą (stary formularz wpisywał ją domyślnie) — wtedy traktujemy
// mecz jako „bez tytułu”, a ekran pokazuje np. „Mecz piątkowy”, jak w prototypie.
function czystyTytul(tytul: string | null, data: string): string | null {
  const t = tytul?.trim()
  return t && t !== data ? t : null
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export type Tx = postgres.TransactionSql<{}>

/** Dwa argumenty oddzielają blokady depozytów od jednoargumentowych blokad meczów.
 * Sortujemy klucze blokad, nie skład. Saldo czytamy w osobnym zapytaniu już po oczekiwaniu. */
export async function zablokujDepozyty(tx: Tx, ids: string[]) {
  if (!ids.length) return
  await tx`
    select pg_advisory_xact_lock(hashtext('depozyt'), klucz)
    from (
      select distinct hashtext(id::text) as klucz from unnest(${ids}::uuid[]) as zawodnicy(id)
      order by klucz
    ) as blokady`
}

export type WierszMeczu = {
  id: string; data: string; start: string | null; koniec: string | null; poczatek_iso: string; miejsce: string | null
  tytul: string | null; pojemnosc: number; skladka: number; odwolany: boolean; rozliczony: boolean; rozpoczety: boolean
  wypis_zamkniety: boolean; wypis_do_ms: number
}

// Jak przy „rozpoczety” brak godziny oznacza północ, choć kalendarz wyświetla
// domyślnie 19:00. Odejmujemy godziny od konkretnej chwili także przy zmianie czasu.
export const terminWypisu = (t: typeof sql | Tx) => t`
  ((m.date + coalesce(m.time_start, time '00:00')) at time zone 'Europe/Warsaw')
    - make_interval(hours => ${GODZ_WYPISU}::int)
`

// Funkcja, a nie stała: fragment SQL powstaje dopiero przy zapytaniu (build nie łączy się z bazą),
// i z tym samym klientem co zapytanie (także wewnątrz transakcji).
// Eksportowane też dla lib/oferta-mecz.ts (najbliższy mecz na publicznej stronie /o-aplikacji).
export const kolumnyMeczu = (t: typeof sql | Tx) => t`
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
  (m.date + coalesce(m.time_start, time '00:00')) <= (now() at time zone 'Europe/Warsaw') as rozpoczety,
  (${terminWypisu(t)}) < statement_timestamp() as wypis_zamkniety,
  (extract(epoch from (${terminWypisu(t)})) * 1000)::float8 as wypis_do_ms
`

/** Mecze od roku wstecz w przód, ze składem i rezerwą, z perspektywy zalogowanego zawodnika. */
export async function pobierzMeczePulpitu(idGracza: string, ids?: string[]): Promise<MeczPulpitu[]> {
  // Pulpit pomija filtr, a ogłoszenia bez powiązań nie potrzebują nawet listy meczów.
  if (ids?.length === 0) return []
  // poczatek_iso: godzina meczu w Polsce przeliczona jawnie na UTC ("Z"), niezależnie od strefy sesji bazy.
  const mecze = await sql<WierszMeczu[]>`
    select ${kolumnyMeczu(sql)}
    from matches m
    left join matches_status s on s.id = m.status_id
    where m.date >= (now() at time zone 'Europe/Warsaw')::date - 366
      ${ids ? sql`and m.id = any(${ids}::uuid[])` : sql``}
    order by m.date, m.time_start nulls last
  `
  if (mecze.length === 0) return []

  // Kolumna zgłoszenia wpłaty dochodzi migracją (supabase/zgloszenie-wplaty-migration.sql) — bez niej „false”.
  const kolWyslane = (await czyJestZgloszenie()) ? sql`r.payment_reported_at is not null` : sql`false`
  const zapisy = await sql<{ match_id: string; player_id: string; nazwa: string | null; zaplacone: boolean; wyslane: boolean; team: Druzyna | null }[]>`
    select r.match_id, r.player_id, r.team, p.full_name as nazwa, coalesce(r.is_paid, false) as zaplacone, ${kolWyslane} as wyslane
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
    if (!lista.some((x) => x.id === z.player_id)) lista.push({ id: z.player_id, nazwa: z.nazwa?.trim() || "Zawodnik", zaplacone: z.zaplacone, wyslane: z.wyslane && !z.zaplacone, ja: z.player_id === idGracza, druzyna: z.team })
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
      wypisZamkniety: m.wypis_zamkniety,
      wypisDoMs: m.wypis_do_ms,
      sklad,
      rezerwa,
      moj: sklad.some((z) => z.ja) ? "sklad" : rezerwa.some((z) => z.ja) ? "rezerwa" : null,
      nieobecny: nieobecny.has(m.id),
    }
  })
}

export async function zablokujMecz(tx: Tx, idMeczu: string) {
  // UUID może przyjść w adresie wielkimi literami. Klucz musi być taki sam jak dla id z bazy.
  await tx`select pg_advisory_xact_lock(hashtext(${idMeczu.toLowerCase()}))`
}

async function meczDoZmiany(tx: Tx, idMeczu: string) {
  await zablokujMecz(tx, idMeczu)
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
    let zDepozytu = false
    if (!naRezerwe && m.skladka > 0) {
      await zablokujDepozyty(tx, [idGracza])
      const [saldo] = await tx<{ balance: number }[]>`select coalesce(balance, 0)::float8 as balance from player_balances where id = ${idGracza}`
      zDepozytu = (saldo?.balance ?? 0) >= m.skladka
    }

    // Admin mógł w tej samej chwili usunąć konto (lib/admin-zawodnicy.ts blokuje wiersz zawodnika): czekamy na wynik,
    // bo usunięta osoba zostałaby w składzie i zajmowała miejsce.
    if (!(await tx`select 1 from players where id = ${idGracza} and player_status_id is distinct from 2 for key share`).count) {
      throw new BladZapisu(403, "To konto jest nieaktywne.")
    }
    // O miejscu decyduje created_at, więc bierzemy czas już pod blokadą meczu. Domyślne now() to początek transakcji:
    // przy dwóch kliknięciach naraz druga osoba wyprzedzała pierwszą i spychała ją na rezerwę, choć tej pobrano depozyt.
    await tx`
      insert into match_registrations (match_id, player_id, is_paid, paid_from_credit, created_at)
      values (${idMeczu}, ${idGracza}, ${zDepozytu}, ${zDepozytu},
        greatest(clock_timestamp(), (select max(created_at) + interval '1 millisecond' from match_registrations where match_id = ${idMeczu})))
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
  const { awans, ...wynik } = await sql.begin(async (tx) => wypiszWTransakcji(tx, await meczDoZmiany(tx, idMeczu), idMeczu, idGracza))
  powiadomOAwansie(awans)
  return wynik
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

/**
 * Awans z rezerwy do składu (ktoś się wypisał, admin usunął osoby albo zwiększył limit): awansowany
 * z wystarczającym depozytem płaci z niego tak samo, jak przy zapisie prosto do składu. Wcześniej
 * zostawał z „Do zapłaty” w Finansach, choć miał depozyt (test funkcjonalny 9.12).
 * Wywołujący blokuje depozyty awansujących razem z pozostałymi obciążeniami w transakcji.
 * `przed` / `po` = skład (pierwsze `capacity` osób) przed i po zmianie. Nie rusza opłaconych
 * (gotówką albo depozytem) ani tych, którym depozytu nie starcza. `kto` = kto wywołał zmianę (created_by).
 */
export async function pobierzDepozytPrzyAwansie(
  tx: Tx, m: { id: string; skladka: number; dataTxt: string }, przed: string[], po: string[], kto: string,
): Promise<string[]> {
  if (m.skladka <= 0) return []
  const oplaceni: string[] = []
  for (const idGracza of po.filter((x) => !przed.includes(x))) {
    const [r] = await tx<{ balance: number }[]>`
      select coalesce(b.balance, 0)::float8 as balance
      from match_registrations r left join player_balances b on b.id = r.player_id
      where r.match_id = ${m.id} and r.player_id = ${idGracza}
        and not coalesce(r.is_paid, false) and not coalesce(r.paid_from_credit, false)
      limit 1`
    if (!r || r.balance < m.skladka) continue
    await tx`update match_registrations set is_paid = true, paid_from_credit = true where match_id = ${m.id} and player_id = ${idGracza}`
    await tx`
      insert into player_credit_ledger (player_id, amount, reason, match_id, created_by)
      values (${idGracza}, ${-m.skladka}, ${"Wykorzystano depozyt — awans z rezerwy, mecz " + m.dataTxt}, ${m.id}, ${kto})`
    oplaceni.push(idGracza)
  }
  return oplaceni
}

export type Awans = { osoby: string[]; zDepozytu: string[]; data: string; wiazacy: boolean; platny: boolean } | null

/**
 * Push do osób, które awansowały z rezerwy do składu. Wysyłany przez after(), czyli po zatwierdzeniu
 * transakcji — wcześniej nikt nie dostawał informacji, a awans po terminie wypisów jest wiążący
 * (gra i składka bez możliwości wypisu), więc zawodnik mógł o nim nie wiedzieć do dnia meczu.
 * Bez filtra rodzaju powiadomień: to informacja o zobowiązaniu, jak „Dodano Cię do meczu”.
 */
export function powiadomOAwansie(a: Awans) {
  if (!a || a.osoby.length === 0) return
  const koniec = a.wiazacy
    ? " Wypisy są już zamknięte, więc awans jest wiążący: grasz" + (a.platny ? " i płacisz składkę." : ".")
    : ` Jeśli nie możesz grać, wypisz się najpóźniej ${GODZ_WYPISU} godz. przed meczem.`
  const grupy = [
    { osoby: a.osoby.filter((id) => a.zDepozytu.includes(id)), dop: " Składkę pobraliśmy z depozytu." },
    { osoby: a.osoby.filter((id) => !a.zDepozytu.includes(id)), dop: "" },
  ]
  for (const g of grupy) {
    if (g.osoby.length === 0) continue
    after(() => sendPushToAll({
      title: "Jesteś w składzie — mecz " + a.data,
      body: "Zwolniło się miejsce i z rezerwy wchodzisz do składu." + g.dop + koniec,
      url: "/pulpit", onlyPlayerIds: g.osoby,
    }).catch((e) => console.error("[mecze/push-awans]", e instanceof Error ? e.message : e)))
  }
}

async function skladMeczu(tx: Tx, idMeczu: string, pojemnosc: number) {
  const w = await tx<{ player_id: string }[]>`
    select player_id from match_registrations where match_id = ${idMeczu} order by created_at nulls last, id`
  return [...new Set(w.map((z) => z.player_id))].slice(0, pojemnosc)
}

async function wypiszWTransakcji(tx: Tx, m: WierszMeczu & { data_pl: string }, idMeczu: string, idGracza: string, poTerminie = false) {
  // Wspólna ścieżka wypisu i zgłoszenia nieobecności. Termin dotyczy tylko składu — rezerwowy
  // może zejść z listy do rozpoczęcia meczu, bo nikomu nie psuje składu (decyzja Mateusza).
  const skladPrzed = await skladMeczu(tx, idMeczu, m.pojemnosc)
  if (!poTerminie && m.wypis_zamkniety && skladPrzed.includes(idGracza)) throw new BladZapisu(409, `Wypisy ze składu zamykają się ${GODZ_WYPISU} godz. przed meczem.`)
  const usuniete = await tx<{ paid_from_credit: boolean }[]>`
    delete from match_registrations where match_id = ${idMeczu} and player_id = ${idGracza}
    returning coalesce(paid_from_credit, false) as paid_from_credit
  `
  if (usuniete.length === 0) return { zwrot: false, usunieto: false, awans: null as Awans }
  const kwota = usuniete.some((u) => u.paid_from_credit) ? await kwotaZwrotuDepozytu(tx, idMeczu, idGracza, m.skladka) : 0
  const zwrot = kwota > 0
  if (zwrot) {
    await tx`
      insert into player_credit_ledger (player_id, amount, reason, match_id, created_by)
      values (${idGracza}, ${kwota}, ${"Zwrot depozytu — wypisano z meczu " + m.data_pl}, ${idMeczu}, ${idGracza})
    `
  }
  // Wypis ze składu robi miejsce pierwszej osobie z rezerwy — ona płaci depozytem, jeśli go ma.
  let awans: Awans = null
  if (skladPrzed.includes(idGracza)) {
    const skladPo = await skladMeczu(tx, idMeczu, m.pojemnosc)
    const osoby = skladPo.filter((id) => !skladPrzed.includes(id))
    await zablokujDepozyty(tx, osoby)
    const zDepozytu = await pobierzDepozytPrzyAwansie(tx, { id: idMeczu, skladka: m.skladka, dataTxt: m.data_pl }, skladPrzed, skladPo, idGracza)
    awans = { osoby, zDepozytu, data: Number(m.data_pl.slice(0, 2)) + "." + m.data_pl.slice(3, 5), wiazacy: m.wypis_zamkniety, platny: Number(m.skladka) > 0 }
  }
  return { zwrot, usunieto: true, awans }
}

/**
 * Wypis z wszystkich nadchodzących meczów, także po terminie wypisów — przy usuwaniu i dezaktywacji konta. Mecze rozpoczęte zostają,
 * bo to historia i ewentualna zaległość. Wywołujący po zatwierdzeniu transakcji woła powiadomOAwansie dla każdego wyniku.
 */
export async function wypiszZNadchodzacych(tx: Tx, idGracza: string): Promise<Awans[]> {
  const mecze = await tx<{ id: string }[]>`
    select m.id::text from matches m left join matches_status s on s.id = m.status_id
    where exists (select 1 from match_registrations r where r.match_id = m.id and r.player_id = ${idGracza})
      and not coalesce(m.is_settled, false) and not coalesce(s.name ilike '%odwo%', false)
      and (m.date + coalesce(m.time_start, time '00:00')) > (now() at time zone 'Europe/Warsaw')
    order by m.id::text`
  if (!mecze.length) return []
  // Najpierw wszystkie mecze, potem wszystkie depozyty. Na przemian zakleszczało się z adminem, który trzyma drugi mecz
  // i czeka na depozyt osoby awansującej z pierwszego.
  const ids = mecze.map((m) => m.id)
  const wiersze: (WierszMeczu & { data_pl: string })[] = []
  for (const id of ids) {
    // Mecz mógł zniknąć po odczycie listy (inny admin właśnie go usunął). Nie ma z czego wypisywać, więc go pomijamy;
    // wcześniej cała dezaktywacja kończyła się komunikatem „Nie ma takiego meczu”.
    const m = await meczDoZmiany(tx, id).catch((e) => {
      if (e instanceof BladZapisu && e.status === 404) return null
      throw e
    })
    if (m) wiersze.push(m)
  }
  const zapisani = await tx<{ match_id: string; player_id: string; gotowka: boolean }[]>`
    select match_id::text, player_id::text, coalesce(is_paid, false) and not coalesce(paid_from_credit, false) as gotowka
    from match_registrations where match_id = any(${ids}::uuid[])`
  // Mecz przełożony po przyjęciu gotówki: razem z zapisem zniknęłaby wpłata, której kasa jeszcze nie zna.
  const oplacone = wiersze.filter((m) => zapisani.some((z) => z.match_id === m.id && z.player_id === idGracza && z.gotowka))
  if (oplacone.length) {
    throw new BladZapisu(409, `Zawodnik ma potwierdzoną wpłatę za nadchodzący mecz: ${oplacone.map((m) => m.data_pl.slice(0, 5)).join(", ")}. Oddaj ją, wypisz zawodnika z tego meczu i spróbuj ponownie.`)
  }
  await zablokujDepozyty(tx, [...new Set(zapisani.map((z) => z.player_id))])
  const awanse: Awans[] = []
  for (const m of wiersze) awanse.push((await wypiszWTransakcji(tx, m, m.id, idGracza, true)).awans)
  return awanse
}

/** Zgłoszenie nieobecności na mecz: wypis (jeśli był zapis, ze zwrotem depozytu) + ślad dla admina. */
export async function zglosNieobecnosc(idMeczu: string, idGracza: string) {
  if (!(await czyJestNieobecnosc())) throw new BladZapisu(503, "Zgłaszanie nieobecności nie jest jeszcze włączone.")
  return sql.begin(async (tx) => {
    const m = await meczDoZmiany(tx, idMeczu)
    const { zwrot, usunieto, awans } = await wypiszWTransakcji(tx, m, idMeczu, idGracza)
    await tx`insert into match_absences (match_id, player_id) values (${idMeczu}, ${idGracza}) on conflict (match_id, player_id) do nothing`
    return { wypisany: usunieto, zwrot, awans }
  }).then(({ awans, ...wynik }) => {
    powiadomOAwansie(awans)
    return wynik
  })
}

/** Cofnięcie zgłoszonej nieobecności (bez ponownego zapisu — ten robi zapiszNaMecz). */
export async function cofnijNieobecnosc(idMeczu: string, idGracza: string) {
  if (!(await czyJestNieobecnosc())) return
  await sql`delete from match_absences where match_id = ${idMeczu} and player_id = ${idGracza}`
}
