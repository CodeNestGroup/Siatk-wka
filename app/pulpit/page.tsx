/**
 * Pulpit (/pulpit) — zakładka „Mecze” nowej wersji appki
 *
 * Co to jest: strona serwerowa — sprawdza sesję (ciasteczko httpOnly) i od razu liczy dane meczów,
 * więc zawodnik nie widzi pustego ekranu z ładowaniem. Bez sesji przekierowuje na /logowanie.
 * Robi: pobierzZalogowanego → pobierzMeczePulpitu (+ liczba nowych ogłoszeń do zakładki, czy jest tabela
 * nieobecności, mecze bez prośby o głos MVP, nieobejrzany tytuł MVP) → <AppShell><PulpitEkran/></AppShell>;
 * ?mecz=<id> od razu otwiera szczegóły tego meczu.
 * Używany przez: nawigację nowej appki (zakładka „Mecze”), przekierowanie po zalogowaniu.
 * Uwagi: stary pulpit pod „/” zostaje, dopóki działa stara wersja.
 */
import { redirect } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"
import { czyUuid, pobierzMeczePulpitu } from "@/lib/mecze"
import { NagrodaMvpOkno } from "@/components/vm/nagroda-mvp"
import { meczeBezProsbyOGlos, nowaNagrodaMvp } from "@/lib/mvp"
import { sposobyPlatnosci } from "@/lib/finanse"
import { liczbaNowychOgloszen } from "@/lib/ogloszenia"
import { pobierzOkresy } from "@/lib/okresy-nieobecnosci"
import { pobierzZalogowanego } from "@/lib/sesja"
import { czyJestNieobecnosc } from "@/lib/zgloszenia"
import { PulpitEkran } from "./pulpit-ekran"

export const dynamic = "force-dynamic"

export default async function PulpitPage({ searchParams }: { searchParams: Promise<{ mecz?: string | string[] }> }) {
  const { mecz } = await searchParams
  const otwarty = typeof mecz === "string" && czyUuid(mecz) ? mecz : null
  const ja = await pobierzZalogowanego()
  // Link do konkretnego meczu ma zadziałać także po zalogowaniu — przekazujemy go w ?dalej=.
  if (!ja) redirect("/logowanie?dalej=" + encodeURIComponent(otwarty ? `/pulpit?mecz=${otwarty}` : "/pulpit"))
  // Po kolei, nie Promise.all — równoległe zapytania przez pooler Supabase potrafiły zawiesić serwer.
  const mecze = await pobierzMeczePulpitu(ja.id)
  const noweOgloszenia = await liczbaNowychOgloszen(ja.id)
  const nieobecnosci = await czyJestNieobecnosc()
  const okresy = nieobecnosci ? await pobierzOkresy(ja.id) : []
  const glosyMvp = await meczeBezProsbyOGlos(ja.id)
  // Przy linku do konkretnego meczu gratulacje zasłoniłyby to, po co zawodnik przyszedł. Pokażą się przy następnym wejściu.
  const nagroda = otwarty ? null : await nowaNagrodaMvp(ja.id)

  return (
    <AppShell aktywna="mecze" licznikOgloszen={noweOgloszenia}>
      <PulpitEkran poczatkoweMecze={mecze} terazSerwera={new Date().toISOString()} poczatkowoOtwarty={otwarty} nieobecnosci={nieobecnosci} poczatkoweOkresy={okresy} glosyMvp={glosyMvp} platnosci={sposobyPlatnosci().length > 0} />
      {nagroda ? <NagrodaMvpOkno nagroda={nagroda} /> : null}
    </AppShell>
  )
}
