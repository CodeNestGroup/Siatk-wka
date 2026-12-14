/**
 * Koszulka siatkarska na bilecie zawodnika.
 *
 * Eksportuje: WzorKoszulki (wspólny kontur SVG) i Koszulka (jeden numer).
 * Używany przez: SkladBoisko w sklad-boisko.tsx. Motyw i stan miejsca określają kolory w CSS.
 */
export function WzorKoszulki({ id }: { id: string }) {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
      <defs>
        <path id={id} d="M37 6Q50 11 63 6L80 13Q84 15 86 19L95 36Q96 39 93 41L82 47Q79 49 77 46L76 44L78 85Q78 89 74 89H26Q22 89 22 85L24 44L23 46Q21 49 18 47L7 41Q4 39 5 36L14 19Q16 15 20 13Z" />
      </defs>
    </svg>
  )
}

export function Koszulka({ wzor, numer, wolna = false }: { wzor: string; numer: number | string; wolna?: boolean }) {
  const rezerwa = typeof numer === "string"
  return (
    <svg className={`bo-koszulka${rezerwa ? " bo-rezerwowy" : ""}`} viewBox="0 0 100 94" aria-hidden="true">
      <g className="bo-material" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round">
        <use href={`#${wzor}`} fill="var(--bo-tkanina)" strokeDasharray={wolna ? "7 6" : undefined} />
        {!wolna && <path d="M37 6Q50 30 63 6M8 32L24 41M92 32L76 41" fill="none" />}
      </g>
      <text x="50" y="66" textAnchor="middle" fill="var(--bo-numer)" fontWeight="500" fontSize={rezerwa ? numer.length > 2 ? 26 : 35 : 40} letterSpacing="-1">{numer}</text>
    </svg>
  )
}
