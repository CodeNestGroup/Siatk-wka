/**
 * Formatowanie meczów w nowym wyglądzie — wspólne dla pulpitu i szczegółów meczu
 *
 * Co to jest: polskie nazwy dni i miesięcy (z prototypu), daty RRRR-MM-DD liczone bez stref
 * (południe, żeby zmiana czasu nie przesuwała dnia), tytuł „Mecz piątkowy”, link do map,
 * kwoty w zł, plik .ics do kalendarza i treść wiadomości ze składem do WhatsAppa.
 * Eksportuje: MON, MONG, WD, WDS, ADJ, pad2, dzienTyg, addDays, addM, fmtD, dzisWarszawa,
 * tytulMeczu, godziny, krotkieMiejsce, mapy, zl, plikIcs, tekstSkladu.
 * Używany przez: app/pulpit/pulpit-ekran.tsx, components/vm/szczegoly-meczu.tsx.
 * Uwagi: tylko po stronie przeglądarki (plikIcs tworzy link do pobrania).
 */
import type { MeczPulpitu } from "@/lib/mecze"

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
export const dzisWarszawa = (ms: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date(ms))
export const tytulMeczu = (m: MeczPulpitu) => m.tytul || "Mecz " + ADJ[dzienTyg(m.data)]
export const godziny = (m: MeczPulpitu) => (m.start ? m.start + (m.koniec ? "–" + m.koniec : "") : "")
// Jak w prototypie: w karcie krótko „Hala ESCO”, pełna nazwa w podpowiedzi i w linku do map.
export const krotkieMiejsce = (s: string) => (/esco/i.test(s) ? "Hala ESCO" : s.replace(/^Hala Sportowa /, "Hala "))
export const mapy = (s: string) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s)
export const zl = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","))

export function plikIcs(m: MeczPulpitu) {
  const start = new Date(m.poczatekIso)
  const czas = m.start && m.koniec ? (Number(m.koniec.slice(0, 2)) * 60 + Number(m.koniec.slice(3))) - (Number(m.start.slice(0, 2)) * 60 + Number(m.start.slice(3))) : 120
  const koniec = new Date(start.getTime() + (czas > 0 ? czas : 120) * 60000)
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => "\\" + c)
  const tresc = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ESCO VolleyManager//PL", "BEGIN:VEVENT",
    `UID:${m.id}@volleymanager`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(koniec)}`,
    `SUMMARY:${esc(tytulMeczu(m))}`, `LOCATION:${esc(m.miejsce)}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n")
  const url = URL.createObjectURL(new Blob([tresc], { type: "text/calendar;charset=utf-8" }))
  const a = document.createElement("a")
  a.href = url
  a.download = `mecz-${m.data}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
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
