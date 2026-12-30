"use client"

/**
 * Logowanie (/logowanie) — nowy wygląd
 *
 * Co to jest: ekran logowania z prototypu („Witaj ponownie.” na tle hali 3D lub zdjęcia + hasło obok, components/vm/tlo-logowania.tsx).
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
 * - Po udanym logowaniu (i gdy ktoś jest już zalogowany) cały ekran przykrywa nakładka
 *   „Wczytywanie…” z odbijającą się piłką: najpierw karta się cofa, a granat rozlewa się kołem
 *   od małej piłki w haśle „Do zobaczenia na boisku” (na telefonie, gdzie hasła nie ma — od
 *   przycisku „Zaloguj się”), a formularz dostaje `inert` — do przejścia na /pulpit
 *   nie da się już nic zmienić ani wysłać drugi raz. Po powrocie „wstecz” z bfcache strona się
 *   przeładowuje, żeby nakładka nie została na stałe.
 * - Minimalny czas wczytywania: przejście na /pulpit dopiero po MIN_OD_KLIKNIECIA_MS od kliknięcia
 *   i co najmniej MIN_NAKLADKI_MS od pokazania nakładki — przy szybkim necie animacja inaczej
 *   tylko mignęła. Przy „ogranicz ruch” (brak animacji) bez czekania.
 * - ?dalej przyjmujemy tylko jako ścieżkę w tej appce (zaczyna się od jednego „/”), żeby
 *   link z logowaniem nie mógł przekierować na obcą stronę.
 */
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react"
import { ArrowRight, CircleAlert } from "lucide-react"
import { HasloLogowania, TloLogowania } from "@/components/vm/tlo-logowania"
import { EscoLogo } from "@/components/vm/esco-logo"
import { RamaGoscia } from "@/components/vm/rama-goscia"
import { InstalacjaAppki } from "@/components/vm/instalacja-appki"
import { PilkaSiatkowa } from "@/components/vm/pilka-siatkowa"
import { useWczesneDane } from "@/components/vm/use-wczesne-dane"

const DOMYSLNIE_DALEJ = "/pulpit"
const POPRAWNY_MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

// Ile najmniej trwa wczytywanie: od kliknięcia (koło + jeden podskok piłki) i od pojawienia się
// nakładki (żeby koło zdążyło przykryć ekran, gdy serwer odpowiadał długo).
const MIN_OD_KLIKNIECIA_MS = 1000
const MIN_NAKLADKI_MS = 700

type Punkt = { x: number; y: number }

/** Skąd ma się rozlać nakładka: środek małej piłki w haśle, a gdy jej nie widać — elementu zapasowego. */
function punktStartu(zapas?: Element | null): Punkt {
  for (const el of [document.querySelector(".glog-kropka"), zapas]) {
    const r = el?.getBoundingClientRect()
    if (r && r.width > 0) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}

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
  const [wchodzi, setWchodzi] = useState<Punkt | null>(null)
  const przycisk = useRef<HTMLButtonElement>(null)
  const poleMail = useRef<HTMLInputElement>(null)
  const poleHaslo = useRef<HTMLInputElement>(null)
  const wczesne = useWczesneDane(() => {
    setMail(poleMail.current?.value ?? "")
    setHaslo(poleHaslo.current?.value ?? "")
  })

  // Ktoś już zalogowany (np. wrócił przyciskiem „wstecz”) — nie pokazujemy mu formularza.
  useEffect(() => {
    let aktywne = true
    fetch("/api/auth/ja", { cache: "no-store" })
      .then((r) => {
        if (aktywne && r.ok) {
          setWchodzi(punktStartu())
          window.location.replace(adresDalej())
        }
      })
      .catch(() => {})
    // Powrót „wstecz” z bfcache odtworzyłby stronę z nakładką — przeładowujemy, żeby sprawdzić sesję od nowa.
    const poPowrocie = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload()
    }
    window.addEventListener("pageshow", poPowrocie)
    return () => {
      aktywne = false
      window.removeEventListener("pageshow", poPowrocie)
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
    const klikniecie = performance.now()
    try {
      const r = await fetch("/api/auth/logowanie", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: mail.trim(), haslo }),
        signal: AbortSignal.timeout?.(30_000), // bez danych w telefonie „Logowanie…” stało kilka minut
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
      setWchodzi(punktStartu(przycisk.current))
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const teraz = performance.now()
        const czekaj = Math.max(klikniecie + MIN_OD_KLIKNIECIA_MS, teraz + MIN_NAKLADKI_MS) - teraz
        await new Promise((ok) => setTimeout(ok, czekaj))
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
      <div className={`glog${wchodzi ? " glog-wyjscie" : ""}`} inert={!!wchodzi}>
      <TloLogowania />
      <main className="gmain">
        <section className="card gkarta" aria-labelledby="logowanie-tytul">
          <span className="glogo"><EscoLogo /></span>
          <span className="lbl">Logowanie</span>
          <h1 id="logowanie-tytul" className="gh1">Witaj ponownie.</h1>

          <form {...wczesne} onSubmit={zaloguj} noValidate style={{ display: "flex", flexDirection: "column", gap: 18 }}>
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

            <button ref={przycisk} type="submit" className="b1" style={{ justifyContent: "space-between" }} disabled={wysylanie}>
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
      {wchodzi ? <WczytywanieAppki od={wchodzi} /> : null}
    </RamaGoscia>
  )
}

/** Pełnoekranowa nakładka po udanym logowaniu: rozlewa się kołem od punktu `od`, potem
 *  żółto-niebieska piłka odbija się od podłogi (spłaszcza się, cień rośnie i maleje). */
function WczytywanieAppki({ od }: { od: Punkt }) {
  return (
    <div
      className="lwcz"
      role="status"
      aria-live="polite"
      style={{ "--ox": `${od.x}px`, "--oy": `${od.y}px` } as CSSProperties}
    >
      <div className="lwcz-tor" aria-hidden="true">
        <span className="lwcz-cien" />
        <span className="lwcz-pilka"><PilkaSiatkowa /></span>
      </div>
      <p className="lwcz-tx">Wczytywanie aplikacji…</p>
    </div>
  )
}
