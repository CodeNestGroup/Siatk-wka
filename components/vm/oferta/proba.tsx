/**
 * Co to jest: zachęta kończąca /o-aplikacji: darmowy miesiąc próbny.
 * Eksportuje: Proba. Używany przez: app/o-aplikacji/page.tsx, między pytaniami a stopką.
 * Robi: kartka z zeszytu z początku strony odlatuje za chmury, a przycisk prowadzi do zgłoszenia (/wyprobuj).
 * Uwagi: lot liczy przeglądarka (animation-timeline w strona.css). Bez obsługi i przy „ogranicz ruch” kartka leży nad tytułem.
 */
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Gwiazdy } from "./chmury"
import { Slowa } from "./slowa"
import { Kreska, pismo } from "./zeszyt"

export function Proba() {
  return (
    <section id="proba" className={`os-sekcja os-proba ${pismo.variable}`} data-sekcja aria-labelledby="h-proba">
      <Gwiazdy />
      <div className="os-proba-kartka" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- ta sama kartka co w scenie z zeszytem */}
        <img src="/img/oferta/zeszyt.webp" width={1240} height={1500} alt="" loading="lazy" decoding="async" />
        <p>
          <b>Piątek 18:00</b>
          <span>Kuba ✓</span>
          <span>Ania ✓</span>
          <span>
            <i className="os-z-skreslony">
              Marek
              <Kreska klasa="os-z-skresl" wys={20} d="M1 12C18 6 30 14 47 9S80 13 99 6C78 10 40 15 6 9C30 7 62 13 96 14" />
            </i>{" "}
            <em>Igor???</em>
          </span>
          <span>Tomek</span>
        </p>
      </div>
      <div className="os-proba-tekst">
        <Slowa id="h-proba" tekst="W piątek znów gracie. Tym razem bez zeszytu." />
        <p data-wejdz=""><strong>Pierwszy miesiąc za darmo.</strong> Potem decydujesz, czy zostajesz.</p>
        <Link className="os-btn os-btn-zolty os-btn-duzy" href="/wyprobuj" data-wejdz="">
          Wypróbuj za darmo <span className="os-btn-ikona"><ArrowUpRight aria-hidden="true" /></span>
        </Link>
      </div>
    </section>
  )
}
