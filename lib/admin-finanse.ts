/**
 * Finanse w panelu admina — logika serwerowa nowej wersji appki (/admin/finanse)
 *
 * Co to jest: zapytania SQL do ekranu Finanse admina: operacje kasowe (tabela `transactions`),
 * mecze do rozliczenia, zaległe składki, depozyty zawodników i lista osób do pola „Kto zbierał/płacił”.
 * Eksportuje: typy KodKategorii/Operacja/MiesiacHali/DaneFinansowAdmina/PolaOperacji, pobierzDaneFinansowAdmina(),
 * sprawdzOperacje(body), dodajOperacje, zmienOperacje, usunOperacje, oznaczZaplacone, przypomnijOZaleglych.
 * Używany przez: app/admin/finanse/page.tsx, app/api/admin/finanse/**.
 * Uwagi:
 * - oznaczZaplacone pod blokadą meczu sprawdza, czy mecz trwa/trwał, nie jest odwołany i zawodnik
 *   nadal jest w składzie — lista zaległości mogła być nieaktualna.
 * - Wywołujący musi wcześniej sprawdzić, że zalogowany jest adminem (guard w page.tsx / wspolne.ts).
 * - Kwota w `transactions` jest dodatnia, kierunek daje `type` (income/expense); tu zwracamy kwotę ze znakiem.
 * - Kategorie w bazie to kody (mecz = Składki, hala, sprzet, depozyt, sponsor, inne); nieznany kod → „inne”.
 *   Etykiety są w ekranie klienckim (komponenty klienckie importują z lib tylko typy).
 * - Edycja/usunięcie operacji zmienia tylko kasę — nie cofa rozliczenia meczu ani depozytu (decyzja Mateusza).
 * - Przed sprawdzeniem stanu rozliczenia blokujemy mecz tak samo jak rozliczMecz,
 *   bo niezależna blokada wiersza nie chroni przed pominięciem wpłaty.
 * - „Zapłacone” przy zaległej składce: is_paid = true; jeśli mecz jest już rozliczony, dopisujemy wpływ
 *   „Składka: …” (kategoria mecz), bo rozliczenie zaksięgowało wcześniej tylko zebraną wtedy gotówkę.
 * - Jeden przelew za kilka meczów: wszystkie składki oznaczamy w jednej transakcji (całość albo nic). Każdy mecz ma
 *   osobny wpis w kasie na tych samych zasadach, co przy pojedynczej wpłacie.
 * - Hala i składki (`miesiace`): halę płacimy zbiorczo za miesiąc, więc koszt to wydatki z kategorii „hala” z datą
 *   w tym miesiącu, a składki liczymy z MECZÓW miesiąca (nie z wpływów w kasie): wpływ ma datę rozliczenia, często
 *   z innego miesiąca, a składka z depozytu w ogóle nie tworzy wpływu. To tylko porównanie, niczego nie księguje.
 * - Mecze i składy z pobierzMeczeAdmina, żeby skład/rezerwa/status liczyły się jak na ekranie Mecze.
 * - „Kto zbierał/płacił”: od migracji supabase/kto-placil-po-id.sql zapisujemy id gracza
 *   (transactions.collected_by_player_id) i — jako zapas — jego nazwę w collected_by. Wyświetlamy aktualną
 *   nazwę gracza, a gdy id nie ma (stare wpisy, „Przelew na konto”, usunięte konto) — tekst z collected_by.
 *   Nazwę do zapisu bierzemy z bazy po id, nie z body.
 * - przypomnijOZaleglych: osobny push do każdego dłużnika z jego kwotą i datami (kanał „przypomnienia”).
 *   Pomija mecze z dziś (mogą jeszcze trwać) i składki, przy których zawodnik zgłosił wpłatę — przypomnienie
 *   po „Oznacz jako wysłane” tylko by irytowało. Wysyłane po kolei (pooler Supabase, patrz lib/db.ts).
 * - Bez select * z players — kolumna password nie może opuścić bazy. Zapytania po kolei (bez Promise.all).
 */
import type postgres from "postgres"
import { sql } from "@/lib/db"
import { BladZapisu, czyData, czyUuid, zablokujMecz, zaRok } from "@/lib/mecze"
import { odmiana } from "@/lib/odmiana"
import { pobierzMeczeAdmina, type ZgloszenieWplaty } from "@/lib/admin-mecze"
import { sendPushToAll } from "@/lib/push-server"
import { czyJestZgloszenie } from "@/lib/zgloszenia"

