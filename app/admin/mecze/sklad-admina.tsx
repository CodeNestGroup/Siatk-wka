"use client"

/**
 * Co to jest: obsługa listy zapisów, rezerwy i wpłat w szczegółach meczu.
 * Eksportuje: SkladAdmina, DodawanieZawodnikow, Rozliczenie.
 * Używany przez: mecze-admina-ekran.tsx.
 * Uwagi: zmieniamy tylko szkic. Wpłaty z depozytu ustala serwer przy zapisie.
 * W kodzie „gotowka” = każda wpłata potwierdzona przez admina (też BLIK i przelew), na ekranie „Zapłacone”.
 * W rozliczeniu klika się cały wiersz zawodnika; wpłaty z depozytu są tylko do wglądu.
 */
import { useEffect, useRef, useState } from "react"
import { Check, Minus, Plus, X } from "lucide-react"
import { Awatar, Okno, PrzyciskGlowny } from "@/components/vm/ui"
import { opisZgloszenia, zl } from "@/components/vm/mecz-format"
import type { MeczAdmina, ZawodnikKreatora } from "@/lib/admin-mecze"
import { dfull, Wybierak } from "./formularz-meczu"

type Lista = { mecz: MeczAdmina; ids: string[]; nazwy: Map<string, string> }

export function SkladAdmina({ mecz, ids, nazwy, edytowalny, onDodaj, onWypisz }: Lista & {
  edytowalny: boolean
  onDodaj: () => void
  onWypisz: (id: string) => void
}) {
  const limit = mecz.pojemnosc
  const glowny = ids.slice(0, limit), rezerwa = ids.slice(limit)
  const wolne = limit - glowny.length
  const awans = mecz.osoby.slice(limit).filter((o) => glowny.includes(o.id))
  const nieobecni = mecz.nieobecni.filter((o) => !ids.includes(o.id))
  function osoba(id: string, numer: string) {
    const nazwa = nazwy.get(id) ?? "Zawodnik"
    return (
      <li key={id} className="ma-osoba">
        <span className="ma-nr">{numer}</span>
        <Awatar nazwa={nazwa} rozmiar="sm" />
        <span className="ma-nazwa">{nazwa}</span>
        {edytowalny && <button type="button" className="ib sm" aria-label={"Wypisz ze spotkania — " + nazwa}
          title="Wypisz ze spotkania" onClick={() => onWypisz(id)}><Minus className="i" aria-hidden="true" /></button>}
      </li>
    )
  }
  return (
    <div className="ma-sklad">
      <div className="ma-bar">
        <h3 className="h3">Skład główny <span className="ma-licznik">{glowny.length}/{limit}</span></h3>
        {edytowalny && <PrzyciskGlowny className="sm" ikona={Plus} onClick={onDodaj}>
          {wolne ? "Dodaj zawodnika" : "Dodaj do rezerwy"}
        </PrzyciskGlowny>}
      </div>
      <div className="ma-miejsca" aria-hidden="true">
        {Array.from({ length: limit }, (_, i) => <span key={i} data-pelne={i < glowny.length} />)}
      </div>
      {awans.length > 0 && <p className="note" role="status">Z rezerwy do składu przechodzi {awans.map((o) => o.nazwa).join(", ")}.</p>}
      <ol className="ma-lista" aria-label="Skład główny">
        {glowny.map((id, i) => osoba(id, String(i + 1)))}
        {edytowalny && Array.from({ length: Math.min(wolne, 2) }, (_, i) => (
          <li key={i}><button type="button" className="ma-wolne" onClick={onDodaj}>
            <span className="ma-nr">{glowny.length + i + 1}</span><Plus className="i" aria-hidden="true" /> Wolne miejsce
          </button></li>
        ))}
      </ol>
      <div className="ma-rezerwa">
        <div className="ma-bar"><h4>Rezerwa · {rezerwa.length}</h4>
          <span>{rezerwa.length ? "W kolejności zapisów" : "Brak oczekujących"}</span>
        </div>
        {!!rezerwa.length && <ol className="ma-lista" aria-label="Rezerwa">{rezerwa.map((id, i) => osoba(id, "R" + (i + 1)))}</ol>}
      </div>
      {!!nieobecni.length && <div className="absn">
        <span className="lbl">Zgłoszona nieobecność · {nieobecni.length}</span>
        <ul>{nieobecni.map((o) => <li key={o.id} className="bd bd-abs">{o.nazwa}</li>)}</ul>
      </div>}
    </div>
  )
}

