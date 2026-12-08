/**
 * Jak to działa — scena obok formularza rejestracji
 *
 * Co to jest: ciemna scena (.stage.gst) z animowanym kreskowym boiskiem (piłka odbijana nad siatką)
 * i trzema krokami: załóż konto → admin akceptuje → zapisy na mecze.
 * Eksportuje: JakToDziala({ gotowe }) — `gotowe` (konto założone) odhacza krok 1 i podświetla krok 2.
 * Używany przez: app/rejestracja/page.tsx.
 * Uwagi:
 * - Bez tej sceny karta formularza stała przy lewej krawędzi szerokiego .gmain, a reszta była pusta.
 * - Animacja to sam CSS (klasy .jtd-* w app/nowy-wyglad.css): ruch poziomy liniowy, pionowy
 *   z przyspieszeniem w dół, więc tor wychodzi parabolą. Przy prefers-reduced-motion stoi w miejscu.
 * - Nowe konto czeka na akceptację admina — krok 2 mówi to wprost, żeby nikt nie był zaskoczony.
 */
import { Check } from "lucide-react"

const KROKI = [
  { t: "Załóż konto", d: "Imię i nazwisko, e-mail i hasło. Zajmie minutę." },
  { t: "Admin akceptuje", d: "Zalogujesz się, gdy administrator zatwierdzi konto." },
  { t: "Zapisuj się na mecze", d: "Skład i rezerwa, przypomnienia, depozyt, głosowanie na MVP." },
]

export function JakToDziala({ gotowe = false }: { gotowe?: boolean }) {
  const biezacy = gotowe ? 1 : 0
  return (
    <section className="stage gst" aria-labelledby="jtd-tytul">
      <div className="jtd">
        <svg className="jtd-boisko" viewBox="0 0 600 330" role="img" aria-label="Animacja: piłka odbijana nad siatką">
          <defs><clipPath id="jtd-pilka"><circle cx="100" cy="70" r="18" /></clipPath></defs>
          <g className="jtd-linie" fill="none" stroke="currentColor" strokeLinecap="round">
            <path pathLength={1} d="M20 300H580" strokeWidth="3" />
            <path pathLength={1} d="M200 300v10M400 300v10" strokeWidth="3" />
            <path pathLength={1} d="M300 300V140" strokeWidth="4" />
            <path pathLength={1} d="M296 146h8v74h-8z" strokeWidth="2" />
            <path pathLength={1} d="M296 164h8M296 182h8M296 200h8" strokeWidth="1.5" opacity=".6" />
            {/* Zawodnicy w przyjęciu dolnym — ręce wyciągnięte do piłki */}
            <path pathLength={1} d="M62 232v36l-12 32M62 268l12 32M62 244l26 12" strokeWidth="4" />
            <path pathLength={1} d="M538 232v36l12 32M538 268l-12 32M538 244l-26 12" strokeWidth="4" />
          </g>
          <circle className="jtd-glowa" cx="62" cy="218" r="12" />
          <circle className="jtd-glowa" cx="538" cy="218" r="12" />
          <g className="jtd-x">
            <ellipse className="jtd-cien" cx="100" cy="301" rx="18" ry="4" />
            <g className="jtd-y">
              {/* Piłka jak prawdziwa siatkówka: żółta z trzema niebieskimi panelami w spirali (bez logo). */}
              <g className="jtd-obrot">
                <circle cx="100" cy="70" r="18" fill="#FFD12A" />
                <g clipPath="url(#jtd-pilka)" fill="none" strokeLinecap="round">
                  {[0, 120, 240].map((k) => (
                    <g key={k} transform={`rotate(${k} 100 70)`}>
                      <path d="M100 70C104 60 112 55 121 55" stroke="#2442D6" strokeWidth="8" />
                      <path d="M100 70C92 73 87 81 87 91" stroke="#B88A00" strokeWidth="1" opacity=".55" />
                    </g>
                  ))}
                </g>
                <circle cx="100" cy="70" r="18" fill="none" stroke="#0A1240" strokeWidth="1.5" />
              </g>
              <ellipse cx="94" cy="63" rx="6" ry="4" fill="#fff" opacity=".35" transform="rotate(-30 94 63)" />
            </g>
          </g>
        </svg>

        <div className="jtd-tx">
          <span className="jtd-lbl">Jak to działa</span>
          <h2 id="jtd-tytul" className="jtd-h">Od rejestracji do pierwszego meczu</h2>
          <ol className="jtd-kroki">
            {KROKI.map((k, i) => {
              const stan = i < biezacy ? "ok" : i === biezacy ? "on" : ""
              return (
                <li key={k.t} className={stan} aria-current={i === biezacy ? "step" : undefined}>
                  <span className="jtd-nr" aria-hidden="true">{stan === "ok" ? <Check className="i" /> : i + 1}</span>
                  <span><b>{k.t}</b><small>{k.d}</small></span>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