const KODY = ["mecz", "hala", "sprzet", "sponsor", "depozyt", "inne"] as const
export type KodKategorii = (typeof KODY)[number]

export type Operacja = { id: string; data: string /* RRRR-MM-DD */; tytul: string; kwota: number /* ze znakiem */; kat: KodKategorii; kto: string; idKto: string | null }
/** Hala i składki jednego miesiąca; `hala` null = nie wpisano kosztu, `przed` = mecze jeszcze nierozegrane. */
export type MiesiacHali = { m: string /* RRRR-MM */; hala: number | null; mecze: number; przed: number; zebrane: number; doZebrania: number }
export type DaneFinansowAdmina = {
  operacje: Operacja[] // od najnowszej
  doRozliczenia: { id: string; data: string; niezaplacone: number; zebrane: number }[]
  zalegle: { idMeczu: string; idGracza: string; nazwa: string; data: string; kwota: number; rozliczony: boolean; zgloszenie: ZgloszenieWplaty | null }[] // zgłoszone wpłaty na początku
  depozyty: { id: string; nazwa: string; saldo: number }[]
  osoby: { id: string; nazwa: string; admin: boolean }[]
  miesiace: MiesiacHali[] // od najnowszego, do bieżącego włącznie
  dzis: string
}
export type PolaOperacji = { typ: "in" | "out"; tytul: string; kwota: number; data: string; kat: KodKategorii; kto: string | null; idKto: string | null }

const dzisWarszawa = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date())
const dataPl = (iso: string) => iso.split("-").reverse().join(".")

export async function pobierzDaneFinansowAdmina(): Promise<DaneFinansowAdmina> {
  const ops = await sql<{ id: string; data: string; tytul: string; kwota: number; kat: string; kto: string; idKto: string | null }[]>`
    select t.id::text, to_char(t.date, 'YYYY-MM-DD') as data, coalesce(t.title, '') as tytul,
      (case when t.type = 'expense' then -1 else 1 end * coalesce(t.amount, 0))::float8 as kwota,
      coalesce(t.category, 'inne') as kat,
      coalesce(nullif(trim(p.full_name), ''), p.email, t.collected_by, '') as kto, p.id::text as "idKto"
    from transactions t left join players p on p.id = t.collected_by_player_id
    order by t.date desc nulls last, t.created_at desc nulls last`
  const mecze = await pobierzMeczeAdmina()
  const depozyty = await sql<{ id: string; nazwa: string; saldo: number }[]>`
    select b.id::text, coalesce(nullif(trim(p.full_name), ''), p.email, 'Bez nazwy') as nazwa, b.balance::float8 as saldo
    from player_balances b join players p on p.id = b.id
    where b.balance > 0 and p.player_status_id = 1
    order by b.balance desc, nazwa`
  const osoby = await sql<{ id: string; nazwa: string; admin: boolean }[]>`
    select id::text, coalesce(nullif(trim(full_name), ''), email, 'Bez nazwy') as nazwa, coalesce(role_id = 1, false) as admin
    from players where player_status_id = 1 order by nazwa`

  const doRozliczenia: DaneFinansowAdmina["doRozliczenia"] = []
  const zalegle: DaneFinansowAdmina["zalegle"] = []
  for (const m of mecze) {
    if (m.status !== "due" && m.status !== "done") continue
    const sklad = m.osoby.slice(0, m.pojemnosc)
    const nie = m.skladka > 0 ? sklad.filter((o) => !o.zaplacone) : []
    if (m.status === "due") doRozliczenia.push({ id: m.id, data: m.data, niezaplacone: nie.length, zebrane: sklad.filter((o) => o.zaplacone && !o.zDepozytu).length * m.skladka })
    for (const o of nie) zalegle.push({ idMeczu: m.id, idGracza: o.id, nazwa: o.nazwa, data: m.data, kwota: m.skladka, rozliczony: m.status === "done", zgloszenie: o.zgloszenie })
  }
  const dzis = dzisWarszawa()
  const rokTemu = `${Number(dzis.slice(0, 4)) - 1}${dzis.slice(4, 7)}`
  const mies = new Map<string, MiesiacHali>()
  const miesiac = (data: string) => {
    const m = data.slice(0, 7), w = mies.get(m) ?? { m, hala: null, mecze: 0, przed: 0, zebrane: 0, doZebrania: 0 }
    mies.set(m, w)
    return w
  }
  for (const m of mecze) {
    if (m.status === "cancel") continue
    if (m.status === "up") { miesiac(m.data).przed++; continue }
    const w = miesiac(m.data), sklad = m.osoby.slice(0, m.pojemnosc), oplacone = sklad.filter((o) => o.zaplacone).length
    w.mecze++
    w.zebrane += oplacone * m.skladka
    w.doZebrania += (sklad.length - oplacone) * m.skladka
  }
  for (const o of ops) if (o.kat === "hala" && o.data) { const w = miesiac(o.data); w.hala = (w.hala ?? 0) - o.kwota }
  const gr = (n: number) => Math.round(n * 100) / 100

  doRozliczenia.sort((a, b) => (a.data < b.data ? -1 : 1))
  // Najpierw zgłoszone przez zawodników: tu wystarczy sprawdzić wpływ i potwierdzić.
  zalegle.sort((a, b) => Number(!!b.zgloszenie) - Number(!!a.zgloszenie) || (a.data < b.data ? -1 : a.data > b.data ? 1 : a.nazwa.localeCompare(b.nazwa, "pl")))

  return {
    operacje: ops.map((o) => ({ ...o, kat: (KODY as readonly string[]).includes(o.kat) ? (o.kat as KodKategorii) : "inne" })),
    doRozliczenia,
    zalegle,
    depozyty,
    osoby,
    // Mecze mamy z ostatnich 366 dni (zakresMeczow). Starszy miesiąc pokazywał koszt hali bez składek, więc go pomijamy.
    miesiace: [...mies.values()].filter((w) => w.m > rokTemu && w.m <= dzis.slice(0, 7) && (w.mecze || w.hala !== null))
      .map((w) => ({ ...w, hala: w.hala === null ? null : gr(w.hala), zebrane: gr(w.zebrane), doZebrania: gr(w.doZebrania) }))
      .sort((a, b) => (a.m < b.m ? 1 : -1)),
    dzis,
  }
}

