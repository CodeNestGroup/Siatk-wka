"use client"

/**
 * Wymuszenie zmiany hasła — pełnoekranowa nakładka
 *
 * Co to jest: zasłania cały ekran po zalogowaniu, gdy zawodnik ma hasło tymczasowe od admina
 * (players.must_change_password → sesja `zmien_haslo`). Jedyny przycisk prowadzi do
 * /ustawienia#haslo, gdzie od razu ustawia się kursor w polu „Nowe hasło”.
 * Eksportuje: WymusZmianeHasla().
 * Używany przez: components/vm/app-shell.tsx (poza /ustawienia).
 * Uwagi:
 * - Bez przycisku „Zamknij” — przejść dalej można tylko zmieniając hasło. To przypomnienie
 *   w interfejsie, nie zabezpieczenie: API działa normalnie (hasło tymczasowe i tak jest ważne).
 * - Reszta strony dostaje `inert` w AppShell, więc Tab nie ucieka za nakładkę.
 */
import { useEffect, useRef } from "react"
import Link from "next/link"
import { ArrowRight, KeyRound } from "lucide-react"
import { useBlokadaPrzewijania } from "./ui"

export function WymusZmianeHasla() {
  const przycisk = useRef<HTMLAnchorElement>(null)
  useBlokadaPrzewijania(true)
  useEffect(() => przycisk.current?.focus(), [])

  return (
    <div className="wzh-nak" role="alertdialog" aria-modal="true" aria-labelledby="wzh-t" aria-describedby="wzh-o">
      <div className="wzh-k">
        <span className="wzh-ik" aria-hidden="true"><KeyRound className="i" /></span>
        <h2 id="wzh-t" className="wzh-h">Ustaw własne hasło</h2>
        <p id="wzh-o" className="wzh-p">
          Logujesz się hasłem tymczasowym od administratora. Zanim zaczniesz, zmień je na własne —
          zajmie to chwilę.
        </p>
        <Link ref={przycisk} href="/ustawienia#haslo" className="b1" style={{ justifyContent: "space-between", textDecoration: "none" }}>
          Zmień hasło
          <span className="bw"><ArrowRight className="i" aria-hidden="true" /></span>
        </Link>
      </div>
    </div>
  )
}
