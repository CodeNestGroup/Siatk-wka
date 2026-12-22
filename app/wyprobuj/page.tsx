/**
 * Co to jest: publiczna strona /wyprobuj, zgłoszenie grupy na darmowy miesiąc.
 * Eksportuje: stronę i metadane. Używany przez: App Router, przyciski „Wypróbuj za darmo” na /o-aplikacji.
 * Uwagi:
 * - Bez sesji i bez zakładania konta. Nie kierować stąd do /rejestracja: tam dopisuje się zawodnik do grupy ESCO.
 * - Wygląd z /o-aplikacji (klasy os-* z jej strona.css), własne reguły w ./wyprobuj.css.
 */
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { EscoLogo } from "@/components/vm/esco-logo"
import { Chmury } from "@/components/vm/oferta/chmury"
import { FormularzProby } from "./formularz-proby"
import "../o-aplikacji/strona.css"
import "./wyprobuj.css"

export const metadata: Metadata = {
  title: "Wypróbuj za darmo | ESCO VolleyManager",
  description: "Zgłoś swoją grupę siatkarską. Pierwszy miesiąc z VolleyManagerem jest za darmo.",
}

export default function Wyprobuj() {
  return (
    <div className="of os wy">
      <header className="wy-head">
        <Link className="os-logo" href="/o-aplikacji" aria-label="ESCO VolleyManager, strona o aplikacji">
          <span className="os-logo-znak"><EscoLogo /></span>
          <span>VolleyManager</span>
        </Link>
        <Link className="os-lnk" href="/o-aplikacji"><ArrowLeft aria-hidden="true" />Wróć</Link>
      </header>
      <main className="wy-main">
        <div className="wy-tekst">
          <h1>Pierwszy miesiąc za&nbsp;darmo.</h1>
          <p>Powiedz nam, kto gra, a&nbsp;uruchomimy appkę dla Twojej grupy.</p>
        </div>
        <FormularzProby />
      </main>
      <div className="wy-chmury"><Chmury uklad="swit" /></div>
    </div>
  )
}