export function DodawanieZawodnikow({ mecz, ids, nazwy, zawodnicy, onZamknij, onDodaj }: Lista & {
  zawodnicy: ZawodnikKreatora[]
  onZamknij: () => void
  onDodaj: (ids: string[]) => void
}) {
  const [wybrani, ustaw] = useState<string[]>([])
  const lista = useRef<HTMLUListElement>(null)
  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight
  }, [wybrani.length])
  // Tak jak przy zapisie na serwerze, przywrócona osoba zachowuje swoją kolejność.
  const stare = mecz.osoby.map((o) => o.id)
  const wszystkie = ids.concat(wybrani)
  const po = stare.filter((id) => wszystkie.includes(id)).concat(wszystkie.filter((id) => !stare.includes(id)))
  const opcje = zawodnicy.filter((z) => !po.includes(z.id)).map((z) => ({
    id: z.id, t: z.nazwa, tag: z.kolejka ? "#" + z.kolejka : undefined,
    d: mecz.nieobecni.some((o) => o.id === z.id) ? "Zgłoszona nieobecność" : undefined,
  }))
  return (
    <Okno otwarte tytul={ids.length < mecz.pojemnosc ? "Dodaj zawodników" : "Dodaj do rezerwy"} onZamknij={onZamknij}>
      <div className="ma-dodaj">
        <p className="mut">{dfull(mecz.data)} · {mecz.start}–{mecz.koniec}</p>
        <Wybierak tryb="inline" zostaw aria="Dostępni zawodnicy" ph="Szukaj zawodnika" opcje={opcje}
          brak={opcje.length ? "Nie znaleziono zawodnika." : "Wszyscy aktywni zawodnicy są już na liście."}
          onWybierz={(id) => ustaw([...wybrani, id])} />
        <ul ref={lista} aria-live="polite">
          {wybrani.map((id) => {
            const nr = po.indexOf(id) + 1
            return <li className="ma-osoba" key={id}>
              <span className="ma-nazwa">{nazwy.get(id)}</span>
              <span className="ma-pozycja" data-rezerwa={nr > mecz.pojemnosc}>
                {nr > mecz.pojemnosc ? "Rezerwa R" + (nr - mecz.pojemnosc) : "Skład · " + nr}
              </span>
              <button type="button" className="ib sm" aria-label={"Cofnij wybór — " + nazwy.get(id)}
                onClick={() => ustaw(wybrani.filter((x) => x !== id))}><X className="i" aria-hidden="true" /></button>
            </li>
          })}
        </ul>
        <div className="ma-bar">
          <button type="button" className="b2" onClick={onZamknij}>Anuluj</button>
          <PrzyciskGlowny disabled={!wybrani.length} onClick={() => onDodaj(po)}>
            Dodaj wybranych{wybrani.length ? " (" + wybrani.length + ")" : ""}
          </PrzyciskGlowny>
        </div>
      </div>
    </Okno>
  )
}

