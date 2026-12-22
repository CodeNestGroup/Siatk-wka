/**
 * Co to jest: lokalny pokaz zapisu, rezerwy i awansu na przykładowym meczu z hero.
 * Eksportuje: PokazZapisu. Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi: tylko przycisk zmienia stan. Stałe identyfikatory pozwalają SkladBoisko
 *   przenieść tę samą koszulkę z ławki na parkiet bez dodatkowej animacji.
 */
"use client"

import { useState } from "react"
import { SkladBoisko } from "@/components/vm/sklad-boisko"
import type { MeczPulpitu, ZawodnikWSkladzie } from "@/lib/mecze"
import { Telefon } from "./telefon"

type Przyklad = Pick<MeczPulpitu, "data" | "miejsce" | "skladka" | "pojemnosc"> & {
  start: string
  koniec: string
  opis: string
  zapisani: number
}
type Krok = "start" | "rezerwa" | "sklad"

function osoba(nazwa: string, ja = false): ZawodnikWSkladzie {
  return { id: nazwa, nazwa, ja, zaplacone: false, wyslane: false, druzyna: null }
}

const gracze = ["T.W.", "J.M.", "A.P.", "R.M.", "E.K.", "P.N.", "M.Z.", "K.L.", "N.W.", "M.D.", "K.S.", "B.K."].map(n => osoba(n))
const ty = osoba("T.Y.", true)

function stanBoiska(m: Przyklad, krok: Krok): MeczPulpitu {
  const sklad = gracze.slice(0, krok === "start" ? m.zapisani : m.pojemnosc)
  if (krok === "sklad") sklad[sklad.length - 1] = ty
  return {
    ...m, id: "przyklad", tytul: null, sklad, rezerwa: krok === "rezerwa" ? [ty] : [],
    moj: krok === "start" ? null : krok, odwolany: false, rozliczony: false, nieobecny: false,
    // Statyczne boisko nie korzysta z odliczania ani terminów wypisu.
    poczatekIso: "", rozpoczety: false, wypisZamkniety: false, wypisDoMs: 0,
  }
}

function Powiadomienie({ tytul, tresc }: { tytul: string; tresc: string }) {
  return (
    <li className="of-push">
      {/* eslint-disable-next-line @next/next/no-img-element -- ikona appki z manifestu */}
      <img src="/icons/icon-192.png" alt="" width={38} height={38} loading="lazy" decoding="async" />
      <div>
        <p className="of-push-gora"><b>VolleyManager</b></p>
        <p className="of-push-tyt">{tytul}</p>
        <p className="of-push-tresc">{tresc}</p>
      </div>
    </li>
  )
}

export function PokazZapisu({ przyklad }: { przyklad: Przyklad }) {
  const [krok, ustawKrok] = useState<Krok>("start")
  const mecz = stanBoiska(przyklad, krok)
  const awans = "Wchodzisz do składu na piątek"
  const instrukcja = {
    start: "W tej symulacji inni gracze zajmą ostatnie miejsca tuż przed Tobą.",
    rezerwa: "Komplet. Masz pierwsze miejsce na rezerwie. Co jeśli ktoś się wypisze?",
    sklad: awans + ". Na telefonie czeka powiadomienie.",
  }
  return (
    <div className="os-demo" data-wejdz="karta">
      <div className="os-demo-opis">
        <p>Przykładowy mecz</p>
        <h3>Wypróbuj, jak to działa</h3>
        <strong>{przyklad.opis}<br />{mecz.start}–{mecz.koniec}</strong>
        <p>{mecz.miejsce} · {mecz.skladka} zł</p>
        <div role="status" aria-live="polite" aria-atomic="true">
          <b>Skład {mecz.sklad.length}/{mecz.pojemnosc} · Rezerwa {mecz.rezerwa.length}</b>
          <p>{instrukcja[krok]}</p>
        </div>
        <button type="button" className="os-btn os-btn-zolty" onClick={() =>
          ustawKrok(krok === "start" ? "rezerwa" : krok === "rezerwa" ? "sklad" : "start")
        }>
          {krok === "start" ? "Zapisz się" : krok === "rezerwa" ? "Ktoś zwalnia miejsce" : "Od nowa"}
        </button>
      </div>
      {/* Koszulki są ilustracją. Wyłączamy dialogi miejsc i dodatkowe przystanki tabulatora. */}
      <div className="os-demo-boisko vm" inert>
        <SkladBoisko mecz={mecz} podglad />
      </div>
      <div className="os-demo-telefon">
        <Telefon>
          <div className="of-blok">
            {/* eslint-disable-next-line @next/next/no-img-element -- tapeta z tych samych chmur co strona */}
            <img className="of-tapeta" src="/img/oferta/niebo/pasmo-2-m.webp" alt=""
              width={1000} height={205} loading="lazy" decoding="async" />
            <p className="of-blok-godz">16:30</p>
            <p className="of-blok-data">{przyklad.opis}</p>
            <ul className="of-blok-lista" aria-label="Przykładowe powiadomienia">
              {krok === "sklad" && <Powiadomienie tytul={awans} tresc="Zwolniło się miejsce. Do zobaczenia na boisku!" />}
              <Powiadomienie tytul="Nowy mecz w harmonogramie" tresc={`${mecz.miejsce} · ${mecz.start}–${mecz.koniec}`} />
            </ul>
          </div>
        </Telefon>
      </div>
    </div>
  )
}
