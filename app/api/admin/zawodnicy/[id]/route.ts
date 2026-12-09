/**
 * /api/admin/zawodnicy/[id] — karta zawodnika w panelu admina
 *
 * Co to jest: GET → { historia } (mecze bieżącego sezonu: w składzie / rezerwa / nieobecny);
 * POST body { akcja, ... } → zmiana konta i świeże dane ekranu:
 *   zatwierdz | odrzuc (konto oczekujące), aktywuj | dezaktywuj, doladuj { kwota }, wyplac { kwota },
 *   haslo (reset, zwraca { haslo }), zapisz { nazwa, email, telefon, rola, kolejka },
 *   usun (anonimizacja konta — szczegóły w lib/admin-zawodnicy.ts).
 * Robi: 200 | 400 złe dane | 404 brak konta | 409 konflikt | 401/403 | 500.
 * Używany przez: app/admin/zawodnicy/zawodnicy-admina-ekran.tsx, karta-zawodnika.tsx.
 * Uwagi: logika i walidacja w lib/admin-zawodnicy.ts.
 */
import {
  doladujDepozyt, wyplacDepozyt, odrzucKonto, pobierzHistorie, resetujHaslo, sprawdzKarte, usunZawodnika, ustawAktywnosc, zapiszKarte, zatwierdzKonto,
} from "@/lib/admin-zawodnicy"
import { BladZapisu, czyUuid } from "@/lib/mecze"
import { obsluzAdmina } from "../wspolne"

type Ctx = { params: Promise<{ id: string }> }

async function idZ(ctx: Ctx) {
  const { id } = await ctx.params
  if (!czyUuid(id)) throw new BladZapisu(400, "Nieprawidłowy zawodnik.")
  return id
}

export async function GET(req: Request, ctx: Ctx) {
  return obsluzAdmina(req, "historia", async () => ({ historia: await pobierzHistorie(await idZ(ctx)) }))
}

export async function POST(req: Request, ctx: Ctx) {
  return obsluzAdmina(req, "akcja", async (ja, body) => {
    const id = await idZ(ctx)
    switch (body.akcja) {
      case "zatwierdz": return { nazwa: await zatwierdzKonto(id) }
      case "odrzuc": return { nazwa: await odrzucKonto(id) }
      case "aktywuj": return { nazwa: await ustawAktywnosc(id, true, ja.id) }
      case "dezaktywuj": return { nazwa: await ustawAktywnosc(id, false, ja.id) }
      case "doladuj": return { nazwa: await doladujDepozyt(id, body.kwota, { id: ja.id, nazwa: ja.full_name?.trim() || "Admin" }) }
      case "wyplac": return { nazwa: await wyplacDepozyt(id, body.kwota, { id: ja.id, nazwa: ja.full_name?.trim() || "Admin" }) }
      case "haslo": return { haslo: await resetujHaslo(id) }
      case "usun": return { nazwa: await usunZawodnika(id, ja.id) }
      case "zapisz": return { nazwa: await zapiszKarte(id, sprawdzKarte(body), ja.id) }
      default: throw new BladZapisu(400, "Nieznana akcja.")
    }
  })
}
