/**
 * GET /api/kalendarz/mecze/<id>.<podpis>.ics — kalendarz meczów jednego zawodnika (subskrypcja)
 *
 * Co to jest: adres, który aplikacja kalendarza w telefonie odpytuje co jakiś czas.
 * Robi: 200 text/calendar (pusty, gdy subskrypcja wyłączona albo konto nieaktywne) | 404 zły link | 500.
 * Używany przez: Kalendarz na iPhonie/Macu i Kalendarz Google, po dodaniu linku z Ustawień.
 * Uwagi: bez sesji — chroni go podpis w adresie (lib/kalendarz-meczow.ts). Nie logujemy adresu, bo sam daje dostęp.
 */
import { NextResponse, type NextRequest } from "next/server"
import { kalendarzZTokenu } from "@/lib/kalendarz-meczow"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const tresc = await kalendarzZTokenu((await params).token, req.nextUrl.origin)
    if (tresc === null) return new NextResponse("Nie ma takiego kalendarza.", { status: 404, headers: { "Cache-Control": "no-store" } })
    return new NextResponse(tresc, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="mecze.ics"',
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex",
      },
    })
  } catch (e) {
    console.error("[kalendarz/mecze]", e instanceof Error ? e.message : e)
    return new NextResponse("Błąd serwera.", { status: 500, headers: { "Cache-Control": "no-store" } })
  }
}
