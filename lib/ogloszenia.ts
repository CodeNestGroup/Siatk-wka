/**
 * Ogłoszenia — logika serwerowa nowej wersji appki
 *
 * Co to jest: tablica ogłoszeń z perspektywy zalogowanego zawodnika: ogłoszenia z kategorią,
 * autorem, komentarzami i stanem „nowe”, mecze powiązane z ogłoszeniami (blok „Zapisy”),
 * dodawanie, edycja i usuwanie własnego komentarza oraz oznaczanie ogłoszenia jako przeczytanego.
 * Eksportuje: typy Ogloszenie/Komentarz/Ogloszenia/KodKategorii, pobierzOgloszenia(idGracza),
 * pobierzKomentarze(idOgloszenia), dodajKomentarz(...), edytujKomentarz(...), usunKomentarz(...), oznaczPrzeczytane(...),
 * liczbaNowychOgloszen(idGracza), kodKategorii(nazwa), MAKS_KOMENTARZ.
 * Używany przez: app/ogloszenia/page.tsx, app/api/ogloszenia/[id]/*, strony nowej appki (licznik przy zakładce).
 * Uwagi:
 * - „Przeczytane” to ten sam stan co dzwonek starej appki: notification_reads z kluczem
 *   `announcement-<id>`, więc przeczytanie w jednej wersji gasi kropkę w drugiej.
 * - „Nowe” = nieprzeczytane i nie starsze niż DNI_NOWOSCI — inaczej nowy zawodnik zobaczyłby
 *   całe archiwum jako nowe (stara appka miała przez to „+40” po zalogowaniu).
 * - Kategorie są w tabeli announcements_category (po nazwie mapujemy je na kolory z prototypu);
 *   nieznana kategoria dostaje wygląd „Ogólne”, ale zachowuje swoją nazwę.
 * - Ankiet z prototypu nie ma — baza nie ma na nie tabel; dojdą razem z panelem admina.
 * - Edycja komentarza: tylko własnego (warunek author_id w samym zapytaniu). Usunąć może autor albo admin
 *   (moderacja); admin nie edytuje cudzych, żeby nie wkładać zawodnikom słów w usta. Bez znacznika
 *   „edytowano”, bo announcement_comments nie ma kolumny updated_at.
 */
import { sql } from "@/lib/db"
import { BladZapisu, pobierzMeczePulpitu, type MeczPulpitu } from "@/lib/mecze"

export const MAKS_KOMENTARZ = 1000
const DNI_NOWOSCI = 30

export type KodKategorii = "imp" | "gen" | "cancel" | "inv"

export type Komentarz = { id: string; autor: string; ja: boolean; tresc: string; kiedy: string /* ISO */ }

export type Ogloszenie = {
  id: string
  tytul: string
  tresc: string
  kategoria: { id: number | null; kod: KodKategorii; nazwa: string }
  przypiete: boolean
  autor: string
  autorJa: boolean
  kiedy: string // ISO
  nowe: boolean
  idMeczu: string | null
  komentarze: Komentarz[]
}

export type Ogloszenia = {
  ogloszenia: Ogloszenie[] // przypięte najpierw, potem od najnowszego
  kategorie: { id: number; kod: KodKategorii; nazwa: string }[]
  mecze: MeczPulpitu[] // tylko mecze powiązane z ogłoszeniami
}

// Nazwy z bazy → kod koloru/etykiety z prototypu.
export function kodKategorii(nazwa: string | null): KodKategorii {
  const n = (nazwa ?? "").toLowerCase()
  if (n.includes("ważne") || n.includes("wazne")) return "imp"
  if (n.includes("odwoł") || n.includes("odwol")) return "cancel"
  if (n.includes("zaprosz")) return "inv"
  return "gen"
}

const klucz = (id: string) => `announcement-${id}`

type WierszKomentarza = { id: string; announcement_id: string; author_id: string; autor: string | null; content: string; kiedy: string }

async function komentarzeDla(idOgloszen: string[], idGracza: string): Promise<Map<string, Komentarz[]>> {
  const wg = new Map<string, Komentarz[]>()
  if (idOgloszen.length === 0) return wg
  const wiersze = await sql<WierszKomentarza[]>`
    select c.id, c.announcement_id, c.author_id, p.full_name as autor, c.content,
      to_char(c.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as kiedy
    from announcement_comments c
    left join players p on p.id = c.author_id
    where c.announcement_id = any(${idOgloszen}::uuid[])
    order by c.created_at, c.id
  `
  for (const w of wiersze) {
    const lista = wg.get(w.announcement_id) ?? []
    lista.push({ id: w.id, autor: w.autor?.trim() || "Zawodnik", ja: w.author_id === idGracza, tresc: w.content, kiedy: w.kiedy })
    wg.set(w.announcement_id, lista)
  }
  return wg
}

type WierszOgloszenia = {
  id: string; title: string | null; content: string | null; category_id: number | null; kategoria: string | null
  is_pinned: boolean; author_id: string | null; autor: string | null; kiedy: string; match_id: string | null; nowe: boolean
}

