/**
 * Formatowanie meczów w nowym wyglądzie — wspólne dla pulpitu i szczegółów meczu
 *
 * Co to jest: polskie nazwy dni i miesięcy (z prototypu), daty RRRR-MM-DD liczone bez stref
 * (południe, żeby zmiana czasu nie przesuwała dnia), tytuł „Mecz piątkowy”, link do map,
 * kwoty w zł, dodawanie do kalendarza (Apple / Google) i treść wiadomości ze składem do WhatsAppa.
 * Eksportuje: GODZ_WYPISU, koniecWypisu, infoAwansPoTerminie, stanZapisu, MON, MONG, WD, WDS, ADJ, pad2, dzienTyg, addDays, addM, fmtD, dzisWarszawa,
 * tytulMeczu, godziny, krotkieMiejsce, opisZgloszenia, mapy, zl, doKalendarza, tekstSkladu.
 * Używany przez: app/pulpit/pulpit-ekran.tsx, components/vm/szczegoly-meczu.tsx.
 * Uwagi: doKalendarza działa tylko w przeglądarce (czyta navigator.userAgent).
 */
import type { MeczPulpitu } from "@/lib/mecze"

import { GODZ_WYPISU } from "@/lib/wypisy"

export { GODZ_WYPISU }

/** Godzina końca wypisów w strefie meczu, według terminu wyliczonego przez bazę. */
export function koniecWypisu(wypisDoMs: number) {
  return new Date(wypisDoMs)
    .toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" })
}

/** Zamknięcie wypisów blokuje tylko wypis ze składu — nigdy zapisu ani wypisu z rezerwy. */
/** Rezerwa awansuje automatycznie także po terminie wypisów — wtedy nie da się już wypisać (decyzja Mateusza: zostaje, ale z informacją). */
export const infoAwansPoTerminie = (skladka: number) => `Awans z rezerwy mniej niż ${GODZ_WYPISU} godz. przed meczem oznacza grę${skladka > 0 ? " i składkę" : ""} bez możliwości wypisu.`

export function stanZapisu(m: MeczPulpitu) {
  const blokada = m.moj === "sklad" && m.wypisZamkniety
  const tekst = blokada ? "Wypisy zamknięte" : m.moj ? "Wypisz się" : m.sklad.length >= m.pojemnosc ? "Zapisz się na rezerwę" : "Zapisz się"
  return { blokada, tekst }
}

export const MON = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"]
export const MONG = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"]
export const WD = ["Niedziela", "Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota"]
export const WDS = ["nd", "pn", "wt", "śr", "czw", "pt", "sob"]
export const ADJ = ["niedzielny", "poniedziałkowy", "wtorkowy", "środowy", "czwartkowy", "piątkowy", "sobotni"]

