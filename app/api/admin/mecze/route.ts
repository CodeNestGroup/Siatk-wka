/**
 * POST /api/admin/mecze — nowe mecze z kreatora (ekran Mecze admina)
 *
 * Co to jest: body { tytul, daty[], start, koniec, hala, skladka, pojemnosc, osoby[] } — jeden mecz
 * na każdy termin, z tym samym składem (kolejność osób = kolejność zapisów).
 * Robi: 200 { ids, dane } | 400 złe dane | 401/403 | 500.
 * Używany przez: app/admin/mecze/kreator-meczu.tsx (przez mecze-admina-ekran.tsx).
 * Uwagi: sezon, depozyty i powiadomienia — lib/admin-mecze.ts (dodajMecze).
 */
import { dodajMecze, sprawdzNowy } from "@/lib/admin-mecze"
import { obsluzAdmina } from "./wspolne"

export async function POST(req: Request) {
  return obsluzAdmina(req, "dodaj", async (ja, body) => {
    const ids = await dodajMecze(sprawdzNowy(body), ja.id)
    return { ids }
  })
}
