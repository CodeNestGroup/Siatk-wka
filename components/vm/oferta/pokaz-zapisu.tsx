"use client"

/**
 * Pokaz „Sprawdź sam” na stronie /o-aplikacji — prawdziwy bilet z appki + telefon z powiadomieniem
 *
 * Co to jest: w oknie przeglądarki działa PRAWDZIWY komponent biletu z pulpitu (KartaNajblizszego
 *   z app/pulpit/pulpit-ekran.tsx, z boiskiem SkladBoisko), tylko na fikcyjnym meczu i lokalnym stanie.
 *   Obok telefon z ekranem blokady, na który przychodzą powiadomienia z prawdziwymi treściami z appki.
 * Eksportuje: PokazZapisu({ prawdziwy? }).
 * Tryb prawdziwy (prop `prawdziwy` z lib/oferta-mecz.ts): bilet najbliższego meczu z bazy, zawodnicy
 *   jako inicjały, tylko do oglądania — „Zapisz się” prowadzi do logowania i potem do tego meczu.
 *   Bez meczu w bazie (albo przy błędzie) zostaje pokaz na fikcyjnym meczu z krokami.
 * Używany przez: app/o-aplikacji/page.tsx.
 * Uwagi:
 * - Nic nie idzie na serwer: onPrzelacz liczy zapis/wypis tak jak lib/mecze.ts — pierwsze miejsca
 *   to skład, reszta to rezerwa; wypis ze składu wpuszcza pierwszą osobę z rezerwy.
 * - Treści powiadomień skopiowane z kodu: „Nowy mecz w harmonogramie” (lib/admin-mecze.ts)
 *   i „Jesteś w składzie — mecz …” (powiadomOAwansie w lib/mecze.ts). Gdy zmienicie je tam, zmieńcie i tu.
 * - Data i godzina liczone dopiero w przeglądarce (useEffect) — inaczej serwer i klient
 *   pokazałyby inną godzinę i React zgłosiłby niezgodność hydratacji.
 * - Bilet jest w .vm (tokeny appki); jasny wygląd na tej stronie wymusza EfektyStrony.
 */
import { useEffect, useRef, useState } from "react"
import { KartaNajblizszego } from "@/app/pulpit/pulpit-ekran"
import type { MeczPulpitu, ZawodnikWSkladzie } from "@/lib/mecze"
import { Telefon } from "@/components/vm/oferta/telefon"

const SKLAD = [
  "Tomasz Wrona", "Jakub Malinowski", "Anna Pawlak", "Robert Mazur", "Ewa Kowalczyk", "Paweł Nowicki",
  "Marta Zielińska", "Krzysztof Lis", "Natalia Wójcik", "Michał Dudek", "Karolina Sikora", "Bartosz Kur",
]
const TY = "Kamil Wójcik"
const WYPISUJE_SIE = "Krzysztof Lis"

const osoba = (nazwa: string, ja = false): ZawodnikWSkladzie => ({ id: nazwa, nazwa, zaplacone: false, wyslane: false, ja, druzyna: null })
const dwa = (n: number) => String(n).padStart(2, "0")
const ymd = (d: Date) => `${d.getFullYear()}-${dwa(d.getMonth() + 1)}-${dwa(d.getDate())}`

function najblizszyPiatek(teraz: Date) {
  const d = new Date(teraz)
  d.setHours(19, 0, 0, 0)
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7))
  if (d.getTime() <= teraz.getTime()) d.setDate(d.getDate() + 7)
  return d
}

function nowyMecz(teraz: Date): MeczPulpitu {
  const start = najblizszyPiatek(teraz)
  return {
    id: "przyklad",
    data: ymd(start),
    start: "19:00",
    koniec: "21:00",
    poczatekIso: start.toISOString(),
    miejsce: "Hala Sportowa ESCO Jaworze",
    tytul: "Trening siatkówki",
    pojemnosc: 12,
    skladka: 25,
    odwolany: false,
    rozliczony: false,
    rozpoczety: false,
    wypisZamkniety: false,
    wypisDoMs: start.getTime() - 3 * 3600_000,
    sklad: SKLAD.map((n) => osoba(n)),
    rezerwa: [],
    moj: null,
    nieobecny: false,
  }
}

type Powiadomienie = { id: number; tytul: string; tresc: string; kiedy: string }

const WD = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"]

