"use client"

/**
 * LadowanieEkranu — szkielet ekranu pokazywany od razu po kliknięciu zakładki
 *
 * Co to jest: wspólna treść plików loading.tsx nowych ekranów (app/pulpit, app/finanse, app/admin/…).
 * Robi: renderuje AppShell (nagłówek i zakładki zostają na miejscu, zakładka podświetla się
 * od razu według adresu) i odtwarza układ nagłówka, biletu lub kart właściwy dla zakładki.
 * Eksportuje: domyślnie komponent LadowanieEkranu.
 * Używany przez: app/(nowe ekrany)/loading.tsx.
 * Uwagi: strony są dynamiczne i czekają na bazę, więc bez tego po kliknięciu przez sekundę
 * nic się nie działo i appka wyglądała na zawieszoną. Next pobiera ten szkielet z wyprzedzeniem
 * (prefetch linków), więc pojawia się natychmiast. Style .szk w app/nowy-wyglad.css.
 */

import { usePathname } from "next/navigation"
import { AppShell } from "@/components/vm/app-shell"

export default function LadowanieEkranu() {
  const sciezka = usePathname() ?? ""
  return (
    <AppShell tryb={sciezka.startsWith("/admin") ? "admin" : "zawodnik"}>
      <div className="szk-ekran" role="status" aria-label="Wczytywanie">
        {sciezka === "/pulpit" ? (
          <div className="hcard bilet" aria-hidden="true">
            <div className="tkc">
              <div className="szk szk-mecz" />
              <div className="szk szk-liczby" />
              <div className="szk szk-akcja" />
            </div>
            <div className="bo-sklad"><div className="bo-zespol"><div className="bo-scena szk" /></div></div>
          </div>
        ) : (
          <SzkieletKart sciezka={sciezka} />
        )}
      </div>
    </AppShell>
  )
}

// Te same kontenery i progi zawijania co po pobraniu danych.
function SzkieletKart({ sciezka }: { sciezka: string }) {
  const finanse = sciezka === "/finanse"
  const statystyki = sciezka === "/statystyki"
  const ogloszenia = sciezka === "/ogloszenia"
  const ustawienia = sciezka === "/ustawienia"
  return (
    <div aria-hidden="true">
      <div className={statystyki ? "sthd" : ogloszenia ? "ohd" : "vhd"}>
        <div className="h2 szk szk-tytul" />
        {finanse && <div className="fhr"><div className="szk szk-filtr" /></div>}
        {ogloszenia && <div className="szk szk-filtr" />}
        {statystyki && <div className="tbar sttb"><div className="szk szk-filtr" /></div>}
      </div>
      {finanse ? (
        <>
          <div className="fkaf">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card fkt">
                <div className="szk fktl">&nbsp;</div>
                <div className="szk fktv">&nbsp;</div>
                <div className="szk fkts">&nbsp;</div>
              </div>
            ))}
          </div>
          <div className="frow"><div className="card fchart szk szk-karta" /></div>
        </>
      ) : (
        <div className={ustawienia ? "ust" : "szk-lista"}>
          {[1, 2, 3, 4].map((i) => <div className={ustawienia ? "szk szk-karta" : "szk"} key={i} />)}
        </div>
      )}
    </div>
  )
}
