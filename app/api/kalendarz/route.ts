/**
 * GET /api/kalendarz — plik .ics z jednym meczem (dla iPhone'a, iPada i Maca)
 *
 * Co to jest: zwraca wydarzenie kalendarza jako text/calendar, „inline”, więc Safari od razu
 * pokazuje systemowe „Dodaj do kalendarza”. Parametry: id, t (tytuł), s i e (początek/koniec
 * w formacie 20261211T180000Z), l (miejsce).
 * Używany przez: doKalendarza() w components/vm/mecz-format.ts.
 * Uwagi:
 * - Tylko dla zalogowanych — bez tego każdy mógłby robić z naszej domeny dowolne zaproszenia.
 * - Teksty skracamy i escapujemy (\ ; , i znaki nowej linii), żeby nie dało się wstrzyknąć pól ICS.
 * - Blob z przeglądarki nie działa w appce z ekranu głównego iOS, dlatego plik idzie z serwera.
 */
import { NextResponse, type NextRequest } from "next/server"
import { pobierzZalogowanego } from "@/lib/sesja"

export const dynamic = "force-dynamic"

const DATA = /^\d{8}T\d{6}Z$/
const tekst = (s: string | null, max: number) =>
  (s ?? "").slice(0, max).replace(/[\r\n]+/g, " ").replace(/[\\;,]/g, (c) => "\\" + c)

export async function GET(req: NextRequest) {
  try {
    if (!(await pobierzZalogowanego())) return NextResponse.json({ blad: "Zaloguj się." }, { status: 401 })
    const p = req.nextUrl.searchParams
    const s = p.get("s") ?? ""
    const e = p.get("e") ?? ""
    const id = (p.get("id") ?? "").replace(/[^\w-]/g, "").slice(0, 64)
    if (!DATA.test(s) || !DATA.test(e) || !id) return NextResponse.json({ blad: "Złe dane wydarzenia." }, { status: 400 })
    const teraz = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ESCO VolleyManager//PL", "BEGIN:VEVENT",
      `UID:${id}@volleymanager`, `DTSTAMP:${teraz}`, `DTSTART:${s}`, `DTEND:${e}`,
      `SUMMARY:${tekst(p.get("t"), 120) || "Mecz"}`, `LOCATION:${tekst(p.get("l"), 200)}`, "END:VEVENT", "END:VCALENDAR", "",
    ].join("\r\n")
    return new NextResponse(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `inline; filename="mecz-${s.slice(0, 8)}.ics"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (err) {
    console.error("[kalendarz]", err instanceof Error ? err.message : err)
    return NextResponse.json({ blad: "Błąd serwera." }, { status: 500 })
  }
}
