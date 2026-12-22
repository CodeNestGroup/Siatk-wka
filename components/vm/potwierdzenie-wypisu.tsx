"use client"

/**
 * Potwierdzenie wypisu, którego nie da się cofnąć
 *
 * Co to jest: okno pytające o wypis, gdy za zawodnikiem ktoś czeka na rezerwie. Baza trzyma tylko
 * kolejność zapisów, więc ponowny zapis ląduje na końcu kolejki i dawne miejsce przepada.
 * Eksportuje: tracisMiejsce(mecz), miejscePrzepadlo(przed, po), PotwierdzenieWypisu.
 * Używany przez: app/pulpit/pulpit-ekran.tsx, app/ogloszenia/ogloszenia-ekran.tsx, okno-nieobecnosci.tsx (tracisMiejsce).
 * Uwagi: bez czekających wypis idzie od razu, a „Cofnij” w dymku naprawdę przywraca miejsce.
 */
import type { MeczPulpitu } from "@/lib/mecze"
import { fmtD } from "./mecz-format"
import { Okno } from "./ui"

/** Czy po wypisie ktoś przejmie miejsce zalogowanego (w składzie albo w kolejce rezerwy). */
export function tracisMiejsce(m: MeczPulpitu) {
  if (m.moj === "sklad") return m.rezerwa.length > 0
  return m.moj === "rezerwa" && !m.rezerwa[m.rezerwa.length - 1]?.ja
}

/**
 * To samo po wypisie, na świeżych danych z serwera: ktoś mógł dołączyć, gdy ekran był otwarty.
 * `przed` = mecz sprzed wypisu, `po` = ten sam mecz z odpowiedzi.
 */
export function miejscePrzepadlo(przed: MeczPulpitu, po: MeczPulpitu | undefined) {
  if (tracisMiejsce(przed) || !po) return true
  if (przed.moj === "sklad") return po.sklad.length >= po.pojemnosc
  const znani = new Set([...przed.sklad, ...przed.rezerwa].map((z) => z.id))
  return po.rezerwa.some((z) => !znani.has(z.id))
}

export function PotwierdzenieWypisu({ mecz: m, onWypisz, onZamknij }: { mecz: MeczPulpitu | null; onWypisz: (m: MeczPulpitu) => void; onZamknij: () => void }) {
  if (!m) return null
  return (
    <Okno otwarte onZamknij={onZamknij} tytul={`Wypisać się z meczu ${fmtD(m.data)}?`} szerokosc={460}>
      <p className="mut" style={{ margin: 0 }}>
        {m.moj === "sklad" ? `Twoje miejsce zajmie ${m.rezerwa[0]?.nazwa}.` : `Stracisz miejsce R${m.rezerwa.findIndex((z) => z.ja) + 1} na rezerwie.`} Przy ponownym zapisie trafisz na koniec kolejki.
      </p>
      <div className="wyp-akcje">
        <button type="button" className="b2" onClick={onZamknij}>Zostaję</button>
        <button type="button" className="tgl tgl-out" onClick={() => { onZamknij(); onWypisz(m) }}>Wypisz się</button>
      </div>
    </Okno>
  )
}
