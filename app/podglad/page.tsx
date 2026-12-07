"use client"

/**
 * Podgląd nowego wyglądu (/podglad) — katalog komponentów
 *
 * Co to jest: strona robocza, na której widać ramę appki i wszystkie bazowe elementy nowego
 * wyglądu w jednym miejscu, w jasnym i ciemnym motywie. Służy do porównania z prototypem
 * i do sprawdzania komponentów, zanim trafią na prawdziwe ekrany.
 * Robi: renderuje AppShell z przykładowym zawodnikiem (bez prawdziwej sesji) i sekcje:
 * kolory, typografia, przyciski, zapis/wypis, formularze, chipy i odznaki, awatary,
 * przełączniki, okno dialogowe, toast.
 * Używany przez: zespół podczas przebudowy (nie ma do niej linku w appce).
 * Uwagi: nie czyta ani nie zapisuje nic w bazie. Do usunięcia, gdy wszystkie ekrany będą
 * przepisane — albo zostawienia jako dokumentacja komponentów.
 */
import { useState } from "react"
import { Check, CircleAlert, CircleCheck, CircleX, Download, UserMinus, UserPlus } from "lucide-react"
import { AppShell } from "@/components/vm/app-shell"
import { Awatar, Okno, Przelacznik, PrzyciskGlowny, Segmenty, useToast } from "@/components/vm/ui"
import { useMotyw, type WyborMotywu } from "@/components/vm/use-motyw"

const PRZYKLADOWY_GRACZ = { id: "podglad", full_name: "Jan Kowalski", email: "jan.kowalski@example.com", role: "admin" }

const KOLORY = [
  ["--bg", "Tło strony"], ["--sf", "Powierzchnia"], ["--sk", "Wypełnienie"], ["--ln2", "Linia"],
  ["--tx", "Tekst"], ["--tx2", "Tekst drugorzędny"], ["--ink", "Akcent"], ["--well", "Studzienka"],
  ["--ok", "Sukces"], ["--bad", "Błąd"], ["--wait", "Oczekuje"], ["--res", "Rezerwa"],
]

function Sekcja({ tytul, children }: { tytul: string; children: React.ReactNode }) {
  return (
    <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
      <h2 className="h3">{tytul}</h2>
      {children}
    </section>
  )
}

