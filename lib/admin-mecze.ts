/**
 * Mecze w panelu admina — logika serwerowa nowej wersji appki
 *
 * Co to jest: zapytania SQL ekranu „Mecze” admina (/admin/mecze): lista meczów ze składami,
 * zawodnicy i hale do wyboru, szablony z ostatnich meczów, a także zapisy: nowe mecze (kreator),
 * zmiany meczu, losowanie drużyn, rozliczenie, odwołanie i usuwanie.
 * Eksportuje: typy DaneMeczowAdmina/MeczAdmina/OsobaMeczu/ZawodnikKreatora/SzablonMeczu/ZmianyMeczu/
 * NowyMecz, WplatyRozliczenia, sprawdzWplaty, pobierzDaneMeczowAdmina(), pobierzMeczeAdmina(), dodajMecze, zapiszZmianyMeczu, rozliczMecz, odwolajMecze, usunMecze,
 * zmienNazweHali, zapiszDruzyny.
 * Używany przez: app/admin/mecze/page.tsx, app/api/admin/mecze/**, lib/admin-finanse.ts.
 * Uwagi:
 * - Wywołujący musi sprawdzić, że zalogowany jest adminem (guard w page.tsx, wspolne.ts w API).
 * - Blokujemy mecz przed odczytem, tak jak przy zapisach i potwierdzaniu wpłat,
 *   żeby rozliczenie obejmowało wszystkie potwierdzone do tej chwili składki.
 * - Odcisk zapisów sprawdzamy pod blokadą przed pierwszą zmianą, żeby starszy formularz
 *   nie cofnął zapisu, wypisu ani płatności.
 * - Skład = pierwsze `capacity` zapisów wg created_at. Kolejność nowych zapisów ustawiamy jawnie
 *   (created_at + k ms) — w jednej transakcji now() jest stałe i kolejność by się rozsypała.
 * - Blokujemy depozyty dopisywanych i awansujących razem, żeby dwa mecze nie wydały
 *   tych samych środków ani nie blokowały zawodników w odwrotnej kolejności.
 * - Po rozpoczęciu tylko jawne potwierdzenie gotówki zastępuje pobranie depozytu przy dopisaniu.
 *   Brak decyzji nie potwierdza składki ani nie cofa wcześniejszych wpłat.
 * - Depozyt jak w lib/mecze.ts: miejsce w składzie z wystarczającym depozytem od razu go zużywa,
 *   wypisanie / odwołanie / usunięcie meczu oddaje to, co za mecz zeszło z depozytu (suma z ledgera,
 *   kwotaZwrotuDepozytu — nie bieżąca składka, bo admin mógł ją zmienić). Zmniejszenie limitu miejsc
 *   oddaje depozyt tym, którzy przez to spadli na rezerwę (inaczej płacili za mecz, w którym nie grali),
 *   a usunięcie osób / większy limit pobiera depozyt od awansowanych z rezerwy (pobierzDepozytPrzyAwansie).
 * - Po rozpoczęciu osoba z potwierdzoną gotówką nie wypadnie ze składu, dopóki admin nie cofnie wpłaty.
 *   Dopisanie osoby ze zgłoszoną nieobecnością usuwa to zgłoszenie (formularz o tym uprzedza).
 * - Push wysyłamy przez after() — niedoczekany promise mógł zginąć, gdy Vercel zamrażał funkcję po odpowiedzi.
 * - Rozliczonego meczu nie da się usunąć, rozegranego (nieodwołanego) tylko „bez pieniędzy”: nikt nie zapłacił,
 *   nic netto nie zeszło z depozytu, nikt nie zgłosił wpłaty i nie ma głosów MVP (meczBezPieniedzy) — np. mecz
 *   dodany omyłkowo albo testowy (prośba Mateusza). Lista meczów obejmuje rok wstecz
 *   plus starsze mecze z nieopłaconą składką, żeby zaległości nie znikały z Finansów (zakresMeczow).
 * - Usunięcie nadchodzącego meczu i spadek na rezerwę też wysyłają push. Wcześniej zapisani dowiadywali się na hali.
 * - Awansowani z rezerwy (usunięcia, większy limit) dostają push z lib/mecze.ts powiadomOAwansie — z informacją,
 *   czy awans jest już wiążący (po terminie wypisów liczonym od daty po zapisie formularza).
 * - Hal i szablonów nie ma w bazie (decyzja Mateusza): hale = różne `location` z meczów,
 *   szablony = różne zestawy dzień tygodnia + godziny + hala + składka + limit z ostatnich meczów.
 *   Dlatego poprawienie nazwy hali (zmienNazweHali) zmienia `location` we WSZYSTKICH meczach z tą
 *   nazwą, także rozegranych. Wcześniej literówki w nazwie nie dało się poprawić hurtowo.
 * - Odwołanie: appka dodaje ogłoszenie „Mecz odwołany: …” powiązane z meczem (match_id), z powodem
 *   w treści jako „Powód: …”, a lista meczów czyta go z tego ogłoszenia. Wcześniej robił to trigger
 *   trg_match_cancelled w bazie (usunięty: supabase/hasla-i-odwolanie-meczu.sql).
 * - Rozliczenie jak w starym match-detail.tsx: matches.is_settled + przychód w `transactions`
 *   tylko za gotówkę (opłaceni z depozytu są już policzeni w kasie przy doładowaniu).
 * - „Zapisz i rozlicz” (zgoda Mateusza 22.12.2026): wpłaty z ekranu i rozliczenie w jednej transakcji, więc
 *   przy błędzie nie zapisuje się nic. Tylko wpłaty — zmiana składu, składki czy terminu idzie najpierw zwykłym
 *   zapisem. Odcisk zapisów sprawdzamy też tu, bo rozliczenia nie da się cofnąć w appce.
 * - Tytuł bez wpisu zapisujemy jako datę (tak robił stary formularz — stara appka tego oczekuje);
 *   przy odczycie taki tytuł traktujemy jak pusty.
 * - `nieobecni` = kto zgłosił nieobecność na mecz (match_absences, supabase/nieobecnosci-migration.sql);
 *   bez tej tabeli lista jest pusta.
 */
import { createHash } from "node:crypto"
import type postgres from "postgres"
import { after } from "next/server"
import { losujZoltych, poprawnyPodzial, zaDuzoPrzypiec, type Druzyna, type WyborDruzyny } from "@/lib/druzyny"
import { sql } from "@/lib/db"
import { BladZapisu, czyData, czyUuid, kwotaZwrotuDepozytu, pobierzDepozytPrzyAwansie, powiadomOAwansie, terminWypisu, zablokujDepozyty, zablokujMecz, type Awans } from "@/lib/mecze"
import { odmiana } from "@/lib/odmiana"
import { oznaczNieobecnychNaMeczu } from "@/lib/okresy-nieobecnosci"
import { czyJestNieobecnosc, czyJestZgloszenie } from "@/lib/zgloszenia"
import { sendPushToAll } from "@/lib/push-server"
import { sezonDnia, zablokujSezon } from "@/lib/sezon-blokada"

export const DOMYSLNA_HALA = "Hala Sportowa ESCO Jaworze"
export const DOMYSLNY_POWOD = "Mecz został odwołany."

