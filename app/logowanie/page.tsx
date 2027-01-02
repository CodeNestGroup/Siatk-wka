"use client"

/**
 * Logowanie (/logowanie) — nowy wygląd
 *
 * Co to jest: ekran logowania: krótki formularz na spokojnym tle, a obok duży obraz hali (components/vm/hala-logowania.tsx).
 * Na telefonie i w pionowym oknie hala jest u góry, a formularz pod nią.
 * Robi: wysyła e-mail i hasło do POST /api/auth/logowanie; serwer ustawia ciasteczko sesji
 * httpOnly, a strona przechodzi pod adres z ?dalej=… (domyślnie /pulpit — zakładka „Mecze”).
 * Zalogowanego od razu przekierowuje dalej.
 * Pod formularzem: „Załóż konto” i InstalacjaAppki (tylko na ekranach dotykowych, bo appkę dodaje się na telefonie).
 * Używany przez: AppShell („Zaloguj się”), wylogowanie (components/vm/use-sesja.ts).
 * Uwagi:
 * - „Załóż konto” prowadzi do /rejestracja (konto czeka potem na akceptację admina).
 * - Podpowiedź o zapomnianym haśle pokazuje się dopiero po nieudanej próbie, żeby na start było mniej tekstu.
 *   Appka nie wysyła jeszcze maili, więc hasło resetuje administrator (karta zawodnika → „Resetuj hasło”),
 *   a zawodnik zmienia je potem w /ustawienia. Reset mailem odłożony do własnej domeny (Etap 09).
 * - Po udanym logowaniu (i gdy ktoś jest już zalogowany) cały ekran przykrywa nakładka
 *   „Wczytywanie…” z odbijającą się piłką: najpierw formularz się cofa, a granat rozlewa się kołem
 *   od piłki na obrazie hali (zapasowo od przycisku „Zaloguj się”). Formularz dostaje `inert`, więc do przejścia
 *   na /pulpit nie da się już nic zmienić ani wysłać drugi raz. Po powrocie „wstecz” z bfcache strona się
 *   przeładowuje, żeby nakładka nie została na stałe.
 * - Minimalny czas wczytywania: przejście na /pulpit dopiero po MIN_OD_KLIKNIECIA_MS od kliknięcia
 *   i co najmniej MIN_NAKLADKI_MS od pokazania nakładki — przy szybkim necie animacja inaczej
 *   tylko mignęła. Przy „ogranicz ruch” (brak animacji) bez czekania.
 * - ?dalej przyjmujemy tylko jako ścieżkę w tej appce (zaczyna się od jednego „/”), żeby
 *   link z logowaniem nie mógł przekierować na obcą stronę.
 */
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react"
import { CircleAlert, Eye, EyeOff } from "lucide-react"
import { HalaLogowania } from "@/components/vm/hala-logowania"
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

/** Skąd ma się rozlać nakładka: środek piłki na obrazie hali, a gdy nie ma jej na ekranie, elementu zapasowego. */
function punktStartu(zapas?: Element | null): Punkt {
  for (const el of [document.querySelector(".logw-pilka"), zapas]) {
    const r = el?.getBoundingClientRect()
    if (r && r.width > 0 && r.top > 0 && r.top < window.innerHeight) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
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
  const [pomoc, setPomoc] = useState(false)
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
    // Enter w polu e-mail (na telefonie strzałka na klawiaturze) przechodzi do hasła, a nie zgłasza, że go brakuje.
    if (mailOk && !hasloOk && document.activeElement === poleMail.current) return poleHaslo.current?.focus()
    setProbowano(true)
    setBlad(null)
    if (!mailOk) return poleMail.current?.focus()
    if (!hasloOk) {
      setPomoc(true)
      return poleHaslo.current?.focus()
    }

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
          setPomoc(true)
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
      <div className={`logw${wchodzi ? " logw-wyjscie" : ""}`} inert={!!wchodzi}>
        <main className="logw-strona">
          <span className="brand" aria-label="ESCO VolleyManager">
            <span className="brlogo"><EscoLogo /></span>
            <span className="brsep" aria-hidden="true" />
            <span className="brtx" aria-hidden="true"><b>VOLLEY</b>MANAGER</span>
          </span>

          <section className="logw-forma" aria-label="Logowanie">
            <h1>Gramy?</h1>

            <form {...wczesne} onSubmit={zaloguj} noValidate>
              <div className="logw-pole">
                <input
                  ref={poleMail}
                  id="l-mail"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  enterKeyHint="next"
                  spellCheck={false}
                  placeholder=" "
                  value={mail}
                  onChange={(e) => setMail(e.target.value)}
                  aria-invalid={zlyMail}
                  aria-describedby={zlyMail ? "l-mail-blad" : undefined}
                />
                <label htmlFor="l-mail">E-mail</label>
              </div>
              {zlyMail ? (
                <span id="l-mail-blad" className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />Wpisz poprawny adres e-mail.</span>
              ) : null}

              <div className="logw-pole">
                <input
                  ref={poleHaslo}
                  id="l-pw"
                  type={pokazHaslo ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder=" "
                  value={haslo}
                  onChange={(e) => setHaslo(e.target.value)}
                  aria-invalid={zleHaslo}
                  aria-describedby={zleHaslo ? "l-pw-blad" : undefined}
                />
                <label htmlFor="l-pw">Hasło</label>
                <button
                  type="button"
                  className="logw-oko"
                  onClick={() => setPokazHaslo((v) => !v)}
                  aria-label={pokazHaslo ? "Ukryj hasło" : "Pokaż hasło"}
                >
                  {pokazHaslo ? <EyeOff className="i" aria-hidden="true" /> : <Eye className="i" aria-hidden="true" />}
                </button>
              </div>
              {zleHaslo ? (
                <span id="l-pw-blad" className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />Wpisz hasło.</span>
              ) : null}

              {blad ? (
                <span className="er" role="alert"><CircleAlert className="i" aria-hidden="true" />{blad}</span>
              ) : null}
              {pomoc ? (
                <p className="logw-pomoc" role="status">Nie pamiętasz hasła? Napisz do administratora grupy, da Ci tymczasowe.</p>
              ) : null}

              <button ref={przycisk} type="submit" className="logw-wejdz" disabled={wysylanie}>
                {wysylanie ? "Logowanie…" : "Zaloguj się"}
              </button>
            </form>

            <p className="logw-konto">Pierwszy raz? <a href="/rejestracja">Załóż konto</a></p>
            <InstalacjaAppki />
          </section>
        </main>
        <HalaLogowania />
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
