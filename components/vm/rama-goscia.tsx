"use client"

/**
 * Rama ekranów gościa (nowy wygląd) — nagłówek z kolorowym paskiem i stopka
 *
 * Co to jest: układ stron dla niezalogowanych (logowanie, później strona startowa i rejestracja),
 * przeniesiony z prototypu Start.dc.html. Prostszy od AppShell: bez nawigacji, wyszukiwarki
 * i dolnego paska.
 * Eksportuje: RamaGoscia({ children, prawa?, bezNaglowka? }).
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi: daje klasę `vm` (tokeny i motyw) i ToastProvider, tak jak AppShell.
 * bezNaglowka — logowanie i rejestracja mają film w tle od samej góry ekranu, a logo jest w karcie.
 */
import type { ReactNode } from "react"
import { EscoLogo } from "./esco-logo"
import { ToastProvider } from "./ui"

export function RamaGoscia({ children, prawa, bezNaglowka }: { children: ReactNode; prawa?: ReactNode; bezNaglowka?: boolean }) {
  return (
    <div className="vm gosc">
      <ToastProvider>
        {bezNaglowka ? null : (
        <header className="ghdr">
          <div className="ghdri">
            <span className="brand" aria-label="ESCO VolleyManager">
              <span className="brlogo"><EscoLogo /></span>
              <span className="brsep" aria-hidden="true" />
              <span className="brtx" aria-hidden="true"><b>VOLLEY</b>MANAGER</span>
            </span>
            <span style={{ flex: 1 }} />
            {prawa}
          </div>
        </header>
        )}
        {children}
        <footer className="gfoot">
          <div className="gfooti">
            <span className="brtx">VOLLEYMANAGER</span>
            <span>Grupa siatkarska ESCO Jaworze</span>
          </div>
        </footer>
      </ToastProvider>
    </div>
  )
}