export type StatusMeczu = "up" | "due" | "done" | "cancel"
/** Wpłata, którą zawodnik oznaczył u siebie jako wysłaną. Potwierdza ją dopiero admin (is_paid). */
export type ZgloszenieWplaty = { sposob: string | null; kiedy: string /* RRRR-MM-DD */; chwila: string /* taka sama przy składkach z jednego przelewu */ }
export type OsobaMeczu = { id: string; nazwa: string; zaplacone: boolean; zDepozytu: boolean; druzyna: Druzyna | null; przypiety: boolean; zgloszenie: ZgloszenieWplaty | null /* tylko nieopłacone */ }
export type MeczAdmina = {
  id: string
  data: string // RRRR-MM-DD
  start: string // GG:MM
  koniec: string
  miejsce: string
  tytul: string // "" = bez tytułu
  pojemnosc: number
  skladka: number
  status: StatusMeczu
  powod: string | null // tylko odwołane z podanym powodem
  odciskZapisow: string
  osoby: OsobaMeczu[] // w kolejności zapisów: pierwsze `pojemnosc` to skład, reszta rezerwa
  nieobecni: { id: string; nazwa: string }[] // zgłosili, że nie będą (od najwcześniejszego zgłoszenia)
}
export type ZawodnikKreatora = { id: string; nazwa: string; kolejka: number | null /* miejsce w stałym składzie */; nieobecny: { od: string; do: string }[] /* zgłoszone okresy, które jeszcze nie minęły */ }
export type SzablonMeczu = { id: string; dzien: number; start: string; koniec: string; hala: string; skladka: number; pojemnosc: number }
export type DaneMeczowAdmina = { mecze: MeczAdmina[]; zawodnicy: ZawodnikKreatora[]; hale: string[]; szablony: SzablonMeczu[]; dzis: string }

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
type Tx = postgres.TransactionSql<{}>

const dataPl = (iso: string) => iso.slice(8, 10) + "." + iso.slice(5, 7) + "." + iso.slice(0, 4)
const kwotaPl = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","))
const krotkaData = (iso: string) => Number(iso.slice(8, 10)) + "." + iso.slice(5, 7)

// Zakres meczów panelu: ostatni rok i przyszłe, plus starsze z nieopłaconą składką (bez odwołanych).
// Sam limit 366 dni chował stare zaległości z Finansów admina i z sumy „Do zebrania”.
// Eksportowane też dla licznika przy zakładce (lib/admin.ts), żeby liczył to samo co lista.
export const zakresMeczow = () => sql`(m.date >= (now() at time zone 'Europe/Warsaw')::date - 366
  or (coalesce(m.price_per_player, 0) > 0
    and exists (select 1 from match_registrations zr where zr.match_id = m.id and not coalesce(zr.is_paid, false))
    and not exists (select 1 from matches_status zs where zs.id = m.status_id and zs.name ilike '%odwo%')))`
const czystyTytul = (t: string | null, data: string) => { const x = (t ?? "").trim(); return x && x !== data ? x : "" }

type WierszZapisu = { id: string; player_id: string; is_paid: boolean; z_depozytu: boolean }

// Oba zapytania mają tę samą kolejność (created_at, id). Zachowujemy też ewentualne duplikaty.
// Limit decyduje o składzie, a składka o kwocie pobieranej przy zmianie składu.
// `pola` = termin, hala i tytuł: bez nich stary formularz drugiego admina cofał zmianę godziny.
function odciskZapisow(m: { pojemnosc: number; skladka: number; pola: string }, wiersze: WierszZapisu[]) {
  const stan = wiersze.map((w) => [w.id, w.player_id, w.is_paid, w.z_depozytu])
  return createHash("sha256").update(JSON.stringify([m.pojemnosc, m.skladka, m.pola, stan])).digest("hex")
}

const polaMeczu = (t: typeof sql | Tx) => t`concat_ws('|', m.title, m.date, m.time_start, m.time_end, m.location)`

/** Same mecze ze składami — tyle potrzebują Finanse. */
export async function pobierzMeczeAdmina(): Promise<MeczAdmina[]> {
  // Po kolei, a nie Promise.all: równoległe zapytania postgres.js przez pooler Supabase (tryb
  // transakcyjny) potrafiły zawiesić połączenia (backend czeka w ClientRead) i cały serwer.
  const mecze = await sql<{ id: string; data: string; start: string; koniec: string; miejsce: string; tytul: string | null; pojemnosc: number; skladka: number; odwolany: boolean; rozliczony: boolean; rozpoczety: boolean; powod: string | null; pola: string }[]>`
      select m.id, ${polaMeczu(sql)} as pola, to_char(m.date, 'YYYY-MM-DD') as data,
        coalesce(to_char(m.time_start, 'HH24:MI'), '19:00') as start, coalesce(to_char(m.time_end, 'HH24:MI'), '21:00') as koniec,
        coalesce(nullif(trim(m.location), ''), ${DOMYSLNA_HALA}) as miejsce, m.title as tytul,
        coalesce(m.capacity, m.max_players, 12)::int as pojemnosc, coalesce(m.price_per_player, 0)::float8 as skladka,
        coalesce(s.name ilike '%odwo%', false) as odwolany, coalesce(m.is_settled, false) as rozliczony,
        (m.date + coalesce(m.time_start, time '00:00')) <= (now() at time zone 'Europe/Warsaw') as rozpoczety,
        (select a.content from announcements a join announcements_category c on c.id = a.category_id and c.name ilike '%odwo%'
          where a.match_id = m.id order by a.created_at desc limit 1) as powod
      from matches m left join matches_status s on s.id = m.status_id
      where ${zakresMeczow()}
      order by m.date, m.time_start nulls last`
  // Kolumny zgłoszenia wpłaty są opcjonalne (supabase/zgloszenie-wplaty-migration.sql) — bez nich nikt nic nie zgłosił.
  const kolZgloszenia = (await czyJestZgloszenie())
    ? sql`r.payment_method as sposob, to_char((r.payment_reported_at at time zone 'Europe/Warsaw')::date, 'YYYY-MM-DD') as zgloszono, r.payment_reported_at::text as chwila`
    : sql`null::text as sposob, null::text as zgloszono, null::text as chwila`
  const zapisy = await sql<(WierszZapisu & { match_id: string; nazwa: string | null; team: Druzyna | null; team_pinned: boolean; sposob: string | null; zgloszono: string | null; chwila: string | null })[]>`
      select r.id, r.match_id, r.player_id, r.team, r.team_pinned, ${kolZgloszenia}, p.full_name as nazwa, coalesce(r.is_paid, false) as is_paid, coalesce(r.paid_from_credit, false) as z_depozytu
      from match_registrations r join players p on p.id = r.player_id
      join matches m on m.id = r.match_id
      where ${zakresMeczow()}
      order by r.created_at nulls last, r.id`
  const nieobecnosci = (await czyJestNieobecnosc())
    ? await sql<{ match_id: string; player_id: string; nazwa: string | null }[]>`
        select a.match_id, a.player_id, coalesce(nullif(trim(p.full_name), ''), p.email) as nazwa
        from match_absences a join players p on p.id = a.player_id join matches m on m.id = a.match_id
        where ${zakresMeczow()}
        order by a.created_at`
    : []
  const nieobecniWg = new Map<string, { id: string; nazwa: string }[]>()
  for (const n of nieobecnosci) nieobecniWg.set(n.match_id, (nieobecniWg.get(n.match_id) ?? []).concat([{ id: n.player_id, nazwa: n.nazwa?.trim() || "Zawodnik" }]))

  const wgMeczu = new Map<string, { osoby: OsobaMeczu[]; wiersze: WierszZapisu[] }>()
  for (const z of zapisy) {
    const lista = wgMeczu.get(z.match_id) ?? { osoby: [], wiersze: [] }
    lista.wiersze.push(z)
    if (!lista.osoby.some((x) => x.id === z.player_id)) lista.osoby.push({ id: z.player_id, nazwa: z.nazwa?.trim() || "Zawodnik", zaplacone: z.is_paid, zDepozytu: z.z_depozytu, druzyna: z.team, przypiety: z.team_pinned, zgloszenie: z.zgloszono && !z.is_paid ? { sposob: z.sposob, kiedy: z.zgloszono, chwila: z.chwila ?? z.zgloszono } : null })
    wgMeczu.set(z.match_id, lista)
  }
  return mecze.map((m) => ({
    id: m.id, data: m.data, start: m.start, koniec: m.koniec, miejsce: m.miejsce, tytul: czystyTytul(m.tytul, m.data),
    pojemnosc: m.pojemnosc, skladka: m.skladka,
    status: m.odwolany ? "cancel" : m.rozpoczety ? (m.rozliczony ? "done" : "due") : "up",
    powod: m.odwolany ? m.powod?.match(/Powód: ([\s\S]+)$/)?.[1]?.trim() || null : null,
    odciskZapisow: odciskZapisow(m, wgMeczu.get(m.id)?.wiersze ?? []),
    osoby: wgMeczu.get(m.id)?.osoby ?? [],
    nieobecni: nieobecniWg.get(m.id) ?? [],
  }))
}