export const pad2 = (n: number) => String(n).padStart(2, "0")
export const dzienTyg = (iso: string) => new Date(iso + "T12:00:00").getDay()
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00")
  d.setDate(d.getDate() + n)
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate())
}
export const addM = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00")
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate())
}
export const fmtD = (iso: string) => {
  const d = new Date(iso + "T12:00:00")
  return d.getDate() + "." + pad2(d.getMonth() + 1)
}
/** „12.03”, a gdy to inny rok niż `dzis` (data z serwera): „12.03.2025” */
export const fmtDR = (iso: string, dzis: string) => fmtD(iso) + (iso.slice(0, 4) === dzis.slice(0, 4) ? "" : "." + iso.slice(0, 4))
export const dzisWarszawa = (ms = Date.now()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date(ms))
export const tytulMeczu = (m: MeczPulpitu) => m.tytul || "Mecz " + ADJ[dzienTyg(m.data)]
export const godziny = (m: MeczPulpitu) => (m.start ? m.start + (m.koniec ? "–" + m.koniec : "") : "")
// Jak w prototypie: w karcie krótko „Hala ESCO”, pełna nazwa w podpowiedzi i w linku do map.
const SPOSOB_WPLATY: Record<string, string> = { blik: "BLIK", przelew: "przelew", gotowka: "gotówka" }
/** „BLIK, 20.12” — jak i kiedy zawodnik zgłosił wpłatę. */
export const opisZgloszenia = (z: { sposob: string | null; kiedy: string }) => [SPOSOB_WPLATY[z.sposob ?? ""], fmtD(z.kiedy)].filter(Boolean).join(", ")
export const krotkieMiejsce = (s: string) => (/esco/i.test(s) ? "Hala ESCO" : s.replace(/^Hala Sportowa /, "Hala "))
export const mapy = (s: string) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s)
export const zl = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","))
/** „25 zł”, „12,50 zł” */
export const zlote = (n: number) => zl(n) + " zł"
/** Kwota z odstępami i znakiem, do finansów: „1 250 zł”, „−80 zł”. */
export const kwota = (n: number) => (n < 0 ? "−" : "") + Math.abs(n).toLocaleString("pl-PL", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }) + " zł"
/** „24 grudnia 2026” */
export const dfull = (iso: string) => { const d = new Date(iso + "T12:00:00"); return d.getDate() + " " + MONG[d.getMonth()] + " " + d.getFullYear() }

/**
 * „Do kalendarza” zależnie od urządzenia: iPhone/iPad/Mac → plik .ics z serwera (Safari od razu
 * pokazuje „Dodaj do kalendarza” systemowego), reszta (Android, Windows, Linux) → formularz
 * nowego wydarzenia w Kalendarzu Google (na Androidzie otwiera appkę, jeśli jest).
 * Wcześniej wszędzie pobierał się plik .ics, z którym na Windowsie/Androidzie nic się nie działo.
 * Plik dla Apple idzie z /api/kalendarz, a nie z blob: — w appce z ekranu głównego iOS
 * pobieranie blobów nie działa.
 */
export function doKalendarza(m: MeczPulpitu) {
  const start = new Date(m.poczatekIso)
  const czas = m.start && m.koniec ? (Number(m.koniec.slice(0, 2)) * 60 + Number(m.koniec.slice(3))) - (Number(m.start.slice(0, 2)) * 60 + Number(m.start.slice(3))) : 120
  const koniec = new Date(start.getTime() + (czas > 0 ? czas : 120) * 60000)
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
  const ua = navigator.userAgent
  const apple = /iPhone|iPad|iPod|Macintosh/.test(ua)
  if (apple) {
    const q = new URLSearchParams({ id: m.id, t: tytulMeczu(m), s: f(start), e: f(koniec), l: m.miejsce })
    window.location.href = "/api/kalendarz?" + q.toString()
    return
  }
  const q = new URLSearchParams({ action: "TEMPLATE", text: tytulMeczu(m), dates: `${f(start)}/${f(koniec)}`, location: m.miejsce })
  window.open("https://calendar.google.com/calendar/render?" + q.toString(), "_blank", "noopener,noreferrer")
}

/** Treść wiadomości ze składem (do udostępnienia w WhatsAppie). */
export function tekstSkladu(m: MeczPulpitu) {
  const d = new Date(m.data + "T12:00:00")
  const linie = [
    `🏐 ${tytulMeczu(m)} — ${WD[d.getDay()]} ${fmtD(m.data)}${godziny(m) ? ", " + godziny(m) : ""}`,
    `📍 ${m.miejsce}`,
    "",
    `Skład (${m.sklad.length}/${m.pojemnosc}):`,
    ...Array.from({ length: m.pojemnosc }, (_, k) => `${k + 1}. ${m.sklad[k]?.nazwa ?? "— wolne —"}`),
  ]
  if (m.rezerwa.length) linie.push("", "Rezerwa:", ...m.rezerwa.map((z, j) => `R${j + 1}. ${z.nazwa}`))
  return linie.join("\n")
}