export function Rozliczenie({ mecz, ids, nazwy, gotowka, dirty, tylkoWplaty, onWplata, onRozlicz }: Lista & {
  gotowka: string[]
  dirty: boolean
  tylkoWplaty: boolean // zmienione same wpłaty: da się je zapisać razem z rozliczeniem
  onWplata: (id: string) => void
  onRozlicz: () => void
}) {
  const sklad = ids.slice(0, mecz.pojemnosc).map((id) => {
    const o = mecz.osoby.find((x) => x.id === id)
    return { id, nazwa: nazwy.get(id), zDepozytu: !!o?.zDepozytu, zgloszenie: o?.zgloszenie ?? null }
  })
  const depozyty = sklad.filter((o) => o.zDepozytu).length
  const wplaty = sklad.filter((o) => gotowka.includes(o.id)).length
  const kwota = (n: number) => zl(n * mecz.skladka) + " zł"
  if (mecz.status === "up") return (
    <div className="ma-sklad">
      <h3 className="h3">Przewidywane składki · {kwota(sklad.length)}</h3>
      <p className="mut">Skład główny ({sklad.length}) × {kwota(1)}. Wpłaty potwierdzisz po rozpoczęciu meczu.</p>
    </div>
  )
  const otwarty = mecz.status === "due"
  const oplacone = depozyty + wplaty
  const brakuje = (sklad.length - oplacone) * mecz.skladka // mecz za 0 zł: nic nie brakuje
  const zgloszone = sklad.filter((o) => o.zgloszenie && !gotowka.includes(o.id)).length
  return (
    <div className="ma-sklad">
      <div className="ma-bar">
        <h3 className="h3">{otwarty ? "Wpłaty" : "Rozliczono"} · {oplacone}/{sklad.length}</h3>
        {otwarty && !dirty && <PrzyciskGlowny className="sm" onClick={onRozlicz}>Rozlicz mecz</PrzyciskGlowny>}
      </div>
      {/* Przyklejone do góry: przy długim składzie admin cały czas widzi, ile jeszcze brakuje. */}
      <div className="ma-zebrano">
        <p><span>Zebrano <b className="num">{zl(oplacone * mecz.skladka)}</b> z {kwota(sklad.length)}</span>
          <strong data-brak={brakuje > 0} role="status">{brakuje ? `Brakuje ${zl(brakuje)} zł` : mecz.skladka ? "Wszystko zebrane" : "Bez składki"}</strong></p>
        <span className="ma-pasek" aria-hidden="true"><i style={{ transform: `scaleX(${sklad.length ? oplacone / sklad.length : 0})` }} /></span>
      </div>
      <p className="mut">Zapłacone {kwota(wplaty)} · Z depozytu {kwota(depozyty)}</p>
      {otwarty && <p className="mut">{dirty && !tylkoWplaty ? "Zapisz zmiany przed rozliczeniem meczu." : "Kliknij zawodnika, żeby potwierdzić lub cofnąć wpłatę."}</p>}
      {zgloszone > 0 && <p className="mut">„Zgłasza” znaczy, że zawodnik oznaczył wpłatę jako wysłaną. Sprawdź, czy pieniądze doszły, i dopiero potwierdź.</p>}
      <ul className="ma-lista" aria-label="Wpłaty zawodników">
        {sklad.map((o) => {
          const zap = o.zDepozytu || gotowka.includes(o.id)
          const status = o.zDepozytu ? "Depozyt" : zap ? "Zapłacone" : o.zgloszenie ? "Zgłasza: " + opisZgloszenia(o.zgloszenie) : "Brak wpłaty"
          const tresc = <>
            <span className="ma-ptaszek" aria-hidden="true">{zap && <Check className="i" />}</span>
            <span className="ma-nazwa">{o.nazwa}</span>
            <span className="ma-status" data-zgl={!zap && !!o.zgloszenie}>{status}</span>
          </>
          return <li key={o.id}>
            {otwarty && !o.zDepozytu
              ? <button type="button" className="ma-wplata" data-zap={zap} aria-pressed={zap} aria-label={"Wpłata — " + o.nazwa + (o.zgloszenie && !zap ? ", " + status : "")} onClick={() => onWplata(o.id)}>{tresc}</button>
              : <span className="ma-wplata" data-zap={zap}>{tresc}</span>}
          </li>
        })}
      </ul>
    </div>
  )
}