/** Ekran „Mecze”: mecze i dane kreatora (zawodnicy, hale, szablony). */
export async function pobierzDaneMeczowAdmina(): Promise<DaneMeczowAdmina> {
  const mecze = await pobierzMeczeAdmina()
  const zawodnicy = await sql<{ id: string; nazwa: string; staly: boolean }[]>`
      select id, coalesce(nullif(trim(full_name), ''), email, 'Zawodnik') as nazwa, coalesce(is_core_roster, false) as staly
      from players where player_status_id = 1
      order by coalesce(is_core_roster, false) desc, core_order nulls last, core_added_at nulls last, full_name`
  const hale = await sql<{ hala: string }[]>`
      select trim(location) as hala from matches where coalesce(trim(location), '') <> ''
      group by trim(location) order by count(*) desc, max(date) desc limit 30`
  const szablony = await sql<{ dzien: number; start: string; koniec: string; hala: string; skladka: number; pojemnosc: number }[]>`
      select extract(dow from m.date)::int as dzien, to_char(m.time_start, 'HH24:MI') as start, to_char(m.time_end, 'HH24:MI') as koniec,
        coalesce(nullif(trim(m.location), ''), ${DOMYSLNA_HALA}) as hala, coalesce(m.price_per_player, 0)::float8 as skladka,
        coalesce(m.capacity, m.max_players, 12)::int as pojemnosc
      from matches m left join matches_status s on s.id = m.status_id
      where m.time_start is not null and m.time_end is not null and not coalesce(s.name ilike '%odwo%', false)
        and m.date >= (now() at time zone 'Europe/Warsaw')::date - 180
      group by 1, 2, 3, 4, 5, 6 order by max(m.date) desc limit 6`
  const [dzis] = await sql<{ d: string }[]>`select to_char((now() at time zone 'Europe/Warsaw')::date, 'YYYY-MM-DD') as d`

  const okresy = await sql<{ player_id: string; od: string; do: string }[]>`
      select player_id, to_char(date_from, 'YYYY-MM-DD') as od, to_char(date_to, 'YYYY-MM-DD') as "do"
      from player_absence_periods where date_to >= (now() at time zone 'Europe/Warsaw')::date order by date_from`
  let k = 0
  return {
    mecze,
    zawodnicy: zawodnicy.map((z) => ({ id: z.id, nazwa: z.nazwa, kolejka: z.staly ? ++k : null, nieobecny: okresy.filter((o) => o.player_id === z.id).map((o) => ({ od: o.od, do: o.do })) })),
    hale: hale.map((h) => h.hala),
    szablony: szablony.map((s, i) => ({ id: "t" + i, ...s })),
    dzis: dzis?.d ?? new Date().toISOString().slice(0, 10),
  }
}

// ───────── Walidacja ─────────

export type PolaMeczuSerwer = { tytul: string; data: string; start: string; koniec: string; hala: string; skladka: number; pojemnosc: number }
export type ZmianyMeczu = PolaMeczuSerwer & {
  odciskZapisow: string; osoby: string[]; potwierdzonaGotowka: string[]; cofnietaGotowka: string[]
}
export type NowyMecz = Omit<PolaMeczuSerwer, "data"> & { daty: string[]; osoby: string[] }

const GODZ = /^([01]\d|2[0-3]):[0-5]\d$/
const tekst = (v: unknown, maks: number) => (typeof v === "string" ? v.trim().slice(0, maks) : "")
const MAKS_OSOB = 200
const listaId = (v: unknown) => {
  const ids = Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && czyUuid(x)))] : []
  // Odmowa zamiast cichego obcięcia: obcięta lista wypisywała z meczu koniec rezerwy.
  if (ids.length > MAKS_OSOB) throw new BladZapisu(400, `Na liście może być najwyżej ${MAKS_OSOB} osób.`)
  return ids
}

function sprawdzPola(b: Record<string, unknown>): Omit<PolaMeczuSerwer, "data"> {
  const start = tekst(b.start, 5), koniec = tekst(b.koniec, 5), hala = tekst(b.hala, 160)
  const skladka = Number(b.skladka), pojemnosc = Number(b.pojemnosc)
  if (!GODZ.test(start) || !GODZ.test(koniec)) throw new BladZapisu(400, "Podaj godzinę początku i końca.")
  if (koniec <= start) throw new BladZapisu(400, "Koniec musi być po początku.")
  if (!hala) throw new BladZapisu(400, "Wybierz halę.")
  if (!Number.isFinite(skladka) || skladka < 0 || skladka > 1000) throw new BladZapisu(400, "Nieprawidłowa składka.")
  if (!Number.isInteger(pojemnosc) || pojemnosc < 2 || pojemnosc > 40) throw new BladZapisu(400, "Limit miejsc musi być od 2 do 40.")
  return { tytul: tekst(b.tytul, 80), start, koniec, hala, skladka: Math.round(skladka * 100) / 100, pojemnosc }
}

// Seria „co miesiąc” sięga 26 miesięcy, dlatego więcej niż rok jak w finansach.
const zaDwaLata = () => new Date(Date.now() + 800 * 86_400_000).toISOString().slice(0, 10)
const ZA_DALEKO = "Data meczu jest za daleko w przyszłości. Sprawdź rok."

export function sprawdzZmiany(b: Record<string, unknown>): ZmianyMeczu {
  const data = tekst(b.data, 10)
  if (!czyData(data)) throw new BladZapisu(400, "Podaj datę meczu.")
  if (data > zaDwaLata()) throw new BladZapisu(400, ZA_DALEKO)
  return {
    ...sprawdzPola(b), data, osoby: listaId(b.osoby),
    ...sprawdzWplaty(b),
  }
}

/** Wpłaty wysłane razem z rozliczeniem; bez zmian obie listy są puste. */
export type WplatyRozliczenia = Pick<ZmianyMeczu, "odciskZapisow" | "potwierdzonaGotowka" | "cofnietaGotowka">
export const sprawdzWplaty = (b: Record<string, unknown>): WplatyRozliczenia => ({
  odciskZapisow: typeof b.odciskZapisow === "string" ? b.odciskZapisow : "",
  potwierdzonaGotowka: listaId(b.potwierdzonaGotowka), cofnietaGotowka: listaId(b.cofnietaGotowka),
})

export function sprawdzNowy(b: Record<string, unknown>): NowyMecz {
  const daty = Array.isArray(b.daty) ? [...new Set(b.daty.filter(czyData))] : []
  if (daty.length < 1 || daty.length > 26) throw new BladZapisu(400, "Podaj od 1 do 26 terminów.")
  if (daty.some((d) => d > zaDwaLata())) throw new BladZapisu(400, ZA_DALEKO)
  return { ...sprawdzPola(b), daty, osoby: listaId(b.osoby) }
}

