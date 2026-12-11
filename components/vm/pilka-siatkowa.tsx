/**
 * Piłka siatkowa (SVG)
 *
 * Co to jest: żółta piłka z niebieskimi pasami (lewy pas od góry, fala przez środek, która przy
 *   prawej krawędzi rozchodzi się w górę i w dół), bez napisów — rysunek wektorowy wzorowany na
 *   zdjęciu klasycznej meczowej piłki od Mateusza. Na niebieskim drobne kropki (perforacja).
 * Eksportuje: PilkaSiatkowa({ className }) — sam <svg>, rozmiar nadaje CSS (szerokość/wysokość).
 * Używany przez: app/logowanie/page.tsx (nakładka „Wczytywanie aplikacji…”),
 *   components/vm/tlo-logowania.tsx (piłka zamiast kropki w „Do zobaczenia na boisku.”).
 * Uwagi:
 * - Id maski, wzoru i cienia z useId — piłka bywa na stronie dwa razy, a powtórzone id w SVG jest niepoprawne.
 * - Zawsze aria-hidden: to ozdoba, tekst obok mówi wszystko.
 */
import { useId } from "react"

export function PilkaSiatkowa({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "")
  const kolo = `pilka-k-${id}`
  const kropki = `pilka-p-${id}`
  const cien = `pilka-c-${id}`
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={kolo}><circle cx="50" cy="50" r="48" /></clipPath>
        <pattern id={kropki} width="2.4" height="2.4" patternUnits="userSpaceOnUse">
          <rect width="2.4" height="2.4" fill="#2142B0" />
          <circle cx="1.2" cy="1.2" r=".45" fill="#14308C" />
        </pattern>
        <radialGradient id={cien} cx="38%" cy="32%" r="72%">
          <stop offset="0" stopColor="#fff" stopOpacity=".28" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#0A1240" stopOpacity=".35" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${kolo})`}>
        <rect width="100" height="100" fill="#F6C400" />
        {/* szwy między żółtymi panelami */}
        <g fill="none" stroke="#D29E00" strokeWidth=".9" strokeLinecap="round">
          <path d="M50 4C52 16 53 26 52 37" />
          <path d="M57 39C64 30 72 24 80 20" />
          <path d="M14 58C20 70 30 82 44 96" />
          <path d="M30 62C42 68 56 70 70 66" />
          <path d="M40 60C46 74 52 86 56 100" />
        </g>
        <g fill={`url(#${kropki})`} stroke="#162F86" strokeWidth=".8" strokeLinejoin="round">
          {/* lewy pas: od góry łukiem do lewej krawędzi */}
          <path d="M26 0H44C30 10 19 24 13 42L0 50V14C8 8 16 3 26 0Z" />
          {/* środkowa fala od lewej do węzła przy prawej krawędzi */}
          <path d="M0 40C14 30 30 33 44 36C58 39 70 42 82 48L86 60C72 59 58 61 44 61C28 61 14 56 0 54Z" />
          {/* prawy pas wzdłuż krawędzi, od góry do węzła */}
          <path d="M64 0H100V62L84 60C88 46 86 32 80 21C76 12 71 5 64 0Z" />
          {/* dolny pas: z węzła w dół */}
          <path d="M80 54L96 58C89 72 81 86 75 100H58C66 86 74 70 80 54Z" />
        </g>
        {/* światło i cień kuli; w nakładce wczytywania ukryte (.pilka-cien), bo tam piłka się obraca, a blask daje ::after */}
        <circle className="pilka-cien" cx="50" cy="50" r="48" fill={`url(#${cien})`} />
      </g>
      <circle cx="50" cy="50" r="48" fill="none" stroke="#0A1240" strokeOpacity=".35" strokeWidth="1.2" />
    </svg>
  )
}
