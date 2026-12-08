"use client"

/**
 * Logowanie (/logowanie) — nowy wygląd
 *
 * Co to jest: ekran logowania z prototypu („Witaj ponownie.” na tle filmu z hali + hasło obok, components/vm/tlo-logowania.tsx).
 * Robi: wysyła e-mail i hasło do POST /api/auth/logowanie; serwer ustawia ciasteczko sesji
 * httpOnly, a strona przechodzi pod adres z ?dalej=… (domyślnie /pulpit — zakładka „Mecze”).
 * Zalogowanego od razu przekierowuje dalej.
 * Pod formularzem: InstalacjaAppki (link do .apk na Androida albo instrukcja PWA na iOS).
 * Używany przez: AppShell („Zaloguj się”), wylogowanie (components/vm/use-sesja.ts).
 * Uwagi:
 * - „Załóż konto” prowadzi do /rejestracja (konto czeka potem na akceptację admina).
 * - „Nie pamiętam hasła”: appka nie wysyła jeszcze maili, więc zamiast linku jest informacja,
 *   że hasło resetuje administrator (karta zawodnika → „Resetuj hasło”), a zawodnik zmienia je
 *   potem w /ustawienia. Reset mailem odłożony do własnej domeny (Etap 09).
 * - ?dalej przyjmujemy tylko jako ścieżkę w tej appce (zaczyna się od jednego „/”), żeby
 *   link z logowaniem nie mógł przekierować na obcą stronę.
 */
import { useEffect, useRef, useState, type FormEvent } from "react"
import { ArrowRight, CircleAlert } from "lucide-react"
import { HasloLogowania, TloLogowania } from "@/components/vm/tlo-logowania"
import { EscoLogo } from "@/components/vm/esco-logo"
import { RamaGoscia } from "@/components/vm/rama-goscia"
import { InstalacjaAppki } from "@/components/vm/instalacja-appki"

const DOMYSLNIE_DALEJ = "/pulpit"
const POPRAWNY_MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

function adresDalej(): string {
  const d = new URLSearchParams(window.location.search).get("dalej")
  return d && d.startsWith("/") && !d.startsWith("//") && !d.startsWith("/\\") ? d : DOMYSLNIE_DALEJ
}

export default function LogowaniePage() {
  const [mail, setMail] = useState("")
  const [haslo, setHaslo] = useState("")
  const [pokazHaslo, setPokazHaslo] = useState(false)
  const [probowano, setProbowano] = useState(false)
  const [wysylanie, setWysylanie] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const [zapomniane, setZapomniane] = useState(false)
  const poleMail = useRef<HTMLInputElement>(null)
  const poleHaslo = useRef<HTMLInputElement>(null)

  // Ktoś już zalogowany (np. wrócił przyciskiem „wstecz”) — nie pokazujemy mu formularza.
  useEffect(() => {
    let aktywne = true
    fetch("/api/auth/ja", { cache: "no-store" })
      .then((r) => {
        if (aktywne && r.ok) window.location.replace(adresDalej())
      })
      .catch(() => {})
    return () => {
      aktywne = false
    }
  }, [])

  const mailOk = POPRAWNY_MAIL.test(mail.trim())
  const hasloOk = haslo.length > 0
  const zlyMail = probowano && !mailOk
  const zleHaslo = probowano && !hasloOk

  async function zaloguj(e: FormEvent) {
    e.preventDefault()
    setProbowano(true)
    setBlad(null)
    if (!mailOk) return poleMail.current?.focus()
    if (!hasloOk) return poleHaslo.current?.focus()

    setWysylanie(true)
    try {
      const r = await fetch("/api/auth/logowanie", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: mail.trim(), haslo }),
      })
      const dane = (await r.json().catch(() => null)) as { blad?: string } | null
      if (!r.ok) {
        setBlad(dane?.blad ?? "Nie udało się zalogować. Spróbuj ponownie.")
        setWysylanie(false)
        if (r.status === 401) {
          // Czyścimy hasło, ale bez drugiego komunikatu „Wpisz hasło” pod spodem.
          setProbowano(false)
          setHaslo("")
          poleHaslo.current?.focus()
        }
        return
      }
      // Pełne przejście, a nie router.push — nowa strona ma od razu wczytać się z ciasteczkiem sesji.
      window.location.assign(adresDalej())
    } catch {
      setBlad("Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.")
      setWysylanie(false)
    }
  }

  return (
    <RamaGoscia bezPaskow>
      <div className="glog">
      <TloLogowania />
      <main className="gmain">
        <section className="card gkarta" aria-labelledby="logowanie-tytul">
          <span className="glogo"><EscoLogo /></span>
          <span className="lbl">Logowanie</span>
          <h1 id="logowanie-tytul" className="gh1">Witaj ponownie.</h1>

          <form onSubmit={zaloguj} noValidate style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="fl">
              <label htmlFor="l-mail">Adres e-mail</label>
              <input
                ref={poleMail}
                id="l-mail"
                className={`in ${zlyMail ? "err" : ""}`}
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={mail}
                onChange={(e) => setMail(e.target.value)}
                aria-invalid={zlyMail}
                aria-describedby={zlyMail ? "l-mail-blad" : undefined}
              />
              {zlyMail ? (
                <span id="l-mail-blad" className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />Wpisz poprawny adres e-mail.</span>
              ) : null}
            </div>

            <div className="fl">
              <label htmlFor="l-pw">Hasło</label>
              <div style={{ position: "relative" }}>
                <input
                  ref={poleHaslo}
                  id="l-pw"
                  className={`in ${zleHaslo ? "err" : ""}`}
                  type={pokazHaslo ? "text" : "password"}
                  autoComplete="current-password"
                  value={haslo}
                  onChange={(e) => setHaslo(e.target.value)}
                  aria-invalid={zleHaslo}
                  aria-describedby={zleHaslo ? "l-pw-blad" : undefined}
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
              {zleHaslo ? (
                <span id="l-pw-blad" className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />Wpisz hasło.</span>
              ) : null}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <button type="button" className="lk" style={{ fontSize: 14 }} onClick={() => setZapomniane(true)} aria-expanded={zapomniane}>
                Nie pamiętam hasła
              </button>
              {zapomniane ? (
                <span className="mut3" role="status" style={{ fontSize: 13 }}>Napisz do administratora grupy — da Ci hasło tymczasowe. Po zalogowaniu zmienisz je w Ustawieniach.</span>
              ) : null}
            </div>

            {blad ? (
              <span className="er" role="alert" style={{ fontSize: 14 }}><CircleAlert className="i" aria-hidden="true" />{blad}</span>
            ) : null}

            <button type="submit" className="b1" style={{ justifyContent: "space-between" }} disabled={wysylanie}>
              {wysylanie ? "Logowanie…" : "Zaloguj się"}
              <span className="bw"><ArrowRight className="i" aria-hidden="true" /></span>
            </button>
          </form>

          <p className="mut" style={{ margin: 0, fontSize: 15 }}>
            Nie masz konta? <a className="lk" href="/rejestracja">Załóż konto</a>
          </p>
          <InstalacjaAppki />
        </section>

        <HasloLogowania />
      </main>
      </div>
    </RamaGoscia>
  )
}