// ───────── Wspólne kroki w transakcji ─────────

type WierszMeczu = { id: string; data: string; tytul: string | null; pojemnosc: number; skladka: number; odwolany: boolean; rozliczony: boolean; rozpoczety: boolean; pola: string }

async function meczZBlokada(tx: Tx, id: string) {
  await zablokujMecz(tx, id)
  const [m] = await tx<WierszMeczu[]>`
    select m.id, ${polaMeczu(tx)} as pola, to_char(m.date, 'YYYY-MM-DD') as data, m.title as tytul, coalesce(m.capacity, m.max_players, 12)::int as pojemnosc,
      coalesce(m.price_per_player, 0)::float8 as skladka, coalesce(s.name ilike '%odwo%', false) as odwolany,
      coalesce(m.is_settled, false) as rozliczony,
      (m.date + coalesce(m.time_start, time '00:00')) <= (now() at time zone 'Europe/Warsaw') as rozpoczety
    from matches m left join matches_status s on s.id = m.status_id where m.id = ${id}`
  if (!m) throw new BladZapisu(404, "Nie ma takiego meczu.")
  return m
}

async function zapisy(tx: Tx, id: string) {
  const w = await tx<WierszZapisu[]>`
    select id, player_id, coalesce(is_paid, false) as is_paid, coalesce(paid_from_credit, false) as z_depozytu
    from match_registrations where match_id = ${id} order by created_at nulls last, id`
  const ids: string[] = []
  for (const z of w) if (!ids.includes(z.player_id)) ids.push(z.player_id)
  return { wiersze: w, ids }
}

/** Ustawia wpłaty gotówką podanym osobom: na liście `oplacone` = zapłacone, reszta = cofnięte. Depozytu nie rusza. */
/** Aktywne konta z listy, zablokowane do końca transakcji: usuwane w tej samej chwili konto nie trafi już do składu. */
async function aktywneKonta(tx: Tx, ids: string[]) {
  if (!ids.length) return []
  return (await tx<{ id: string }[]>`
    select id::text from players where player_status_id = 1 and id = any(${ids}::uuid[]) order by id for key share`).map((x) => x.id)
}

async function zapiszGotowke(tx: Tx, id: string, osoby: string[], oplacone: string[]) {
  if (!osoby.length) return
  // Cofnięta wpłata kasuje też zgłoszenie przelewu. Zostawało na zawsze: składki nie dało się już zmienić,
  // a zawodnik nie widział, że ma zapłacić.
  const cofniete = osoby.filter((id) => !oplacone.includes(id))
  if (cofniete.length && (await czyJestZgloszenie())) {
    await tx`update match_registrations set payment_reported_at = null, payment_method = null
      where match_id = ${id} and player_id = any(${cofniete}::uuid[]) and coalesce(is_paid, false) and not coalesce(paid_from_credit, false)`
  }
  await tx`
    update match_registrations set is_paid = (player_id = any(${oplacone}::uuid[]))
    where match_id = ${id} and player_id = any(${osoby}::uuid[]) and not coalesce(paid_from_credit, false)`
}

/** Dopisuje zawodnika na koniec listy meczu; w składzie pobiera dostępny depozyt, jeśli nie przyjęto gotówki. */
async function dopisz(tx: Tx, m: { id: string; data: string; skladka: number }, idGracza: string, wSkladzie: boolean, kolejnosc: number, idAdmina: string, gotowka = false) {
  let zDep = false
  if (wSkladzie && !gotowka && m.skladka > 0) {
    const [s] = await tx<{ balance: number }[]>`select coalesce(balance, 0)::float8 as balance from player_balances where id = ${idGracza}`
    zDep = (s?.balance ?? 0) >= m.skladka
  }
  await tx`
    insert into match_registrations (match_id, player_id, is_paid, paid_from_credit, created_at)
    values (${m.id}, ${idGracza}, ${zDep || (wSkladzie && gotowka)}, ${zDep},
      greatest(now(), coalesce((select max(created_at) from match_registrations where match_id = ${m.id}), now())) + ${kolejnosc + 1} * interval '1 millisecond')`
  if (zDep) {
    await tx`
      insert into player_credit_ledger (player_id, amount, reason, match_id, created_by)
      values (${idGracza}, ${-m.skladka}, ${"Wykorzystano depozyt — mecz " + dataPl(m.data)}, ${m.id}, ${idAdmina})`
  }
}

/**
 * To samo co dopisz(), ale dla całej listy nowego meczu dwoma zapytaniami. Osobno na zawodnika wychodziło do 900 zapytań
 * na serię 26 meczów. `salda` = depozyty pod blokadą; zmniejszamy je tutaj, żeby kolejny termin serii widział resztę.
 */
async function dopiszWszystkich(tx: Tx, m: { id: string; data: string; skladka: number }, osoby: string[], pojemnosc: number, salda: Map<string, number>, idAdmina: string) {
  if (!osoby.length) return
  const zDepozytu = osoby.slice(0, pojemnosc).filter((id) => m.skladka > 0 && (salda.get(id) ?? 0) >= m.skladka)
  await tx`
    insert into match_registrations (match_id, player_id, is_paid, paid_from_credit, created_at)
    select ${m.id}::uuid, o.id, o.id = any(${zDepozytu}::uuid[]), o.id = any(${zDepozytu}::uuid[]), now() + o.nr * interval '1 millisecond'
    from unnest(${osoby}::uuid[]) with ordinality as o(id, nr)`
  if (!zDepozytu.length) return
  await tx`
    insert into player_credit_ledger (player_id, amount, reason, match_id, created_by)
    select o.id, ${-m.skladka}::numeric, ${"Wykorzystano depozyt — mecz " + dataPl(m.data)}, ${m.id}::uuid, ${idAdmina}::uuid from unnest(${zDepozytu}::uuid[]) as o(id)`
  for (const id of zDepozytu) salda.set(id, Math.round(((salda.get(id) ?? 0) - m.skladka) * 100) / 100)
}

/** Nowa składka meczu opłaconego z depozytu: dopłata albo zwrot różnicy. Gdy na dopłatę nie starcza, oddaje całość i zostaje „Do zapłaty”. */
async function przeliczDepozyt(tx: Tx, idMeczu: string, idGracza: string, z: { data: string; skladka: number }, idAdmina: string) {
  const [w] = await tx<{ ile: number; pobrano: number }[]>`
    select count(*)::int as ile, coalesce(-sum(amount), 0)::float8 as pobrano
    from player_credit_ledger where match_id = ${idMeczu} and player_id = ${idGracza}`
  if (!w?.ile) return // zapis ze starej appki, bez kwoty w historii
  const pobrano = Math.round(w.pobrano * 100) / 100
  const roznica = Math.round((z.skladka - pobrano) * 100) / 100
  if (roznica === 0) return
  const [s] = await tx<{ balance: number }[]>`select coalesce(balance, 0)::float8 as balance from player_balances where id = ${idGracza}`
  const starcza = (s?.balance ?? 0) >= roznica
  await tx`
    insert into player_credit_ledger (player_id, amount, reason, match_id, created_by)
    values (${idGracza}, ${starcza ? -roznica : pobrano}, ${(starcza ? "Zmiana składki — mecz " : "Zwrot depozytu — za mało na nową składkę, mecz ") + dataPl(z.data)}, ${idMeczu}, ${idAdmina})`
  if (!starcza) await tx`update match_registrations set is_paid = false, paid_from_credit = false where match_id = ${idMeczu} and player_id = ${idGracza}`
}

