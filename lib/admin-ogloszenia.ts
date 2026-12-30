/**
 * Ogłoszenia w panelu admina — logika serwerowa nowej wersji appki
 *
 * Co to jest: dane ekranu /admin/ogloszenia (wszystkie ogłoszenia z kategorią, powiązanym meczem
 * i komentarzami, lista kategorii, mecze do powiązania) oraz zapis, edycja i usuwanie ogłoszeń.
 * Eksportuje: typy OgloszenieAdmina/MeczDoOgloszenia/DaneOgloszenAdmina/PolaOgloszenia,
 * pobierzDaneOgloszenAdmina(), sprawdzPola(body), dodajOgloszenie(...), zmienOgloszenie(...),
 * usunOgloszenie(id), MAKS_TYTUL, MAKS_TRESC.
 * Używany przez: app/admin/ogloszenia/page.tsx, app/api/admin/ogloszenia/**.
 * Uwagi:
 * - Przypięte może być tylko jedno ogłoszenie (decyzja Mateusza, jak w prototypie): przypięcie
 *   odpina pozostałe w tej samej transakcji.
 * - Push idzie tylko, gdy admin zostawi włączony przełącznik; do wszystkich poza autorem,
 *   po zapisie i bez czekania na wynik (błąd wysyłki nie cofa ogłoszenia).
 * - Usunięcie: komentarze kasuje FK (on delete cascade), stan „przeczytane” sprzątamy sami.
 * - Mecze do powiązania: nadchodzące + już powiązane z jakimś ogłoszeniem (żeby edycja starego
 *   ogłoszenia pokazała jego mecz). Zapytania po kolei — Promise.all zawiesza pooler.
 */
import { sql } from "@/lib/db"
import { BladZapisu } from "@/lib/mecze"
import { kodKategorii, type KodKategorii } from "@/lib/ogloszenia"
import { after } from "next/server"
import { sendPushToAll } from "@/lib/push-server"

export const MAKS_TYTUL = 200
export const MAKS_TRESC = 5000

export type OgloszenieAdmina = {
  id: string
  tytul: string
  tresc: string
  idKategorii: number | null
  kod: KodKategorii
  przypiete: boolean
  kiedy: string // ISO
  idMeczu: string | null
  komentarze: { id: string; autor: string; tresc: string; kiedy: string }[]
}

export type MeczDoOgloszenia = {
  id: string; data: string; start: string; koniec: string; miejsce: string; tytul: string | null
  odwolany: boolean; nadchodzacy: boolean
}

export type DaneOgloszenAdmina = {
  ogloszenia: OgloszenieAdmina[] // od najnowszego
  kategorie: { id: number; kod: KodKategorii; nazwa: string }[]
  mecze: MeczDoOgloszenia[] // od najwcześniejszego
}

export type PolaOgloszenia = { tytul: string; tresc: string; idKategorii: number; idMeczu: string | null; przypiete: boolean; push: boolean }

