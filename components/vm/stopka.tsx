/**
 * Stopka aplikacji — sponsorzy i dokumenty
 *
 * Co to jest: stopka na dole każdego ekranu po zalogowaniu (wstawiana w AppShell, w <main>,
 * więc na telefonie nie chowa się pod dolnym paskiem zakładek).
 * Eksportuje: Stopka.
 * Używany przez: components/vm/app-shell.tsx.
 * Uwagi: lista sponsorów i dokumenty to na razie szkielet — treści dokumentów są w przygotowaniu
 * (app/regulamin, app/polityka-prywatnosci, app/rodo). Nowego sponsora dopisz do SPONSORZY.
 */
import Link from "next/link"

const SPONSORZY = ["ESCO"]
export const DOKUMENTY = [
  { href: "/regulamin", l: "Regulamin" },
  { href: "/polityka-prywatnosci", l: "Polityka prywatności" },
  { href: "/rodo", l: "RODO" },
]

export function Stopka() {
  return (
    <footer className="vstp">
      <div className="vstps">
        <span className="lbl">Sponsorzy</span>
        <ul>{SPONSORZY.map((s) => <li key={s}>{s}</li>)}</ul>
      </div>
      <nav className="vstpd" aria-label="Dokumenty">
        {DOKUMENTY.map((d) => <Link key={d.href} href={d.href} className="lk">{d.l}</Link>)}
      </nav>
      <p className="mut3">© {new Date().getFullYear()} ESCO VolleyManager</p>
    </footer>
  )
}