/** Zwraca do depozytu składki opłacone z depozytu (wszystkich albo podanych zawodników). */
async function zwrocDepozyty(tx: Tx, m: WierszMeczu, powod: string, idAdmina: string, tylko?: string[]) {
  if (m.rozliczony) return
  const zwrot = await tx<{ player_id: string }[]>`
    select distinct player_id from match_registrations
    where match_id = ${m.id} and coalesce(paid_from_credit, false) ${tylko ? tx`and player_id = any(${tylko}::uuid[])` : tx``}`
  for (const z of zwrot) {
    const kwota = await kwotaZwrotuDepozytu(tx, m.id, z.player_id, m.skladka)
    if (kwota <= 0) continue
    await tx`
      insert into player_credit_ledger (player_id, amount, reason, match_id, created_by)
      values (${z.player_id}, ${kwota}, ${powod + " " + dataPl(m.data)}, ${m.id}, ${idAdmina})`
  }
}

const wyslij = (p: Parameters<typeof sendPushToAll>[0]) => {
  if (p.onlyPlayerIds && p.onlyPlayerIds.length === 0) return
  after(() => sendPushToAll(p).catch((e) => console.error("[admin-mecze/push]", e instanceof Error ? e.message : e)))
}

// ───────── Zapisy ─────────

/**
 * Kreator: nowe mecze (po jednym na termin) z tym samym składem, ale bez osób, które zgłosiły nieobecność w danym dniu.
 * Miejsce nieobecnego zajmuje następna osoba z listy. Zwraca też, ile osób ze składu pominięto choć raz.
 */
export async function dodajMecze(n: NowyMecz, idAdmina: string) {
  const pominieci = new Set<string>(), dopisani = new Set<string>()
  const ids = await sql.begin(async (tx) => {
    await zablokujSezon(tx)
    // Kreator sprawdza zajętość hali na liście wczytanej wcześniej; drugi admin mógł w tym czasie zająć termin.
    const zajete = await tx<{ data: string }[]>`
      select distinct to_char(m.date, 'YYYY-MM-DD') as data from matches m left join matches_status s on s.id = m.status_id
      where m.date = any(${n.daty}::date[]) and not coalesce(s.name ilike '%odwo%', false)
        and lower(coalesce(nullif(trim(m.location), ''), ${DOMYSLNA_HALA})) = lower(${n.hala})
        and coalesce(m.time_start, time '19:00') < ${n.koniec}::time and coalesce(m.time_end, time '21:00') > ${n.start}::time
      order by 1`
    if (zajete.length) throw new BladZapisu(409, `Hala jest już zajęta: ${zajete.map((z) => krotkaData(z.data)).join(", ")}. Zmień termin, godziny lub halę.`)
    const sezon = await sezonDnia(tx)
    const [st] = await tx<{ id: number }[]>`select id from matches_status where name ilike 'zaplan%' order by id limit 1`
    const out: string[] = []
    // Nowe mecze są niewidoczne dla innych transakcji. Blokujemy raz na całą serię całą listę, nie tylko
    // pierwsze miejsca: przy nieobecnościach do składu wchodzi też ktoś z dalszej części.
    await zablokujDepozyty(tx, n.osoby)
    const aktywni = await aktywneKonta(tx, n.osoby)
    const osoby = n.osoby.filter((id) => aktywni.includes(id))
    const salda = new Map((await tx<{ id: string; saldo: number }[]>`
      select id::text, coalesce(balance, 0)::float8 as saldo from player_balances where id = any(${osoby}::uuid[])`).map((s) => [s.id, s.saldo]))
    for (const data of n.daty.sort()) {
      const [m] = await tx<{ id: string }[]>`
        insert into matches (title, date, time_start, time_end, location, price_per_player, capacity, max_players, status_id, is_settled, season_id)
        values (${n.tytul || data}, ${data}, ${n.start}, ${n.koniec}, ${n.hala}, ${n.skladka}, ${n.pojemnosc}, ${n.pojemnosc}, ${st?.id ?? 1}, false, ${sezon(data)})
        returning id`
      const nieobecni = await oznaczNieobecnychNaMeczu(tx, m.id, data)
      const obecni = osoby.filter((id) => !nieobecni.includes(id))
      for (const id of osoby) if (nieobecni.includes(id)) pominieci.add(id)
      for (const id of obecni) dopisani.add(id)
      await dopiszWszystkich(tx, { id: m.id, data, skladka: n.skladka }, obecni, n.pojemnosc, salda, idAdmina)
      out.push(m.id)
    }
    return out
  })
  const d0 = [...n.daty].sort()[0]
  wyslij({
    title: ids.length > 1 ? `Dodano ${ids.length} ${odmiana(ids.length, "nowy mecz", "nowe mecze", "nowych meczów")}` : "Nowy mecz w harmonogramie",
    body: `${ids.length > 1 ? "Od " : ""}${dataPl(d0)}, ${n.start} • ${n.hala}`,
    url: "/pulpit",
    onlyPlayerIds: [...dopisani],
  })
  return { ids, pominieci: pominieci.size }
}

