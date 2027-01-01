"use client"

/**
 * Rejestracja (/rejestracja) — nowy wygląd
 *
 * Co to jest: formularz zakładania konta przez nowego zawodnika (imię i nazwisko, e-mail,
 * telefon opcjonalnie, hasło ×2). Wysyła dane do POST /api/auth/rejestracja; konto czeka na
 * akceptację admina, więc po sukcesie pokazujemy komunikat i link do logowania (bez sesji).
 * Używany przez: link „Załóż konto” na /logowanie.
 * Po założeniu konta: InstalacjaAppki, bo czekanie na akceptację to dobry moment na dodanie appki.
 * Obok formularza: JakToDziala (animowane boisko i trzy kroki do pierwszego meczu).
 * Uwagi:
 * - Reguły hasła z lib/reguly-hasla.ts (te same sprawdza serwer), lista odhacza się na żywo;
 *   nad nią pasek siły hasła (czerwony → żółty → zielony, silaHasla).
 * - Wymagane pole „Akceptuję politykę prywatności” (link do /polityka-prywatnosci w nowej karcie,
 *   żeby nie stracić wpisanych danych). Serwer też odrzuca rejestrację bez `zgoda: true`.
 *   Datę zgody serwer zapisuje w players.privacy_accepted_at.
 * - Pole „strona” to pułapka na boty: schowane poza ekranem, bez tabulacji i dla czytników
 *   ekranu. Wypełnione → serwer udaje sukces bez zapisu.
 */
import { useRef, useState, type FormEvent, type InputHTMLAttributes } from "react"
import { ArrowRight, Check, CircleAlert, CircleCheck, X } from "lucide-react"
import { PrzyciskAkcji, useAkcja } from "@/components/vm/przycisk-akcji"
import { EscoLogo } from "@/components/vm/esco-logo"
import { InstalacjaAppki } from "@/components/vm/instalacja-appki"
import { JakToDziala } from "@/components/vm/jak-to-dziala"
import { RamaGoscia } from "@/components/vm/rama-goscia"
import { useWczesneDane } from "@/components/vm/use-wczesne-dane"
import { MAIL, BLAD_MAILA, REGULY_HASLA, TELEFON, silaHasla } from "@/lib/reguly-hasla"