export function PokazZapisu({ prawdziwy = null }: { prawdziwy?: MeczPulpitu | null }) {
  const [teraz, ustawTeraz] = useState<Date | null>(null)
  const [mecz, ustawMecz] = useState<MeczPulpitu | null>(null)
  const [trwa, ustawTrwa] = useState(false)
  const [ok, ustawOk] = useState<{ rezerwa: boolean } | null>(null)
  const [powiad, ustawPowiad] = useState<Powiadomienie[]>([])
  const czasy = useRef<number[]>([])
  const bok = useRef<HTMLDivElement>(null)

  function poczatek(t: Date) {
    const m = prawdziwy ?? nowyMecz(t)
    const d = new Date(m.data + "T12:00:00")
    ustawMecz(m)
    ustawPowiad([{
      id: 1,
      tytul: "Nowy mecz w harmonogramie",
      tresc: `${WD[d.getDay()].charAt(0).toUpperCase() + WD[d.getDay()].slice(1)} ${d.getDate()}.${dwa(d.getMonth() + 1)}, ${m.start ?? "19:00"} • ${m.miejsce}`,
      kiedy: "2 godz. temu",
    }])
  }

  useEffect(() => {
    const t = new Date()
    ustawTeraz(t)
    poczatek(t)
    const i = setInterval(() => !document.hidden && ustawTeraz(new Date()), 1000)
    const zegary = czasy.current
    return () => {
      clearInterval(i)
      zegary.forEach(clearTimeout)
    }
  }, [])

  // Prawdziwy mecz: gdy telefon wjedzie na ekran, przychodzi drugie powiadomienie (prawdziwa treść
  // z powiadomOAwansie w lib/mecze.ts), żeby było widać, jak appka daje znać. Raz, bez pętli.
  useEffect(() => {
    const el = bok.current
    if (!prawdziwy || !el) return
    const d = new Date(prawdziwy.data + "T12:00:00")
    const io = new IntersectionObserver(([w]) => {
      if (!w.isIntersecting) return
      io.disconnect()
      pozniej(1200, () =>
        ustawPowiad((p) => [{
          id: 2,
          tytul: `Jesteś w składzie — mecz ${d.getDate()}.${dwa(d.getMonth() + 1)}`,
          tresc: "Zwolniło się miejsce i z rezerwy wchodzisz do składu. Jeśli nie możesz grać, wypisz się najpóźniej 3 godz. przed meczem.",
          kiedy: "teraz",
        }, ...p.filter((x) => x.id !== 2)]),
      )
    }, { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [prawdziwy])

  function pozniej(ms: number, f: () => void) {
    czasy.current.push(window.setTimeout(f, ms))
  }

  // Prawdziwy mecz: zapis tylko po zalogowaniu, potem pulpit otwiera ten mecz (/pulpit?mecz=…).
  const doLogowania = prawdziwy ? `/logowanie?dalej=${encodeURIComponent(`/pulpit?mecz=${prawdziwy.id}`)}` : null

  // Zapis/wypis jak w lib/mecze.ts, tylko lokalnie.
  function przelacz() {
    if (doLogowania) {
      window.location.href = doLogowania
      return
    }
    if (!mecz || trwa) return
    // Nowy stan liczymy od razu (poza updaterem — w trybie deweloperskim React wywołuje go dwa razy),
    // a pokazujemy po chwili „Zapisywanie…”, jak przy prawdziwym zapytaniu do serwera.
    const m = mecz
    let nowy: MeczPulpitu
    let potwierdzenie: { rezerwa: boolean } | null = null
    if (m.moj === null) {
      const doSkladu = m.sklad.length < m.pojemnosc
      potwierdzenie = { rezerwa: !doSkladu }
      nowy = doSkladu
        ? { ...m, sklad: [...m.sklad, osoba(TY, true)], moj: "sklad" }
        : { ...m, rezerwa: [...m.rezerwa, osoba(TY, true)], moj: "rezerwa" }
    } else {
      const sklad = m.sklad.filter((o) => !o.ja)
      const rezerwa = m.rezerwa.filter((o) => !o.ja)
      if (sklad.length < m.sklad.length && rezerwa.length) sklad.push(rezerwa.shift()!)
      nowy = { ...m, sklad, rezerwa, moj: null }
    }
    ustawTrwa(true)
    pozniej(450, () => {
      ustawTrwa(false)
      ustawMecz(nowy)
      if (potwierdzenie) {
        ustawOk(potwierdzenie)
        pozniej(1700, () => ustawOk(null))
      }
    })
  }

  function ktosSieWypisuje() {
    if (!mecz) return
    const sklad = mecz.sklad.filter((o) => o.nazwa !== WYPISUJE_SIE)
    const rezerwa = [...mecz.rezerwa]
    const awans = rezerwa.shift()
    if (awans) sklad.push(awans)
    ustawMecz({ ...mecz, sklad, rezerwa, moj: awans?.ja ? "sklad" : mecz.moj })
    if (awans?.ja) {
      const d = new Date(mecz.data + "T12:00:00")
      pozniej(500, () =>
        ustawPowiad((p) => [{
          id: Date.now(),
          tytul: `Jesteś w składzie — mecz ${d.getDate()}.${dwa(d.getMonth() + 1)}`,
          tresc: "Zwolniło się miejsce i z rezerwy wchodzisz do składu. Jeśli nie możesz grać, wypisz się najpóźniej 3 godz. przed meczem.",
          kiedy: "teraz",
        }, ...p]),
      )
    }
  }

  function odNowa() {
    czasy.current.forEach(clearTimeout)
    czasy.current = []
    ustawOk(null)
    ustawTrwa(false)
    poczatek(new Date())
  }

  const wypisalSie = !!mecz && !mecz.sklad.some((o) => o.nazwa === WYPISUJE_SIE)
  const krok = !mecz || mecz.moj === null ? (wypisalSie ? 3 : 1) : mecz.moj === "rezerwa" ? 2 : 3
  const podpowiedz = [
    "Kliknij „Zapisz się”. Skład jest pełny, więc trafisz na rezerwę.",
    "Jesteś pierwszy na rezerwie. Teraz ktoś ze składu odpada.",
    "Wchodzisz do składu, a na telefon przychodzi powiadomienie.",
  ][krok - 1]

  return (
    <div className="of-sprawdz">
      <div className="of-okno-przegl">
        <div className="of-okno-pasek" aria-hidden="true">
          <i /><i /><i />
          <span>VolleyManager — Mecze</span>
        </div>
        <div className="vm of-okno-tresc">
          {mecz && teraz ? (
            <KartaNajblizszego
              m={mecz}
              teraz={teraz.getTime()}
              dzis={ymd(teraz)}
              trwa={trwa}
              ok={ok}
              onPrzelacz={przelacz}
              onDruzyny={() => {}}
              wToku={false}
            />
          ) : (
            <div className="of-okno-pusto" />
          )}
        </div>
      </div>

      <div className="of-sprawdz-bok" ref={bok}>
        <Telefon className="of-tel-blokada">
          <div className="of-blok">
            <p className="of-blok-godz">{teraz ? `${dwa(teraz.getHours())}:${dwa(teraz.getMinutes())}` : " "}</p>
            <p className="of-blok-data">{teraz ? `${WD[teraz.getDay()]}, ${teraz.getDate()} ${teraz.toLocaleDateString("pl-PL", { month: "long", day: "numeric" }).split(" ")[1]}` : " "}</p>
            <ul className="of-blok-lista" aria-live="polite" aria-label="Powiadomienia na telefonie">
              {powiad.map((p) => (
                <li key={p.id} className="of-push">
                  {/* eslint-disable-next-line @next/next/no-img-element -- prawdziwa ikona appki z manifestu */}
                  <img src="/icons/icon-192.png" alt="" width={36} height={36} />
                  <div>
                    <p className="of-push-gora"><b>VolleyManager</b><span>{p.kiedy}</span></p>
                    <p className="of-push-tyt">{p.tytul}</p>
                    <p className="of-push-tresc">{p.tresc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Telefon>
      </div>

      {/* Prawdziwy mecz: pod biletem nic — bez opisu i przycisku logowania (uwaga Mateusza). */}
      {prawdziwy ? null : (
      <div className="of-sprawdz-ster">
        <ol className="of-kroki" aria-label="Kroki pokazu">
          {[1, 2, 3].map((k) => <li key={k} className={k === krok ? "of-krok-teraz" : k < krok ? "of-krok-byl" : ""}>{k}</li>)}
        </ol>
        <p className="of-podpowiedz" aria-live="polite">{podpowiedz}</p>
        {krok === 3 ? (
          <button type="button" className="of-btn of-btn-jasny" onClick={odNowa}>Zacznij od nowa</button>
        ) : (
          <button type="button" className="of-btn of-btn-jasny" onClick={ktosSieWypisuje} disabled={krok !== 2}>
            {WYPISUJE_SIE.split(" ")[0]} wypisuje się z meczu
          </button>
        )}
      </div>
      )}
    </div>
  )
}