// Odwołanie przypina ogłoszenie samo. Po dniu meczu przestaje być ważne, więc schodzi z góry listy bez udziału admina.
export async function pobierzOgloszenia(idGracza: string): Promise<Ogloszenia> {
  const wiersze = await sql<WierszOgloszenia[]>`
    select a.id, a.title, a.content, a.category_id, c.name as kategoria, coalesce(a.is_pinned, false) and not exists (select 1 from matches m join matches_status s on s.id = m.status_id
        where m.id = a.match_id and s.name ilike '%odwo%' and m.date < (now() at time zone 'Europe/Warsaw')::date) as is_pinned,
      a.author_id, p.full_name as autor, a.match_id,
      to_char(a.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as kiedy,
      (a.created_at > now() - make_interval(days => ${DNI_NOWOSCI})
        and not exists (select 1 from notification_reads r where r.player_id = ${idGracza} and r.item_key = 'announcement-' || a.id::text)) as nowe
    from announcements a
    left join announcements_category c on c.id = a.category_id
    left join players p on p.id = a.author_id
    order by is_pinned desc, a.created_at desc
  `
  const kategorie = await sql<{ id: number; name: string }[]>`select id, name from announcements_category order by id`
  const komentarze = await komentarzeDla(wiersze.map((w) => w.id), idGracza)

  // Blok „Zapisy” potrzebuje meczu w tym samym kształcie co pulpit (skład, rezerwa, mój zapis).
  const idMeczow = new Set(wiersze.map((w) => w.match_id).filter((x): x is string => !!x))
  const mecze = await pobierzMeczePulpitu(idGracza, [...idMeczow])

  return {
    ogloszenia: wiersze.map((w) => ({
      id: w.id,
      tytul: w.title?.trim() || "Ogłoszenie",
      tresc: w.content ?? "",
      kategoria: { id: w.category_id, kod: kodKategorii(w.kategoria), nazwa: w.kategoria?.trim() || "Ogólne" },
      przypiete: w.is_pinned,
      autor: w.autor?.trim() || "Administrator",
      autorJa: w.author_id === idGracza,
      kiedy: w.kiedy,
      nowe: w.nowe,
      idMeczu: w.match_id,
      komentarze: komentarze.get(w.id) ?? [],
    })),
    kategorie: kategorie.map((k) => ({ id: k.id, kod: kodKategorii(k.name), nazwa: k.name.trim() })),
    mecze,
  }
}

export async function pobierzKomentarze(idOgloszenia: string, idGracza: string): Promise<Komentarz[]> {
  return (await komentarzeDla([idOgloszenia], idGracza)).get(idOgloszenia) ?? []
}

async function sprawdzOgloszenie(idOgloszenia: string) {
  const [a] = await sql<{ id: string }[]>`select id from announcements where id = ${idOgloszenia}`
  if (!a) throw new BladZapisu(404, "Nie ma takiego ogłoszenia.")
}

function sprawdzTresc(tresc: string) {
  const t = tresc.trim()
  if (!t) throw new BladZapisu(400, "Komentarz jest pusty.")
  if (t.length > MAKS_KOMENTARZ) throw new BladZapisu(400, `Komentarz może mieć najwyżej ${MAKS_KOMENTARZ} znaków.`)
  return t
}

const BRAK_KOMENTARZA = "Nie ma takiego komentarza albo nie jest Twój."

/** Zmienia treść komentarza — tylko autorowi (inny zawodnik dostaje 404, jak przy braku komentarza). */
export async function edytujKomentarz(idOgloszenia: string, idKomentarza: string, idGracza: string, tresc: string) {
  const t = sprawdzTresc(tresc)
  const wynik = await sql`
    update announcement_comments set content = ${t}
    where id = ${idKomentarza} and announcement_id = ${idOgloszenia} and author_id = ${idGracza}
  `
  if (wynik.count === 0) throw new BladZapisu(404, BRAK_KOMENTARZA)
}

/** Usuwa komentarz — autorowi albo adminowi (`admin` bierze się z sesji, nie z żądania). */
export async function usunKomentarz(idOgloszenia: string, idKomentarza: string, idGracza: string, admin = false) {
  const wynik = await sql`
    delete from announcement_comments
    where id = ${idKomentarza} and announcement_id = ${idOgloszenia} and ${admin ? sql`true` : sql`author_id = ${idGracza}`}
  `
  if (wynik.count === 0) throw new BladZapisu(404, BRAK_KOMENTARZA)
}

export async function dodajKomentarz(idOgloszenia: string, idGracza: string, tresc: string) {
  const t = sprawdzTresc(tresc)
  await sprawdzOgloszenie(idOgloszenia)
  // Druga próba po zgubionej odpowiedzi nie dodaje tego samego komentarza jeszcze raz.
  await sql`
    insert into announcement_comments (announcement_id, author_id, content)
    select ${idOgloszenia}::uuid, ${idGracza}::uuid, ${t}::text
    where not exists (
      select 1 from announcement_comments
      where announcement_id = ${idOgloszenia} and author_id = ${idGracza} and content = ${t} and created_at >= now() - interval '10 minutes'
    )`
}

export async function oznaczPrzeczytane(idOgloszenia: string, idGracza: string) {
  await sprawdzOgloszenie(idOgloszenia)
  await sql`
    insert into notification_reads (player_id, item_key) values (${idGracza}, ${klucz(idOgloszenia)})
    on conflict (player_id, item_key) do nothing
  `
}

/** Liczba nowych ogłoszeń do plakietki przy zakładce „Ogłoszenia”. */
export async function liczbaNowychOgloszen(idGracza: string): Promise<number> {
  const [w] = await sql<{ n: number }[]>`
    select count(*)::int as n from announcements a
    where a.created_at > now() - make_interval(days => ${DNI_NOWOSCI})
      and not exists (select 1 from notification_reads r where r.player_id = ${idGracza} and r.item_key = 'announcement-' || a.id::text)
  `
  return w?.n ?? 0
}