export async function pobierzDaneOgloszenAdmina(): Promise<DaneOgloszenAdmina> {
  const wiersze = await sql<{ id: string; title: string | null; content: string | null; category_id: number | null; kategoria: string | null; is_pinned: boolean; kiedy: string; match_id: string | null }[]>`
    select a.id, a.title, a.content, a.category_id, c.name as kategoria, coalesce(a.is_pinned, false) and not exists (select 1 from matches m join matches_status s on s.id = m.status_id
        where m.id = a.match_id and s.name ilike '%odwo%' and m.date < (now() at time zone 'Europe/Warsaw')::date) as is_pinned, a.match_id,
      to_char(a.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as kiedy
    from announcements a left join announcements_category c on c.id = a.category_id
    order by a.created_at desc`
  const komentarze = await sql<{ id: string; announcement_id: string; autor: string | null; content: string; kiedy: string }[]>`
    select c.id, c.announcement_id, p.full_name as autor, c.content,
      to_char(c.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as kiedy
    from announcement_comments c left join players p on p.id = c.author_id
    order by c.created_at, c.id`
  const kategorie = await sql<{ id: number; name: string }[]>`select id, name from announcements_category order by id`
  const mecze = await sql<{ id: string; data: string; start: string; koniec: string; miejsce: string; tytul: string | null; odwolany: boolean; nadchodzacy: boolean }[]>`
    select m.id, to_char(m.date, 'YYYY-MM-DD') as data,
      coalesce(to_char(m.time_start, 'HH24:MI'), '19:00') as start, coalesce(to_char(m.time_end, 'HH24:MI'), '21:00') as koniec,
      coalesce(nullif(trim(m.location), ''), 'Hala ESCO') as miejsce, nullif(trim(m.title), '') as tytul,
      coalesce(s.name ilike '%odwo%', false) as odwolany,
      m.date >= (now() at time zone 'Europe/Warsaw')::date as nadchodzacy
    from matches m left join matches_status s on s.id = m.status_id
    where m.date >= (now() at time zone 'Europe/Warsaw')::date
      or m.id in (select match_id from announcements where match_id is not null)
    order by m.date, m.time_start nulls last`

  const wg = new Map<string, OgloszenieAdmina["komentarze"]>()
  for (const k of komentarze) {
    const l = wg.get(k.announcement_id) ?? []
    l.push({ id: k.id, autor: k.autor?.trim() || "Zawodnik", tresc: k.content, kiedy: k.kiedy })
    wg.set(k.announcement_id, l)
  }
  return {
    ogloszenia: wiersze.map((w) => ({
      id: w.id, tytul: w.title?.trim() || "Ogłoszenie", tresc: w.content ?? "", idKategorii: w.category_id, kod: kodKategorii(w.kategoria),
      przypiete: w.is_pinned, kiedy: w.kiedy, idMeczu: w.match_id, komentarze: wg.get(w.id) ?? [],
    })),
    kategorie: kategorie.map((k) => ({ id: k.id, kod: kodKategorii(k.name), nazwa: k.name.trim() })),
    mecze,
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function sprawdzPola(body: Record<string, unknown>): Promise<PolaOgloszenia> {
  const tytul = String(body.tytul ?? "").trim(), tresc = String(body.tresc ?? "").trim()
  if (!tytul) throw new BladZapisu(400, "Wpisz tytuł ogłoszenia.")
  if (tytul.length > MAKS_TYTUL) throw new BladZapisu(400, `Tytuł może mieć najwyżej ${MAKS_TYTUL} znaków.`)
  if (!tresc) throw new BladZapisu(400, "Wpisz treść ogłoszenia.")
  if (tresc.length > MAKS_TRESC) throw new BladZapisu(400, `Treść może mieć najwyżej ${MAKS_TRESC} znaków.`)
  const idKategorii = Number(body.idKategorii)
  const [k] = Number.isInteger(idKategorii) ? await sql`select 1 from announcements_category where id = ${idKategorii}` : []
  if (!k) throw new BladZapisu(400, "Wybierz kategorię ogłoszenia.")
  const idMeczu = body.idMeczu ? String(body.idMeczu) : null
  if (idMeczu) {
    const [m] = UUID.test(idMeczu) ? await sql`select 1 from matches where id = ${idMeczu}` : []
    if (!m) throw new BladZapisu(400, "Nie ma takiego meczu.")
  }
  return { tytul, tresc, idKategorii, idMeczu, przypiete: body.przypiete === true, push: body.push === true }
}

function wyslijPush(p: PolaOgloszenia, nowe: boolean, idAutora: string) {
  if (!p.push) return
  // after(): niedoczekany promise mógł zginąć po odpowiedzi; rodzaj — szanuje wyłączone „Nowe ogłoszenia”.
  after(() =>
    sendPushToAll({ title: nowe ? "Nowe ogłoszenie" : "Zmienione ogłoszenie", body: p.tytul, url: "/ogloszenia", excludePlayerId: idAutora, rodzaj: "ogloszenia" })
      .catch((e) => console.error("[admin-ogloszenia/push]", e instanceof Error ? e.message : e)),
  )
}

export async function dodajOgloszenie(p: PolaOgloszenia, idAutora: string): Promise<{ id: string }> {
  const { id, nowe } = await sql.begin(async (tx) => {
    // Gdy odpowiedź zginęła przy słabym zasięgu, druga próba oddaje pierwsze ogłoszenie. Wcześniej publikowała je
    // jeszcze raz i cała grupa dostawała drugie powiadomienie.
    await tx`select pg_advisory_xact_lock(hashtextextended('ogloszenie', 0))`
    const [jest] = await tx<{ id: string }[]>`
      select id from announcements
      where author_id = ${idAutora} and title = ${p.tytul} and content = ${p.tresc} and category_id = ${p.idKategorii}
        and match_id is not distinct from ${p.idMeczu}::uuid and is_pinned = ${p.przypiete}
        and created_at >= statement_timestamp() - interval '10 minutes'
      limit 1`
    if (jest) return { id: jest.id, nowe: false }
    if (p.przypiete) await tx`update announcements set is_pinned = false where is_pinned`
    const [w] = await tx<{ id: string }[]>`
      insert into announcements (title, content, category_id, match_id, is_pinned, author_id)
      values (${p.tytul}, ${p.tresc}, ${p.idKategorii}, ${p.idMeczu}, ${p.przypiete}, ${idAutora}) returning id`
    return { id: w.id, nowe: true }
  })
  if (nowe) wyslijPush(p, true, idAutora)
  return { id }
}

async function sprawdzIstnieje(id: string) {
  const [a] = UUID.test(id) ? await sql`select 1 from announcements where id = ${id}` : []
  if (!a) throw new BladZapisu(404, "Nie ma takiego ogłoszenia. Mogło zostać usunięte.")
}

export async function zmienOgloszenie(id: string, p: PolaOgloszenia, idAdmina: string) {
  await sprawdzIstnieje(id)
  await sql.begin(async (tx) => {
    if (p.przypiete) await tx`update announcements set is_pinned = false where is_pinned and id <> ${id}`
    await tx`
      update announcements set title = ${p.tytul}, content = ${p.tresc}, category_id = ${p.idKategorii},
        match_id = ${p.idMeczu}, is_pinned = ${p.przypiete}
      where id = ${id}`
  })
  wyslijPush(p, false, idAdmina)
}

export async function usunOgloszenie(id: string) {
  await sprawdzIstnieje(id)
  await sql.begin(async (tx) => {
    await tx`delete from notification_reads where item_key = ${"announcement-" + id}`
    await tx`delete from announcements where id = ${id}`
  })
}
