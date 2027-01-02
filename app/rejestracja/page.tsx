"use client"

/**
 * Rejestracja (/rejestracja) — nowy wygląd
 *
 * Co to jest: formularz zakładania konta przez nowego zawodnika (imię i nazwisko, e-mail,
 * telefon opcjonalnie, hasło ×2). Wysyła dane do POST /api/auth/rejestracja; konto czeka na
 * akceptację admina, więc po sukcesie pokazujemy komunikat i link do logowania (bez sesji).
 * Używany przez: link „Załóż konto” na /logowanie.
 * Po założeniu konta: InstalacjaAppki (na telefonie), bo czekanie na akceptację to dobry moment na dodanie appki.
 * Wygląd wspólny z /logowanie: klasy .logw-* i obok HalaLogowania (bez filmu, piłka już leży). Różnice w .logw-rej.
 * Uwagi:
 * - Reguły hasła z lib/reguly-hasla.ts (te same sprawdza serwer), lista pod polem odhacza się na żywo.
 * - Hasło wpisuje się dwa razy, bo appka nie wysyła maili: po literówce musiałby pomagać administrator.
 * - Enter w polu przechodzi do następnego, a formularz wysyła dopiero ostatnie pole.
 * - Wymagane pole „Akceptuję politykę prywatności” (link do /polityka-prywatnosci w nowej karcie,
 *   żeby nie stracić wpisanych danych). Serwer też odrzuca rejestrację bez `zgoda: true`.
 *   Datę zgody serwer zapisuje w players.privacy_accepted_at.
 * - Pole „strona” to pułapka na boty: schowane poza ekranem, bez tabulacji i dla czytników
 *   ekranu. Wypełnione → serwer udaje sukces bez zapisu.
 */