function Zawartosc() {
  const toast = useToast()
  const { wybor, ustaw } = useMotyw()
  const [zapisany, setZapisany] = useState(false)
  const [powiadomienia, setPowiadomienia] = useState(true)
  const [przypomnienie, setPrzypomnienie] = useState(false)
  const [okres, setOkres] = useState<"tydzien" | "miesiac" | "kwartal">("miesiac")
  const [okno, setOkno] = useState(false)
  const [mail, setMail] = useState("jan.kowalski@")
  const zlyMail = !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)

  return (
    <>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, flexWrap: "wrap", marginBottom: 24 }}>
        <div>
          <p className="lbl" style={{ margin: 0 }}>Nowy wygląd</p>
          <h1 className="h2" style={{ marginTop: 8 }}>Podgląd komponentów</h1>
        </div>
        <Segmenty<WyborMotywu>
          etykieta="Motyw"
          wartosc={wybor}
          onZmiana={ustaw}
          opcje={[{ id: "light", l: "Jasny" }, { id: "dark", l: "Ciemny" }, { id: "system", l: "Według systemu" }]}
        />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))", gap: 20 }}>
        <Sekcja tytul="Kolory">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 10 }}>
            {KOLORY.map(([v, l]) => (
              <div key={v} style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <span style={{ width: 32, height: 32, borderRadius: 8, background: `var(${v})`, border: "1px solid var(--ln2)", flex: "none" }} />
                <span style={{ minWidth: 0, lineHeight: 1.25 }}>
                  <span style={{ display: "block", fontSize: 14 }}>{l}</span>
                  <span className="mut3" style={{ fontSize: 12 }}>{v}</span>
                </span>
              </div>
            ))}
          </div>
        </Sekcja>

        <Sekcja tytul="Typografia">
          <p className="lbl" style={{ margin: 0 }}>Etykieta sekcji</p>
          <p className="hh">Turniej świąteczny</p>
          <p className="h2" style={{ fontSize: 28 }}>Terminarz</p>
          <p className="h3">Lista zawodników</p>
          <p style={{ margin: 0 }}>Tekst podstawowy: zapis na mecz został przyjęty.</p>
          <p className="mut3" style={{ margin: 0, fontSize: 14 }}>Tekst pomocniczy: wypisanie możliwe do 15:00.</p>
          <p className="num" style={{ margin: 0, fontSize: 44, lineHeight: 1 }}>11<span className="mut3">/12</span></p>
        </Sekcja>

        <Sekcja tytul="Przyciski">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            <PrzyciskGlowny onClick={() => toast("ok", "Kliknięto przycisk główny.")}>Zapłać 25 zł</PrzyciskGlowny>
            <PrzyciskGlowny disabled>Niedostępny</PrzyciskGlowny>
            <button type="button" className="b2"><Download className="i" aria-hidden="true" />Pobierz CSV</button>
            <button type="button" className="b2 sm">Kopiuj</button>
            <button type="button" className="lk">Pokaż listę zapisanych</button>
            <span className="pillb">Otwórz panel admina</span>
          </div>
        </Sekcja>

        <Sekcja tytul="Zapis i wypis z meczu">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button
              type="button"
              className={`tgl ${zapisany ? "tgl-out" : "tgl-in"}`}
              onClick={() => {
                setZapisany(!zapisany)
                toast("ok", zapisany ? "Wypisanie z meczu 11.12 zostało zarejestrowane." : "Zapis na mecz 11.12 został przyjęty.", { cofnij: () => setZapisany(zapisany) })
              }}
            >
              {zapisany ? <UserMinus className="i i18" aria-hidden="true" /> : <UserPlus className="i i18" aria-hidden="true" />}
              <span>{zapisany ? "Wypisz się" : "Zapisz się"}</span>
            </button>
            <button type="button" className="tgl dis" disabled><span>Zapisz się</span></button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, maxWidth: 420 }}>
            <button type="button" className="tgl sm tgl-in">Zapisz się</button>
            <button type="button" className="tgl sm tgl-out">Wypisz się</button>
          </div>
        </Sekcja>

        <Sekcja tytul="Formularze">
          <label className="fl">Imię i nazwisko<input className="in" defaultValue="Jan Kowalski" autoComplete="name" /></label>
          <div className="fl">
            <label htmlFor="pg-mail">Adres e-mail</label>
            <input id="pg-mail" className={`in ${zlyMail ? "err" : ""}`} type="email" value={mail} onChange={(e) => setMail(e.target.value)} aria-invalid={zlyMail} />
            {zlyMail ? (
              <span className="bad" role="alert" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 400 }}>
                <CircleAlert className="i" aria-hidden="true" />Adres e-mail musi zawierać znak @ i domenę, np. imie@firma.pl.
              </span>
            ) : null}
          </div>
          <Segmenty
            etykieta="Okres"
            wartosc={okres}
            onZmiana={setOkres}
            opcje={[{ id: "tydzien", l: "Tydzień" }, { id: "miesiac", l: "Miesiąc" }, { id: "kwartal", l: "Kwartał" }]}
          />
        </Sekcja>

        <Sekcja tytul="Chipy i odznaki">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <span className="bd bd-in"><Check className="i" aria-hidden="true" />Zapisany</span>
            <span className="bd bd-res">Rezerwa R1</span>
            <span className="bd bd-none">Niezapisany</span>
            <span className="bd bd-paid"><Check className="i" aria-hidden="true" />Opłacone</span>
            <span className="bd bd-due"><CircleAlert className="i" aria-hidden="true" />Do zapłaty</span>
            <span className="bd bd-sent">Wpłata wysłana</span>
            <span className="bd bd-off">Odwołany</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <span className="chip">Przypięte</span>
            <span className="pill on">Anna Wójcik</span>
            <span className="pill">Piotr Nowak</span>
            <span className="tg2">#7</span>
            <span className="tg2 rs">R2</span>
            <span className="nlb">2</span>
          </div>
          <div style={{ display: "flex", gap: 16, alignItems: "center", fontSize: 14 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}><CircleCheck className="i ok" aria-hidden="true" />Opłacone</span>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}><CircleX className="i bad" aria-hidden="true" />Niezapłacone</span>
          </div>
          <div className="bar" style={{ maxWidth: 320 }}><span style={{ width: "72%" }} /></div>
        </Sekcja>

        <Sekcja tytul="Awatary">
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <Awatar nazwa="Anna Wójcik" rozmiar="sm" />
            <Awatar nazwa="Piotr Nowak" />
            <Awatar nazwa="Jakub Mazur" rozmiar="lg" />
          </div>
        </Sekcja>

        <Sekcja tytul="Przełączniki">
          <div>
            <Przelacznik wlaczony={powiadomienia} onZmiana={setPowiadomienia} etykieta="Nowe ogłoszenia" opis="Komunikaty administratora" />
            <Przelacznik wlaczony={przypomnienie} onZmiana={setPrzypomnienie} etykieta="Przypomnienie przed meczem" opis="3 godziny przed rozpoczęciem" gornaLinia />
          </div>
        </Sekcja>

        <Sekcja tytul="Okno i toast">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button type="button" className="b2" onClick={() => setOkno(true)}>Otwórz okno</button>
            <button type="button" className="b2" onClick={() => toast("info", "Sekcja pojawi się w kolejnej wersji.")}>Toast informacyjny</button>
            <button type="button" className="b2" onClick={() => toast("err", "Nie udało się zapisać zmian. Spróbuj ponownie.")}>Toast z błędem</button>
          </div>
        </Sekcja>
      </div>

      <Okno otwarte={okno} onZamknij={() => setOkno(false)} tytul="Zgłoś nieobecność">
        <p className="mut" style={{ margin: 0 }}>Przykładowa treść okna. Esc albo krzyżyk zamyka okno, a fokus wraca na przycisk, który je otworzył.</p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 24, flexWrap: "wrap" }}>
          <button type="button" className="b2" onClick={() => setOkno(false)}>Anuluj</button>
          <button type="button" className="tgl tgl-out" onClick={() => { setOkno(false); toast("ok", "Nieobecność została zgłoszona.") }}>
            <UserMinus className="i i18" aria-hidden="true" /><span>Wypisz z 2 meczów</span>
          </button>
        </div>
      </Okno>
    </>
  )
}

export default function PodgladPage() {
  return (
    <AppShell gracz={PRZYKLADOWY_GRACZ} aktywna={null}>
      <Zawartosc />
    </AppShell>
  )
}