/** Zapis zmian z edycji meczu: pola, skład (usunięci / dopisani na koniec) i płatności (po rozpoczęciu). */
export async function zapiszZmianyMeczu(id: string, z: ZmianyMeczu, idAdmina: string) {
  const zNieobecnosciami = await czyJestNieobecnosc()
  const zeZgloszeniem = await czyJestZgloszenie()
  const push = await sql.begin(async (tx) => {
    await zablokujSezon(tx) // zmiana daty może przenieść mecz do innego sezonu; blokada zawsze przed meczem
    const m = await meczZBlokada(tx, id)
    if (m.rozliczony) throw new BladZapisu(409, "Mecz jest rozliczony — jego dane są zablokowane.")
    if (m.odwolany) throw new BladZapisu(409, "Mecz jest odwołany.")
    const { ids, wiersze } = await zapisy(tx, id)
    if (z.odciskZapisow !== odciskZapisow(m, wiersze)) {
      throw new BladZapisu(409, "Skład meczu zmienił się w międzyczasie — odśwież i wprowadź zmiany ponownie.")
    }
    const [przed] = await tx<{ start: string; koniec: string; hala: string }[]>`
      select coalesce(to_char(time_start, 'HH24:MI'), '') as start, coalesce(to_char(time_end, 'HH24:MI'), '') as koniec, coalesce(trim(location), '') as hala
      from matches where id = ${id}`
    const istotne = czystyTytul(m.tytul, m.data) !== z.tytul || m.data !== z.data || przed.start !== z.start || przed.koniec !== z.koniec || przed.hala !== z.hala || m.skladka !== z.skladka

    const nowaSkladka = m.skladka !== z.skladka
    const [t0] = await tx<{ przyszly: boolean }[]>`select (${z.data}::date + ${z.start}::time) > (now() at time zone 'Europe/Warsaw') as przyszly`
    // Przed meczem zawodnik może się sam wypisać, a razem z zapisem zniknęłaby gotówka, którą admin już przyjął.
    const wPrzod = m.rozpoczety && t0.przyszly
    if (nowaSkladka || wPrzod) {
      // Kwoty wpłaty nie ma w bazie, liczymy ją ze składki meczu. Po zmianie składki gotówka już oddana i przelew
      // już wysłany miałyby inną wartość niż naprawdę. Depozyty przeliczamy niżej, bo ich kwoty są w historii.
      const kolZgloszenia = zeZgloszeniem ? tx`r.payment_reported_at is not null` : tx`false`
      const poStarej = await tx<{ nazwa: string }[]>`
        select coalesce(nullif(trim(p.full_name), ''), p.email, 'Zawodnik') as nazwa
        from match_registrations r join players p on p.id = r.player_id
        where r.match_id = ${id} and not coalesce(r.paid_from_credit, false)
          and ((coalesce(r.is_paid, false) and r.player_id <> all(${z.cofnietaGotowka}::uuid[])) or (not coalesce(r.is_paid, false) and ${kolZgloszenia}))
        order by 1`
      if (poStarej.length) {
        if (wPrzod) throw new BladZapisu(400, `Nie można przełożyć rozegranego meczu na przyszłość, bo są przy nim wpłaty: ${poStarej.map((x) => x.nazwa).join(", ")}. Najpierw je cofnij i zapisz. Zgłoszony przelew najpierw potwierdź, potem cofnij.`)
        throw new BladZapisu(400, `Nie można zmienić składki, bo wpłacono już po ${kwotaPl(m.skladka)} zł: ${poStarej.map((x) => x.nazwa).join(", ")}. Cofnij te wpłaty i zapisz, potem zmień składkę. Zgłoszony przelew najpierw potwierdź, potem cofnij.`)
      }
    }

    await tx`
      update matches set title = ${z.tytul || z.data}, date = ${z.data}, time_start = ${z.start}, time_end = ${z.koniec}, location = ${z.hala},
        price_per_player = ${z.skladka}, capacity = ${z.pojemnosc}, max_players = ${z.pojemnosc}
      where id = ${id}`

    const usunieci = ids.filter((x) => !z.osoby.includes(x))
    const zostaja = ids.filter((x) => z.osoby.includes(x))
    const aktywni = await tx<{ id: string }[]>`select id from players where player_status_id = 1 and id = any(${z.osoby}::uuid[])`
    const nowi = z.osoby.filter((x) => !ids.includes(x) && aktywni.some((a) => a.id === x))

    const skladPrzed = ids.slice(0, m.pojemnosc)
    const awansujacy = zostaja.slice(0, z.pojemnosc).filter((pid) => !skladPrzed.includes(pid))

    // Gotówka potwierdzona po rozpoczęciu nie może zniknąć razem z miejscem w składzie: usunięcie
    // albo spadek na rezerwę kasował wpłatę, której rozliczenie już nie liczyło. Admin najpierw cofa
    // wpłatę (oddaje pieniądze) i zapisuje, dopiero potem zmienia skład.
    if (m.rozpoczety) {
      const skladPo = zostaja.concat(nowi).slice(0, z.pojemnosc)
      const wypadaGotowka = skladPrzed.filter((pid) => !skladPo.includes(pid) &&
        wiersze.some((w) => w.player_id === pid && w.is_paid && !w.z_depozytu))
      if (wypadaGotowka.length) {
        const n = await tx<{ nazwa: string }[]>`
          select coalesce(nullif(trim(full_name), ''), email, 'Zawodnik') as nazwa from players where id = any(${wypadaGotowka}::uuid[]) order by 1`
        throw new BladZapisu(409, `Wpłata jest już potwierdzona: ${n.map((x) => x.nazwa).join(", ")}. Najpierw cofnij wpłatę i zapisz, potem zmień skład.`)
      }
    }
    const zDepozytem = nowaSkladka ? zostaja.slice(0, z.pojemnosc).filter((pid) => wiersze.some((w) => w.player_id === pid && w.z_depozytu)) : []
    await zablokujDepozyty(tx, nowi.concat(awansujacy, zDepozytem))
    if ((await aktywneKonta(tx, nowi)).length < nowi.length) throw new BladZapisu(409, "Konto dopisywanej osoby właśnie usunięto. Odśwież mecz.")
    for (const pid of zDepozytem) await przeliczDepozyt(tx, id, pid, z, idAdmina)

    if (usunieci.length) {
      await zwrocDepozyty(tx, m, "Zwrot depozytu — wypisano z meczu", idAdmina, usunieci)
      await tx`delete from match_registrations where match_id = ${id} and player_id = any(${usunieci}::uuid[])`
    }
    for (let k = 0; k < nowi.length; k++) {
      const gotowka = m.rozpoczety && z.potwierdzonaGotowka.includes(nowi[k])
      await dopisz(tx, { id, data: z.data, skladka: z.skladka }, nowi[k], zostaja.length + k < z.pojemnosc, k, idAdmina, gotowka)
    }

    // Dopisanie przez admina zastępuje zgłoszoną nieobecność — jak samodzielny zapis zawodnika.
    // Wcześniej zostawał jednocześnie nieobecny, zapisany i obciążony.
    if (zNieobecnosciami && nowi.length) {
      await tx`delete from match_absences where match_id = ${id} and player_id = any(${nowi}::uuid[])`
    }

    // Nowi mają już płatność z dopisz. U pozostałych zmieniamy wyłącznie wskazane wpłaty w składzie.
    if (m.rozpoczety) {
      const zmienione = zostaja.slice(0, z.pojemnosc).filter((pid) => z.potwierdzonaGotowka.includes(pid) || z.cofnietaGotowka.includes(pid))
      await zapiszGotowke(tx, id, zmienione, z.potwierdzonaGotowka)
    }

    // Nowy dzień: okresy nieobecności działają jak przy nowym meczu. Zapisani zostają w składzie (dostaną push o zmianie),
    // a admin dowiaduje się, kogo z nich nowy termin zastał na urlopie.
    let nieobecniWSkladzie: string[] = []
    if (m.data !== z.data) await tx`update matches set season_id = ${(await sezonDnia(tx))(z.data)} where id = ${id}`
    if (zNieobecnosciami && m.data !== z.data) {
      const zapisani = zostaja.concat(nowi)
      await tx`
        delete from match_absences a where a.match_id = ${id}
          and exists (select 1 from player_absence_periods o where o.player_id = a.player_id and ${m.data}::date between o.date_from and o.date_to)
          and not exists (select 1 from player_absence_periods o where o.player_id = a.player_id and ${z.data}::date between o.date_from and o.date_to)`
      const naUrlopie = (await oznaczNieobecnychNaMeczu(tx, id, z.data)).filter((pid) => zapisani.includes(pid))
      if (naUrlopie.length) {
        await tx`delete from match_absences where match_id = ${id} and player_id = any(${naUrlopie}::uuid[])`
        nieobecniWSkladzie = (await tx<{ nazwa: string }[]>`
          select coalesce(nullif(trim(full_name), ''), email, 'Zawodnik') as nazwa from players where id = any(${naUrlopie}::uuid[]) order by 1`).map((x) => x.nazwa)
      }
    }

    const po = await zapisy(tx, id)
    // Po zmniejszeniu limitu stara drużyna nie może wrócić przy ponownym awansie.
    const spadli = po.ids.slice(z.pojemnosc).filter((pid) => skladPrzed.includes(pid))
    if (spadli.length) await wyczyscDruzyny(tx, id, spadli)
    // Poprawka składu po meczu: kto jednak nie grał, nie głosuje na MVP i nie może go dostać.
    const wypadli = skladPrzed.filter((pid) => !po.ids.slice(0, z.pojemnosc).includes(pid))
    if (m.rozpoczety && wypadli.length) {
      await tx`delete from match_mvp_votes where match_id = ${id} and (voter_id = any(${wypadli}::uuid[]) or voted_for_id = any(${wypadli}::uuid[]))`
    }

    // Mniejszy limit: kto spadł na rezerwę z miejscem opłaconym depozytem, dostaje zwrot.
    const naRezerwie = po.ids.slice(z.pojemnosc).filter((pid) => po.wiersze.some((w) => w.player_id === pid && w.z_depozytu))
    if (naRezerwie.length) {
      await zwrocDepozyty(tx, m, "Zwrot depozytu — przesunięto na rezerwę, mecz", idAdmina, naRezerwie)
      await tx`update match_registrations set is_paid = false, paid_from_credit = false where match_id = ${id} and player_id = any(${naRezerwie}::uuid[])`
    }
    // Odwrotnie: kto awansował z rezerwy (usunięcia, większy limit), płaci depozytem, jeśli go ma.
    // Po rozpoczęciu nie — wtedy płatności ustawia admin przełącznikami powyżej.
    // Po rozpoczęciu awansowanych nie powiadamiamy — admin ustala skład i płatności na miejscu.
    let awans: Awans = null
    if (!m.rozpoczety) {
      const zDepozytu = await pobierzDepozytPrzyAwansie(tx, { id, skladka: z.skladka, dataTxt: dataPl(z.data) }, skladPrzed, po.ids.slice(0, z.pojemnosc), idAdmina)
      const osoby = po.ids.slice(0, z.pojemnosc).filter((pid) => !skladPrzed.includes(pid) && !nowi.includes(pid))
      if (osoby.length) {
        // Termin liczony po zapisie formularza — admin mógł właśnie zmienić datę lub godzinę meczu.
        const [t] = await tx<{ zamkniety: boolean }[]>`
          select (${terminWypisu(tx)}) < statement_timestamp() as zamkniety from matches m where m.id = ${id}`
        awans = { osoby, zDepozytu, data: krotkaData(z.data), wiazacy: !!t?.zamkniety, platny: z.skladka > 0 }
      }
    }
    return { istotne, zostaja: zostaja.filter((pid) => !spadli.includes(pid)), nowi, usunieci, spadli: m.rozpoczety ? [] : spadli, zwrot: naRezerwie, data: z.data, awans, nieobecniWSkladzie }
  })

  if (push.istotne) wyslij({ title: "Zmiana w meczu " + krotkaData(push.data), body: "Sprawdź nowe szczegóły meczu: termin, halę i składkę.", url: "/pulpit", onlyPlayerIds: push.zostaja })
  wyslij({ title: "Dodano Cię do meczu " + krotkaData(push.data), body: "Admin dopisał Cię do meczu. Sprawdź, czy jesteś w składzie, czy na rezerwie.", url: "/pulpit", onlyPlayerIds: push.nowi })
  wyslij({ title: "Wypisano Cię z meczu " + krotkaData(push.data), body: "Admin zmienił skład meczu.", url: "/pulpit", onlyPlayerIds: push.usunieci })
  const oSpadku = { title: "Jesteś na rezerwie — mecz " + krotkaData(push.data), body: "Admin zmienił skład albo limit miejsc." + (push.istotne ? " Zmieniły się też szczegóły meczu." : ""), url: "/pulpit" }
  wyslij({ ...oSpadku, onlyPlayerIds: push.spadli.filter((pid) => !push.zwrot.includes(pid)) })
  wyslij({ ...oSpadku, body: oSpadku.body + " Składka wróciła na depozyt.", onlyPlayerIds: push.spadli.filter((pid) => push.zwrot.includes(pid)) })
  powiadomOAwansie(push.awans)
  return { nieobecniWSkladzie: push.nieobecniWSkladzie }
}