export async function sprawdzOperacje(b: Record<string, unknown>): Promise<PolaOperacji> {
  const typ = b.typ === "in" ? "in" : b.typ === "out" ? "out" : null
  const tytul = typeof b.tytul === "string" ? b.tytul.trim() : ""
  const kwota = Math.round(Number(b.kwota) * 100) / 100
  const data = typeof b.data === "string" ? b.data : ""
  const kat = (KODY as readonly string[]).includes(String(b.kat)) ? (b.kat as KodKategorii) : null
  let kto = typeof b.kto === "string" ? b.kto.trim().slice(0, 100) : ""
  const idKto = typeof b.idKto === "string" && b.idKto ? b.idKto : null
  if (!typ) throw new BladZapisu(400, "Wybierz rodzaj operacji: wpływ albo wydatek.")
  if (!tytul || tytul.length > 120) throw new BladZapisu(400, "Podaj tytuł operacji (do 120 znaków).")
  if (!(Number(b.kwota) >= 0.01) || kwota > 100000) throw new BladZapisu(400, "Podaj kwotę od 0,01 do 100 000 zł.")
  if (!czyData(data)) throw new BladZapisu(400, "Podaj poprawną datę.")
  if (data > zaRok()) throw new BladZapisu(400, "Data operacji może być najwyżej rok do przodu.")
  if (!kat) throw new BladZapisu(400, "Wybierz kategorię.")
  if (idKto) {
    const [p] = await sql<{ nazwa: string }[]>`
      select coalesce(nullif(trim(full_name), ''), email, 'Bez nazwy') as nazwa from players where id::text = ${idKto}`
    if (!p) throw new BladZapisu(400, "Tej osoby nie ma już w bazie. Wybierz inną.")
    kto = p.nazwa
  }
  // Pusty tekst, nie null: kolumna collected_by nie przyjmuje null, a ekran pokazuje wtedy „nie podano”.
  return { typ, tytul, kwota, data, kat, kto, idKto }
}

/** Tyle składek naraz przyjmuje też zgłoszenie zawodnika (app/api/finanse/zgloszenie). */
const MAKS_SKLADEK = 200

const typDb = (t: PolaOperacji["typ"]) => (t === "in" ? "income" : "expense")