export default function RejestracjaPage() {
  const [imie, setImie] = useState("")
  const [mail, setMail] = useState("")
  const [tel, setTel] = useState("")
  const [haslo, setHaslo] = useState("")
  const [haslo2, setHaslo2] = useState("")
  const [strona, setStrona] = useState("")
  const [zgoda, setZgoda] = useState(false)
  const [pokazHaslo, setPokazHaslo] = useState(false)
  const [probowano, setProbowano] = useState(false)
  const akcja = useAkcja()
  const [blad, setBlad] = useState<string | null>(null)
  const [gotowe, setGotowe] = useState(false)
  const pola = {
    imie: useRef<HTMLInputElement>(null),
    mail: useRef<HTMLInputElement>(null),
    tel: useRef<HTMLInputElement>(null),
    haslo: useRef<HTMLInputElement>(null),
    haslo2: useRef<HTMLInputElement>(null),
    zgoda: useRef<HTMLInputElement>(null),
  }
  const wczesne = useWczesneDane((f) => {
    const wartosc = (id: string) => f.querySelector<HTMLInputElement>("#" + id)?.value ?? ""
    setImie(wartosc("r-imie"))
    setMail(wartosc("r-mail"))
    setTel(wartosc("r-tel"))
    setHaslo(wartosc("r-pw"))
    setHaslo2(wartosc("r-pw2"))
    setStrona(wartosc("r-strona"))
    setZgoda(!!pola.zgoda.current?.checked)
  })

  const imieT = imie.trim().replace(/\s+/g, " ")
  const bledy = {
    imie: imieT.length < 3 || !imieT.includes(" ") ? "Wpisz imię i nazwisko." : null,
    mail: MAIL.test(mail.trim()) ? null : BLAD_MAILA,
    tel: tel.trim() && !TELEFON.test(tel.trim()) ? "Wpisz poprawny numer telefonu albo zostaw puste." : null,
    haslo: REGULY_HASLA.every((r) => r.test(haslo)) ? null : "Hasło nie spełnia wszystkich wymagań.",
    haslo2: haslo2 === haslo && haslo2 ? null : "Hasła muszą być takie same.",
    zgoda: zgoda ? null : "Zaakceptuj politykę prywatności, żeby założyć konto.",
  }
  const pokaz = (k: keyof typeof bledy) => (probowano ? bledy[k] : null)

  async function zaloz(e: FormEvent) {
    e.preventDefault()
    setProbowano(true)
    setBlad(null)
    const pierwszy = (Object.keys(bledy) as (keyof typeof bledy)[]).find((k) => bledy[k])
    if (pierwszy) return pola[pierwszy].current?.focus()

    akcja.start()
    try {
      const r = await fetch("/api/auth/rejestracja", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imie: imieT, email: mail.trim(), telefon: tel.trim(), haslo, strona, zgoda }),
        signal: AbortSignal.timeout?.(30_000), // jak w logowaniu
      })
      const dane = (await r.json().catch(() => null)) as { blad?: string } | null
      if (!r.ok) {
        setBlad(dane?.blad ?? "Nie udało się założyć konta. Spróbuj ponownie.")
        await akcja.blad()
        akcja.koniec()
        return
      }
      await akcja.potwierdz()
      setGotowe(true)
    } catch {
      setBlad("Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.")
      await akcja.blad()
      akcja.koniec()
    }
  }

  const pole = (
    k: keyof typeof bledy,
    id: string,
    etykieta: string,
    wartosc: string,
    ustaw: (v: string) => void,
    extra: InputHTMLAttributes<HTMLInputElement>,
  ) => {
    const b = pokaz(k)
    return (
      <div className="fl">
        <label htmlFor={id}>{etykieta}</label>
        <input
          ref={pola[k]}
          id={id}
          className={`in ${b ? "err" : ""}`}
          value={wartosc}
          onChange={(e) => ustaw(e.target.value)}
          aria-invalid={!!b}
          aria-describedby={b ? `${id}-blad` : undefined}
          {...extra}
        />
        {b ? (
          <span id={`${id}-blad`} className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />{b}</span>
        ) : null}
      </div>
    )
  }

  return (
    <RamaGoscia bezPaskow>
      <main className="gmain">
        <section className="card gkarta" aria-labelledby="rej-tytul">
          <span className="glogo"><EscoLogo /></span>
          <span className="lbl">Rejestracja</span>

          {gotowe ? (
            <div role="status" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <h1 id="rej-tytul" className="gh1">Konto czeka na akceptację admina.</h1>
              <p className="mut" style={{ margin: 0, fontSize: 15 }}>
                <CircleCheck className="i" aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
                Dane zapisane. Gdy administrator zatwierdzi konto, zalogujesz się e-mailem i hasłem.
              </p>
              <a className="b1" href="/logowanie" style={{ justifyContent: "space-between", textDecoration: "none" }}>
                Przejdź do logowania
                <span className="bw"><ArrowRight className="i" aria-hidden="true" /></span>
              </a>
              <InstalacjaAppki poRejestracji />
            </div>
          ) : (
            <>
              <h1 id="rej-tytul" className="gh1">Dołącz do grupy.</h1>

              <form {...wczesne} onSubmit={zaloz} noValidate style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {pole("imie", "r-imie", "Imię i nazwisko", imie, setImie, { autoComplete: "name", maxLength: 80 })}
                {pole("mail", "r-mail", "Adres e-mail", mail, setMail, {
                  type: "email", inputMode: "email", autoComplete: "email", autoCapitalize: "none", spellCheck: false, maxLength: 254,
                })}
                {pole("tel", "r-tel", "Telefon (opcjonalnie)", tel, setTel, { type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 20 })}

                <div className="fl">
                  <label htmlFor="r-pw">Hasło</label>
                  <div style={{ position: "relative" }}>
                    <input
                      ref={pola.haslo}
                      id="r-pw"
                      className={`in ${pokaz("haslo") ? "err" : ""}`}
                      type={pokazHaslo ? "text" : "password"}
                      autoComplete="new-password"
                      maxLength={200}
                      value={haslo}
                      onChange={(e) => setHaslo(e.target.value)}
                      aria-invalid={!!pokaz("haslo")}
                      aria-describedby="r-pw-reguly"
                      style={{ paddingRight: 84 }}
                    />
                    <button
                      type="button"
                      className="lk"
                      onClick={() => setPokazHaslo((v) => !v)}
                      aria-pressed={pokazHaslo}
                      aria-label={pokazHaslo ? "Ukryj hasło" : "Pokaż hasło"}
                      style={{ position: "absolute", right: 12, top: 11, fontSize: 14 }}
                    >
                      {pokazHaslo ? "Ukryj" : "Pokaż"}
                    </button>
                  </div>
                  {haslo ? (
                    <div className="psila" data-s={silaHasla(haslo)}>
                      <span className="psb" aria-hidden="true"><span /></span>
                      <span className="pst">Siła hasła: {["", "słabe", "średnie", "silne"][silaHasla(haslo)]}</span>
                    </div>
                  ) : null}
                  <ul id="r-pw-reguly" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
                    {REGULY_HASLA.map((r) => {
                      const ok = r.test(haslo)
                      return (
                        <li key={r.l} className={ok ? "" : probowano ? "bad" : "mut3"} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          {/* Po próbie wysłania niespełnione wymagania dostają ✗ — sama szara kropka nie mówiła, czego brakuje. */}
                          {ok ? <Check className="i" aria-hidden="true" /> : probowano ? <X className="i" aria-hidden="true" /> : <span aria-hidden="true" style={{ width: 16, textAlign: "center" }}>·</span>}
                          {r.l}
                          <span className="sr-only">{ok ? " — spełnione" : " — niespełnione"}</span>
                        </li>
                      )
                    })}
                  </ul>
                  {pokaz("haslo") ? (
                    <span className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />{pokaz("haslo")}</span>
                  ) : null}
                </div>

                {pole("haslo2", "r-pw2", "Powtórz hasło", haslo2, setHaslo2, {
                  type: pokazHaslo ? "text" : "password", autoComplete: "new-password", maxLength: 200,
                })}

                <div className="fl">
                  <label className="rzg" htmlFor="r-zgoda">
                    <input
                      ref={pola.zgoda}
                      id="r-zgoda"
                      type="checkbox"
                      checked={zgoda}
                      onChange={(e) => setZgoda(e.target.checked)}
                      aria-invalid={!!pokaz("zgoda")}
                      aria-describedby={pokaz("zgoda") ? "r-zgoda-blad" : undefined}
                    />
                    <span>
                      Akceptuję{" "}
                      <a className="lk" href="/polityka-prywatnosci" target="_blank" rel="noopener">politykę prywatności</a>
                    </span>
                  </label>
                  {pokaz("zgoda") ? (
                    <span id="r-zgoda-blad" className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />{pokaz("zgoda")}</span>
                  ) : null}
                </div>
                {/* Pułapka na boty — człowiek tego pola nie widzi i do niego nie trafi tabulatorem. */}
                <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                  <label htmlFor="r-strona">Strona www</label>
                  <input id="r-strona" name="strona" type="text" tabIndex={-1} autoComplete="off" value={strona} onChange={(e) => setStrona(e.target.value)} />
                </div>

                {blad ? (
                  <span className="er" role="alert" style={{ fontSize: 14 }}><CircleAlert className="i" aria-hidden="true" />{blad}</span>
                ) : null}

                <PrzyciskAkcji type="submit" faza={akcja.faza} zawsze gotowe="Konto założone" style={{ justifyContent: "space-between" }}>Załóż konto</PrzyciskAkcji>
              </form>

              <p className="mut" style={{ margin: 0, fontSize: 15 }}>
                Masz już konto? <a className="lk" href="/logowanie">Zaloguj się</a>
              </p>
            </>
          )}
        </section>
        <JakToDziala gotowe={gotowe} />
      </main>
    </RamaGoscia>
  )
}