async function wyczyscDruzyny(tx: Tx, id: string, osoby: string[]) {
  await tx`update match_registrations set team = null, team_pinned = false
    where match_id = ${id} and player_id = any(${osoby}::uuid[])`
}

/** Sprawdzamy podgląd pod blokadą zapisów. Starsze klienty nadal mogą losować na serwerze. */
export async function zapiszDruzyny(id: string, body: Record<string, unknown>) {
  const { akcja, sklad } = body
  if ((akcja !== "opublikuj" && akcja !== "losuj" && akcja !== "wyczysc") || !Array.isArray(sklad) ||
      !sklad.every((o): o is WyborDruzyny => typeof o?.id === "string" &&
        (o.przypiecie === null || o.przypiecie === 1 || o.przypiecie === 2))) {
    throw new BladZapisu(400, "Nieprawidłowe dane drużyn.")
  }
  await sql.begin(async (tx) => {
    const m = await meczZBlokada(tx, id)
    if (m.odwolany || m.rozliczony) throw new BladZapisu(409, "Nie można zmieniać drużyn po odwołaniu lub rozliczeniu meczu.")
    const { ids } = await zapisy(tx, id)
    const aktualny = ids.slice(0, m.pojemnosc)
    if (sklad.length !== aktualny.length || sklad.some((o, i) => o.id !== aktualny[i])) {
      throw new BladZapisu(409, "Skład się zmienił. Odśwież stronę i sprawdź przypięcia.")
    }
    if (akcja === "wyczysc") return wyczyscDruzyny(tx, id, aktualny)
    if (sklad.length < 2) throw new BladZapisu(400, "Do losowania potrzeba co najmniej dwóch osób.")
    if (zaDuzoPrzypiec(sklad)) throw new BladZapisu(400, "Zbyt wiele osób przypięto do jednej drużyny.")
    const zolci = akcja === "losuj" ? losujZoltych(sklad) : body.zolci
    if (!poprawnyPodzial(sklad, zolci)) throw new BladZapisu(400, "Sprawdź podział i przypięcia drużyn.")
    const przypieci = sklad.filter((o) => o.przypiecie !== null).map((o) => o.id)
    await tx`
      update match_registrations
      set team = case when player_id = any(${zolci}::uuid[]) then 1 else 2 end,
          team_pinned = (player_id = any(${przypieci}::uuid[]))
      where match_id = ${id} and player_id = any(${aktualny}::uuid[])`
  })
}

/** Rozliczenie: zapisuje wpłaty z ekranu, blokuje mecz i księguje gotówkę zebraną za ten mecz jako przychód. */
export async function rozliczMecz(id: string, admin: { id: string; nazwa: string }, w: WplatyRozliczenia) {
  await czyJestZgloszenie() // zapamiętane przed transakcją, żeby zapiszGotowke nie czekało w niej na drugie połączenie
  const wynik = await sql.begin(async (tx) => {
    const m = await meczZBlokada(tx, id)
    if (m.odwolany) throw new BladZapisu(409, "Mecz jest odwołany.")
    if (m.rozliczony) throw new BladZapisu(409, "Mecz jest już rozliczony.")
    if (!m.rozpoczety) throw new BladZapisu(409, "Mecz jeszcze się nie zaczął.")
    const przed = await zapisy(tx, id)
    if (w.odciskZapisow !== odciskZapisow(m, przed.wiersze)) {
      throw new BladZapisu(409, "Skład lub wpłaty zmieniły się w międzyczasie. Odśwież mecz i sprawdź wpłaty przed rozliczeniem.")
    }
    const sklad = przed.ids.slice(0, m.pojemnosc)
    // Rozliczenia nie da się cofnąć, więc wpłaty, której nie umiemy zapisać, nie pomijamy po cichu.
    const zmienione = w.potwierdzonaGotowka.concat(w.cofnietaGotowka)
    if (new Set(zmienione).size !== zmienione.length || zmienione.some((pid) => !sklad.includes(pid) || przed.wiersze.some((x) => x.player_id === pid && x.z_depozytu))) {
      throw new BladZapisu(400, "Nie można zapisać tych wpłat. Odśwież mecz i spróbuj ponownie.")
    }
    await zapiszGotowke(tx, id, zmienione, w.potwierdzonaGotowka)
    const { wiersze } = zmienione.length ? await zapisy(tx, id) : przed
    const gotowka = Math.round(sklad.filter((pid) => wiersze.some((w) => w.player_id === pid && w.is_paid && !w.z_depozytu)).length * m.skladka * 100) / 100
    await tx`update matches set is_settled = true where id = ${id}`
    const tytul = czystyTytul(m.tytul, m.data) || `Zbiórka na hali (${dataPl(m.data)})`
    if (gotowka > 0) {
      await tx`
        insert into transactions (date, title, type, amount, collected_by, collected_by_player_id, category)
        values ((now() at time zone 'Europe/Warsaw')::date, ${"Zbiórka z meczu: " + tytul}, 'income', ${gotowka}, ${admin.nazwa}, ${admin.id}, 'mecz')`
    }
    // Kwota zbiórki to sprawa adminów: bez listy odbiorców push szedł do wszystkich zawodników.
    const admini = await tx<{ id: string }[]>`select id::text from players where role_id = 1 and id <> ${admin.id}`
    return { gotowka, tytul, admini: admini.map((a) => a.id) }
  })
  if (wynik.gotowka > 0) wyslij({ title: "Nowa wpłata w kasie", body: `Zbiórka z meczu: ${wynik.tytul} (${kwotaPl(wynik.gotowka)} zł)`, url: "/admin/finanse", onlyPlayerIds: wynik.admini })
  return wynik.gotowka
}