import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from "react"
import { Check, CircleAlert, Dot, Eye, EyeOff, X } from "lucide-react"
import { PrzyciskAkcji, useAkcja } from "@/components/vm/przycisk-akcji"
import { EscoLogo } from "@/components/vm/esco-logo"
import { HalaLogowania } from "@/components/vm/hala-logowania"
import { InstalacjaAppki } from "@/components/vm/instalacja-appki"
import { RamaGoscia } from "@/components/vm/rama-goscia"
import { useWczesneDane } from "@/components/vm/use-wczesne-dane"
import { MAIL, REGULY_HASLA, TELEFON } from "@/lib/reguly-hasla"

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
  const tytulGotowe = useRef<HTMLHeadingElement>(null)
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

  // Formularz znika razem z przyciskiem, więc czytnik ekranu i widok na telefonie przechodzą do wyniku.
  useEffect(() => {
    if (!gotowe) return
    tytulGotowe.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [gotowe])

  const imieT = imie.trim().replace(/\s+/g, " ")
  const bledy = {
    imie: imieT.length < 3 || !imieT.includes(" ") ? "Wpisz imię i nazwisko." : null,
    mail: MAIL.test(mail.trim()) ? null : "Wpisz poprawny adres e-mail.",
    tel: tel.trim() && !TELEFON.test(tel.trim()) ? "Wpisz poprawny numer telefonu albo zostaw puste." : null,
    haslo: REGULY_HASLA.every((r) => r.test(haslo)) ? null : "Hasło nie spełnia wszystkich wymagań.",
    haslo2: haslo2 === haslo && haslo2 ? null : "Hasła muszą być takie same.",
    zgoda: zgoda ? null : "Zaznacz zgodę, żeby założyć konto.",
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

  /** Enter (na telefonie strzałka na klawiaturze) idzie do następnego pola, zamiast zgłaszać błędy w jeszcze pustych. */
  function enterDalej(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return
    const kolejne = [pola.imie, pola.mail, pola.tel, pola.haslo, pola.haslo2]
    const nr = kolejne.findIndex((p) => p.current === e.target)
    if (nr < 0 || nr === kolejne.length - 1) return
    e.preventDefault()
    kolejne[nr + 1].current?.focus()
  }

  const pole = (
    k: Exclude<keyof typeof bledy, "zgoda">,
    id: string,
    etykieta: string,
    wartosc: string,
    ustaw: (v: string) => void,
    extra: InputHTMLAttributes<HTMLInputElement>,
    oko?: ReactNode,
  ) => {
    const b = pokaz(k)
    const opis = [k === "haslo" ? "r-pw-reguly" : "", b ? `${id}-blad` : ""].filter(Boolean).join(" ")
    return (
      <>
        <div className="logw-pole">
          <input
            ref={pola[k]}
            id={id}
            placeholder=" "
            enterKeyHint={k === "haslo2" ? "done" : "next"}
            value={wartosc}
            onChange={(e) => ustaw(e.target.value)}
            aria-invalid={!!b}
            aria-describedby={opis || undefined}
            {...extra}
          />
          <label htmlFor={id}>{etykieta}</label>
          {oko}
        </div>
        {/* Przy haśle braki widać na liście wymagań, więc drugi czerwony napis tylko by je powtarzał. */}
        {b && k === "haslo" ? <span id={`${id}-blad`} className="sr-only" role="alert">{b}</span> : b ? (
          <span id={`${id}-blad`} className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />{b}</span>
        ) : null}
      </>
    )
  }

  return (
    <RamaGoscia bezPaskow>
      <div className="logw logw-rej">
        <main className="logw-strona">
          <span className="brand" aria-label="ESCO VolleyManager">
            <span className="brlogo"><EscoLogo /></span>
            <span className="brsep" aria-hidden="true" />
            <span className="brtx" aria-hidden="true"><b>VOLLEY</b>MANAGER</span>
          </span>

          {gotowe ? (
            <section className="logw-forma logw-gotowe" aria-labelledby="rej-tytul">
              <h1 id="rej-tytul" ref={tytulGotowe} tabIndex={-1}>Prawie gotowe</h1>
              <p className="logw-wstep">Konto czeka na akceptację administratora. Gdy je zatwierdzi, zalogujesz się swoim e‑mailem i hasłem.</p>
              <a className="logw-wejdz" href="/logowanie">Przejdź do logowania</a>
              <InstalacjaAppki />
            </section>
          ) : (
            <section className="logw-forma" aria-labelledby="rej-tytul">
              <h1 id="rej-tytul">Dołącz</h1>

              <form {...wczesne} onSubmit={zaloz} onKeyDown={enterDalej} noValidate>
                {pole("imie", "r-imie", "Imię i nazwisko", imie, setImie, { autoComplete: "name", maxLength: 80 })}
                {pole("mail", "r-mail", "E-mail", mail, setMail, {
                  type: "email", inputMode: "email", autoComplete: "email", autoCapitalize: "none", spellCheck: false, maxLength: 254,
                })}
                {pole("tel", "r-tel", "Telefon (opcjonalnie)", tel, setTel, { type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 20 })}
                {pole("haslo", "r-pw", "Hasło", haslo, setHaslo, { type: pokazHaslo ? "text" : "password", autoComplete: "new-password", maxLength: 200 }, (
                  <button type="button" className="logw-oko" onClick={() => setPokazHaslo((v) => !v)} aria-label={pokazHaslo ? "Ukryj hasło" : "Pokaż hasło"}>
                    {pokazHaslo ? <EyeOff className="i" aria-hidden="true" /> : <Eye className="i" aria-hidden="true" />}
                  </button>
                ))}
                <ul id="r-pw-reguly" className="logw-reguly" aria-label="Wymagania hasła">
                  {REGULY_HASLA.map((r) => {
                    const ok = r.test(haslo)
                    return (
                      <li key={r.l} data-stan={ok ? "ok" : probowano ? "brak" : undefined}>
                        {ok ? <Check aria-hidden="true" /> : probowano ? <X aria-hidden="true" /> : <Dot aria-hidden="true" />}
                        {r.krotko}
                        <span className="sr-only">{ok ? " (spełnione)" : " (niespełnione)"}</span>
                      </li>
                    )
                  })}
                </ul>
                {pole("haslo2", "r-pw2", "Powtórz hasło", haslo2, setHaslo2, {
                  type: pokazHaslo ? "text" : "password", autoComplete: "new-password", maxLength: 200,
                })}

                <label className="rzg logw-zgoda" htmlFor="r-zgoda">
                  <input
                    ref={pola.zgoda}
                    id="r-zgoda"
                    type="checkbox"
                    checked={zgoda}
                    onChange={(e) => setZgoda(e.target.checked)}
                    aria-invalid={!!pokaz("zgoda")}
                    aria-describedby={pokaz("zgoda") ? "r-zgoda-blad" : undefined}
                  />
                  <span>Akceptuję <a href="/polityka-prywatnosci" target="_blank" rel="noopener">politykę prywatności</a></span>
                </label>
                {pokaz("zgoda") ? (
                  <span id="r-zgoda-blad" className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />{pokaz("zgoda")}</span>
                ) : null}
                {/* Pułapka na boty — człowiek tego pola nie widzi i do niego nie trafi tabulatorem. */}
                <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                  <label htmlFor="r-strona">Strona www</label>
                  <input id="r-strona" name="strona" type="text" tabIndex={-1} autoComplete="off" value={strona} onChange={(e) => setStrona(e.target.value)} />
                </div>

                {blad ? (
                  <span className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />{blad}</span>
                ) : null}

                <PrzyciskAkcji type="submit" className="bez logw-wejdz" faza={akcja.faza} zawsze gotowe="Konto założone">Załóż konto</PrzyciskAkcji>
              </form>

              <p className="logw-konto">Masz już konto? <a href="/logowanie">Zaloguj się</a></p>
            </section>
          )}
        </main>
        <HalaLogowania bezFilmu />
      </div>
    </RamaGoscia>
  )
}
