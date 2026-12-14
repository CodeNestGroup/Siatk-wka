/**
 * Koszulka siatkarska na bilecie zawodnika.
 *
 * Eksportuje: WzorKoszulki (wspólne kształty i cieniowanie SVG) i Koszulka (jeden numer).
 * Używany przez: SkladBoisko w sklad-boisko.tsx. Kolor materiału pochodzi z CSS.
 */
const KROJ = "M37 5Q50 8 63 5L84 13Q88 15 90 21L98 39L81 47L77 39L79 87Q50 93 21 87L23 39L19 47L2 39L10 21Q12 15 16 13Z"

export function WzorKoszulki({ id }: { id: string }) {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
      <defs>
        <linearGradient id={id + "-faldy"}>
          <stop stopColor="#0d1b51" stopOpacity=".42" />
          <stop offset=".14" stopColor="#fff" stopOpacity=".28" />
          <stop offset=".22" stopColor="#162150" stopOpacity=".32" />
          <stop offset=".32" stopColor="#fff" stopOpacity=".18" />
          <stop offset=".55" stopColor="#fff" stopOpacity="0" />
          <stop offset=".72" stopColor="#1c366d" stopOpacity=".13" />
          <stop offset=".8" stopColor="#0d1b51" stopOpacity=".45" />
          <stop offset=".88" stopColor="#fff" stopOpacity=".08" />
          <stop offset="1" stopColor="#112359" stopOpacity=".37" />
        </linearGradient>
        <linearGradient id={id + "-dol"} x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".28" />
          <stop offset=".4" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#18216a" stopOpacity=".2" />
        </linearGradient>
        <path id={id + "-obrys"} d={KROJ} />
        <g id={id}>
          <path d={KROJ} fill="currentColor" stroke="#1b2b61" strokeOpacity=".36" strokeWidth="1.5" />
          <path d={KROJ} fill={`url(#${id}-dol)`} />
          <path d={KROJ} fill={`url(#${id}-faldy)`} />
          <path fill="#142661" opacity=".14" d="M25 29l8 17-8-10 5 31-7 12zM76 28l-9 17 7-6-4 42 7-9zM22 86l18-14-6 10 29-8-17 10z" />
          <path fill="#193eb3" d="M36 5L15 13Q11 15 9 23L32 14Z M64 5L85 13Q89 15 91 23L68 14Z M2 39L19 47L22 40L5 32Z M98 39L81 47L78 40L95 32Z" />
          <path d="M6 31l16 7m72-7-16 7M14 18l16-6m56 6-16-6" fill="none" stroke="#ffce1d" strokeWidth="2.8" />
          <path d="M34 6Q50 1 66 6Q63 19 50 21Q37 19 34 6Z" fill="#192963" />
          <path d="M39 7Q50 10 61 7Q50 23 39 7Z" fill="#5066b0" />
          <path d="M35 6Q50 28 65 6" fill="none" stroke="#ffdb4f" strokeWidth="2.2" />
          <path d="M22 84Q50 89 78 84" stroke="#142661" strokeOpacity=".36" strokeWidth="1.8" fill="none" />
        </g>
      </defs>
    </svg>
  )
}

export function Koszulka({ wzor, numer, wolna = false }: { wzor: string; numer: number; wolna?: boolean }) {
  return (
    <svg className="bo-koszulka" viewBox="0 0 100 94" aria-hidden="true">
      {wolna
        ? <use href={`#${wzor}-obrys`} fill="#fff" fillOpacity=".42" stroke="#53391d" strokeOpacity=".72" strokeWidth="3" strokeDasharray="7 5" />
        : <use href={`#${wzor}`} />}
      <text x="50" y="67" textAnchor="middle" fill="#101e4c" fontWeight="800" fontSize="39" letterSpacing="-1">{numer}</text>
    </svg>
  )
}