export async function dodajOperacje(o: PolaOperacji) {
  return sql.begin(async (tx) => {
    // Przy słabym zasięgu operacja zapisywała się, a odpowiedź ginęła. Admin próbował jeszcze raz i kasa miała ją dwa razy.
    // Rozpoznajemy powtórkę po treści, jak przy doładowaniu depozytu (lib/admin-zawodnicy.ts).
    await tx`select pg_advisory_xact_lock(hashtextextended('operacja', 0))`
    const [powtorka] = await tx`
      select 1 from transactions
      where date = ${o.data} and title = ${o.tytul} and type = ${typDb(o.typ)} and amount = ${o.kwota}
        and category = ${o.kat} and collected_by = ${o.kto} and created_at >= statement_timestamp() - interval '10 minutes'
      limit 1`
    if (powtorka) throw new BladZapisu(409, "Taka operacja jest już zapisana. Jeśli dodajesz kolejną, zmień tytuł.")
    const [w] = await tx<{ id: string }[]>`
      insert into transactions (date, title, type, amount, collected_by, collected_by_player_id, category)
      values (${o.data}, ${o.tytul}, ${typDb(o.typ)}, ${o.kwota}, ${o.kto}, ${o.idKto}, ${o.kat})
      returning id::text`
    return { id: w.id }
  })
}

export async function zmienOperacje(id: string, o: PolaOperacji) {
  const w = await sql`
    update transactions set date = ${o.data}, title = ${o.tytul}, type = ${typDb(o.typ)}, amount = ${o.kwota},
      collected_by = ${o.kto}, collected_by_player_id = ${o.idKto}, category = ${o.kat}
    where id::text = ${id} returning id`
  if (!w.length) throw new BladZapisu(404, "Tej operacji już nie ma.")
}

export async function usunOperacje(id: string) {
  const w = await sql`delete from transactions where id::text = ${id} returning id`
  if (!w.length) throw new BladZapisu(404, "Tej operacji już nie ma.")
}

/**
 * Oznacza składki jednego zawodnika jako zapłacone: jeden mecz albo cały przelew za kilka. `kwota` = suma widziana przez
 * admina; gdy przestała się zgadzać, nic nie zapisujemy. `zgloszenie` = chwila przelewu, który admin potwierdza: zawodnik
 * mógł go cofnąć przy otwartym oknie, a wtedy pieniędzy nie ma. Zwraca, ile od razu wpłynęło do kasy (mecze już rozliczone).
 */