/** Odwołanie nadchodzących meczów: status „Odwołany”, zwrot depozytów, ogłoszenie z powodem i push do zapisanych. */
export async function odwolajMecze(ids: string[], powod: string, idAdmina: string) {
  const tresc = powod.trim().slice(0, 300) || DOMYSLNY_POWOD
  const doPowiadomienia = await sql.begin(async (tx) => {
    const [st] = await tx<{ id: number }[]>`select id from matches_status where name ilike '%odwo%' order by id limit 1`
    const [kat] = await tx<{ id: number }[]>`select id from announcements_category where name ilike '%odwo%' order by id limit 1`
    if (!st) throw new BladZapisu(500, "W bazie brakuje statusu „Odwołany”.")
    const out: { data: string; osoby: string[] }[] = []
    for (const id of [...ids].sort()) {
      const m = await meczZBlokada(tx, id)
      if (m.odwolany || m.rozpoczety || m.rozliczony) throw new BladZapisu(409, `Mecz ${krotkaData(m.data)} nie jest już nadchodzący — nie można go odwołać.`)
      await zwrocDepozyty(tx, m, "Zwrot depozytu — odwołano mecz", idAdmina)
      await tx`update match_registrations set is_paid = false, paid_from_credit = false where match_id = ${id} and coalesce(paid_from_credit, false)`
      await tx`update matches set status_id = ${st.id} where id = ${id}`
      // Baza bez migracji hasla-i-odwolanie-meczu.sql ma jeszcze trigger, który sam dodaje ogłoszenie:
      // wtedy tylko dopisujemy powód. Normalnie wstawiamy ogłoszenie sami.
      const dopisane = powod.trim()
        ? await tx`update announcements set content = content || ${" Powód: " + tresc} where match_id = ${id} and created_at >= now()`
        : await tx`select 1 from announcements where match_id = ${id} and created_at >= now()`
      if (dopisane.count === 0) {
        const nazwa = czystyTytul(m.tytul, m.data)
        await tx`
          insert into announcements (title, content, is_pinned, match_id, category_id, author_id)
          values (${"Mecz odwołany: " + (nazwa || krotkaData(m.data))}, ${DOMYSLNY_POWOD + (powod.trim() ? " Powód: " + tresc : "")}, true, ${id}, ${kat?.id ?? null}, ${idAdmina})`
      }
      out.push({ data: m.data, osoby: (await zapisy(tx, id)).ids })
    }
    return out
  })
  for (const p of doPowiadomienia) wyslij({ title: "Mecz " + krotkaData(p.data) + " odwołany", body: tresc, url: "/ogloszenia", onlyPlayerIds: p.osoby })
}

/** Usuwa mecze razem z zapisami i powiązanymi ogłoszeniami (kaskada w bazie); depozyty wracają. */
export async function usunMecze(ids: string[], idAdmina: string) {
  const zeZgloszeniem = await czyJestZgloszenie() // przed transakcją, żeby nie czekać w niej na drugie połączenie
  const doPowiadomienia = await sql.begin(async (tx) => {
    const out: { data: string; osoby: string[] }[] = []
    for (const id of [...ids].sort()) {
      const m = await meczZBlokada(tx, id)
      // Rozliczony mecz zostaje zawsze: wpływ w kasie zostałby bez meczu. Rozegrany — tylko gdy są przy nim
      // pieniądze lub głosy: usunięcie kasowało zaległości i oddawało depozyt osobom, które zagrały.
      // Odwołany po terminie można usunąć — depozyty oddano przy odwołaniu.
      if (m.rozliczony) throw new BladZapisu(409, `Mecz ${krotkaData(m.data)} jest rozliczony — nie można go usunąć.`)
      if (m.rozpoczety && !m.odwolany && !(await meczBezPieniedzy(tx, id, zeZgloszeniem))) {
        throw new BladZapisu(409, `Mecz ${krotkaData(m.data)} już się odbył i są przy nim wpłaty, depozyt, zgłoszona wpłata albo głosy MVP — nie można go usunąć.`)
      }
      await zwrocDepozyty(tx, m, "Zwrot depozytu — usunięto mecz", idAdmina)
      // O odwołanym zapisani już wiedzą, a rozegrany nic im nie zmienia w planach.
      if (!m.rozpoczety && !m.odwolany) out.push({ data: m.data, osoby: (await zapisy(tx, id)).ids })
      await tx`delete from matches where id = ${id}`
    }
    return out
  })
  for (const p of doPowiadomienia) wyslij({ title: "Mecz " + krotkaData(p.data) + " usunięty", body: "Admin usunął ten mecz z terminarza. Jeśli składka była z depozytu, wróciła na depozyt.", url: "/pulpit", onlyPlayerIds: p.osoby })
}

/** Czy przy meczu nie ma śladu pieniędzy ani głosów — tylko wtedy wolno usunąć rozegrany mecz. */
async function meczBezPieniedzy(tx: Tx, id: string, zeZgloszeniem: boolean) {
  const [w] = await tx<{ wplaty: boolean; depozyt: boolean; glosy: boolean }[]>`
    select
      exists(select 1 from match_registrations where match_id = ${id}
        and (coalesce(is_paid, false) or coalesce(paid_from_credit, false))) as wplaty,
      exists(select 1 from player_credit_ledger where match_id = ${id} group by player_id having sum(amount) <> 0) as depozyt,
      to_regclass('public.match_mvp_votes') is not null as glosy`
  if (w.wplaty || w.depozyt) return false
  if (w.glosy && (await tx`select 1 from match_mvp_votes where match_id = ${id} limit 1`).count) return false
  if (zeZgloszeniem && (await tx`select 1 from match_registrations where match_id = ${id} and payment_reported_at is not null limit 1`).count) return false
  return true
}

/** Zmienia nazwę hali we wszystkich meczach z dokładnie tą nazwą (po trim). Zwraca liczbę zmienionych meczów. */
export async function zmienNazweHali(staraWej: unknown, nowaWej: unknown): Promise<number> {
  const stara = typeof staraWej === "string" ? staraWej.trim() : ""
  const nowa = typeof nowaWej === "string" ? nowaWej.trim().replace(/\s+/g, " ") : ""
  if (!stara) throw new BladZapisu(400, "Wybierz halę do poprawienia.")
  if (!nowa) throw new BladZapisu(400, "Wpisz nazwę hali.")
  if (nowa.length > 160) throw new BladZapisu(400, "Nazwa hali może mieć najwyżej 160 znaków.")
  if (nowa === stara) throw new BladZapisu(400, "Nowa nazwa jest taka sama jak obecna.")
  const w = await sql`update matches set location = ${nowa} where trim(location) = ${stara}`
  if (!w.count) throw new BladZapisu(404, "Nie ma meczów z tą halą.")
  return w.count
}
