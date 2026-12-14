/**
 * Koszulka siatkarska na bilecie zawodnika.
 *
 * Eksportuje: WzorKoszulki (wspólny krój i światło SVG) i Koszulka (jeden numer).
 * Używany przez: SkladBoisko w sklad-boisko.tsx. Motyw i stan miejsca określają kolory w CSS.
 */
export function WzorKoszulki({ id }: { id: string }) {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
      <defs>
        <path id={id} d="M37 5Q50 9 63 5L80 12Q84 14 86 18L96 37Q97 39 95 40L80 47Q78 48 77 46L75 42L78 85Q78 88 75 88Q50 91 25 88Q22 88 22 85L25 42L23 46Q22 48 20 47L5 40Q3 39 4 37L14 18Q16 14 20 12Z" />
        <linearGradient id={id + "-swiatlo"}>
          <stop stopColor="#122769" stopOpacity=".16" />
          <stop offset=".13" stopColor="#fff" stopOpacity=".2" />
          <stop offset=".225" stopColor="#203376" stopOpacity=".14" />
          <stop offset=".34" stopColor="#fff" stopOpacity=".12" />
          <stop offset=".62" stopColor="#fff" stopOpacity="0" />
          <stop offset=".78" stopColor="#192352" stopOpacity=".17" />
          <stop offset=".88" stopColor="#fff" stopOpacity=".06" />
          <stop offset="1" stopColor="#203378" stopOpacity=".2" />
        </linearGradient>
        <g id={id + "-stroj"}>
          <use href={`#${id}`} fill={`url(#${id}-swiatlo)`} />
          <path d="M21 13L36 7M79 13L64 7M6 35L23 43M94 35L77 43" fill="none" stroke="currentColor" strokeWidth="4" />
          <path d="M35 5Q50 2 65 5Q63 16 50 20Q37 16 35 5Z" fill="currentColor" />
          <path d="M40 7Q50 10 60 7Q57 13 50 15Q43 13 40 7Z" fill="#fff" opacity=".55" />
          <path d="M24 84Q50 87 76 84" stroke="currentColor" strokeOpacity=".24" strokeWidth="2" fill="none" />
        </g>
      </defs>
    </svg>
  )
}

export function Koszulka({ wzor, numer, wolna = false }: { wzor: string; numer: number | string; wolna?: boolean }) {
  const rezerwa = typeof numer === "string"
  return (
    <svg className={`bo-koszulka${rezerwa ? " bo-rezerwowy" : ""}`} viewBox="0 0 100 94" aria-hidden="true">
      <g className="bo-material">
        <use
          href={`#${wzor}`} fill="var(--bo-tkanina)" stroke="currentColor" strokeLinejoin="round"
          strokeOpacity={wolna ? 1 : .45} strokeWidth={wolna ? 2.8 : 1.6} strokeDasharray={wolna ? "7 6" : undefined}
        />
        {!wolna && <use href={`#${wzor}-stroj`} />}
      </g>
      <text x="50" y={rezerwa ? 65 : 67} textAnchor="middle" fill="var(--bo-numer)" fontWeight="550" fontSize={rezerwa ? numer.length > 2 ? 26 : 34 : 39} letterSpacing="-1">{numer}</text>
    </svg>
  )
}