export async function oznaczZaplacone(mecze: string[], idGracza: string, admin: { id: string; nazwa: string }, kwota?: number, zgloszenie?: string) {
  const ids = [...new Set(mecze.map((id) => id.toLowerCase()))].sort() // stała kolejność blokad, jak w lib/admin-mecze.ts
  if (!ids.length || ids.length > MAKS_SKLADEK || !ids.every(czyUuid) || !czyUuid(idGracza)) throw new BladZapisu(400, "Nieprawidłowe dane.")
  return sql.begin(async (tx) => {
    let nazwa = "Zawodnik", wplyw = 0, suma = 0
    for (const id of ids) {
      const w = await oznaczJedna(tx, id, idGracza, admin, zgloszenie)
      nazwa = w.nazwa
      wplyw += w.wplyw
      suma += w.skladka
    }
    if (kwota !== undefined && Math.abs(suma - kwota) >= 0.005) throw new BladZapisu(409, "Kwota wpłaty się zmieniła — odśwież listę.")
    return { nazwa, wplyw: Math.round(wplyw * 100) / 100, ile: ids.length }
  })
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
async function oznaczJedna(tx: postgres.TransactionSql<{}>, idMeczu: string, idGracza: string, admin: { id: string; nazwa: string }, zgloszenie?: string) {
  await zablokujMecz(tx, idMeczu)
  const [m] = await tx<{ rozliczony: boolean; skladka: number; data: string; pojemnosc: number; odwolany: boolean; rozpoczety: boolean }[]>`
    select coalesce(m.is_settled, false) as rozliczony, coalesce(m.price_per_player, 0)::float8 as skladka, to_char(m.date, 'YYYY-MM-DD') as data,
      coalesce(m.capacity, m.max_players, 12)::int as pojemnosc, coalesce(s.name ilike '%odwo%', false) as odwolany,
      (m.date + coalesce(m.time_start, time '00:00')) <= (now() at time zone 'Europe/Warsaw') as rozpoczety
    from matches m left join matches_status s on s.id = m.status_id where m.id::text = ${idMeczu}`
  if (!m) throw new BladZapisu(404, "Tego meczu już nie ma.")
  const ktory = ` (mecz ${dataPl(m.data).slice(0, 5)})`
  // Lista zaległości mogła być otwarta przed zmianą składu, limitu albo odwołaniem — sprawdzamy stan
  // pod blokadą meczu, żeby kasa nie dostała wpływu za kogoś, kto składki już nie jest winien.
  if (m.odwolany) throw new BladZapisu(409, `Mecz jest odwołany${ktory} — odśwież listę.`)
  if (!m.rozpoczety) throw new BladZapisu(409, `Mecz jeszcze się nie rozpoczął${ktory} — wpłatę oznacz w panelu meczu.`)
  if (m.skladka <= 0) throw new BladZapisu(409, `Ten mecz nie ma składki${ktory} — odśwież listę.`)
  const zapisani = await tx<{ player_id: string }[]>`
    select player_id::text from match_registrations where match_id::text = ${idMeczu} order by created_at nulls last, id`
  if (![...new Set(zapisani.map((z) => z.player_id))].slice(0, m.pojemnosc).includes(idGracza)) {
    throw new BladZapisu(409, `Zawodnik nie jest już w składzie tego meczu${ktory} — odśwież listę.`)
  }
  if (zgloszenie && !(await tx`
    select 1 from match_registrations where match_id::text = ${idMeczu} and player_id::text = ${idGracza}
      and (coalesce(is_paid, false) or payment_reported_at::text = ${zgloszenie})`).count) {
    throw new BladZapisu(409, `Zawodnik cofnął albo zmienił zgłoszenie tej wpłaty${ktory} — odśwież listę.`)
  }
  const r = await tx`
    update match_registrations set is_paid = true
    where match_id::text = ${idMeczu} and player_id::text = ${idGracza} and not coalesce(is_paid, false) returning id`
  if (!r.length) throw new BladZapisu(409, `Ta składka jest już opłacona${ktory} — odśwież listę.`)
  const [p] = await tx<{ nazwa: string }[]>`
    select coalesce(nullif(trim(full_name), ''), email, 'Zawodnik') as nazwa from players where id::text = ${idGracza}`
  const nazwa = p?.nazwa ?? "Zawodnik"
  let wplyw = 0
  if (m.rozliczony) {
    wplyw = m.skladka
    await tx`
      insert into transactions (date, title, type, amount, collected_by, collected_by_player_id, category)
      values ((now() at time zone 'Europe/Warsaw')::date, ${"Składka: " + nazwa + " (mecz " + dataPl(m.data) + ")"}, 'income', ${wplyw}, ${admin.nazwa}, ${admin.id}, 'mecz')`
  }
  return { nazwa, wplyw, skladka: m.skladka }
}

/** Push z przypomnieniem do każdego zawodnika z zaległą składką. Zwraca, do ilu osób wysłano i do ilu dotarło. */
export async function przypomnijOZaleglych(): Promise<{ osoby: number; dotarlo: number }> {
  const { zalegle, dzis } = await pobierzDaneFinansowAdmina()
  const doPrzypomnienia = zalegle.filter((u) => u.data < dzis)
  if (!doPrzypomnienia.length) return { osoby: 0, dotarlo: 0 }
  const zgloszone = new Set<string>()
  if (await czyJestZgloszenie()) {
    const wiersze = await sql<{ m: string; p: string }[]>`
      select match_id::text as m, player_id::text as p from match_registrations
      where payment_reported_at is not null and match_id = any(${[...new Set(doPrzypomnienia.map((u) => u.idMeczu))]}::uuid[])`
    for (const w of wiersze) zgloszone.add(w.m + ":" + w.p)
  }
  const wgGracza = new Map<string, { kwota: number; daty: string[] }>()
  for (const u of doPrzypomnienia) {
    if (zgloszone.has(u.idMeczu + ":" + u.idGracza)) continue
    const g = wgGracza.get(u.idGracza) ?? { kwota: 0, daty: [] }
    g.kwota += u.kwota
    g.daty.push(dataPl(u.data).slice(0, 5))
    wgGracza.set(u.idGracza, g)
  }
  let dotarlo = 0
  for (const [id, g] of wgGracza) {
    const zl = g.kwota.toLocaleString("pl-PL", { minimumFractionDigits: Number.isInteger(g.kwota) ? 0 : 2, maximumFractionDigits: 2 }) + " zł"
    const mecze = g.daty.length === 1 ? `za mecz ${g.daty[0]}` : `za ${g.daty.length} ${odmiana(g.daty.length, "mecz", "mecze", "meczów")} (${g.daty.join(", ")})`
    const { sent } = await sendPushToAll({
      title: "Zaległa składka",
      body: `Masz do zapłaty ${zl} ${mecze}. Szczegóły i dane do wpłaty w Finansach.`,
      url: "/finanse",
      onlyPlayerIds: [id],
      rodzaj: "przypomnienia",
    })
    if (sent > 0) dotarlo++
  }
  return { osoby: wgGracza.size, dotarlo }
}
