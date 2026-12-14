/**
 * Koszulka siatkarska na bilecie zawodnika i w szczegółach meczu.
 *
 * Eksportuje: WzorKoszulki (wspólny krój SVG) i Koszulka (jeden numer).
 * Używany przez: SkladBoisko i ListaSkladu w sklad-boisko.tsx. Motyw i stan miejsca określają kolory w CSS.
 */
import { useId } from "react"

export function WzorKoszulki({ id }: { id: string }) {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
      <defs>
        <path id={id} d="M37 5Q50 9 63 5L80 12Q84 14 86 18L96 37Q97 39 95 40L80 47Q78 48 77 46L75 42L78 85Q78 88 75 88Q50 91 25 88Q22 88 22 85L25 42L23 46Q22 48 20 47L5 40Q3 39 4 37L14 18Q16 14 20 12Z" />
        <g id={id + "-stroj"}>
          <path d="M7 33L24 41M93 33L76 41" fill="none" stroke="currentColor" strokeWidth="5" />
          <path d="M36 6Q38 16 50 20Q62 16 64 6" fill="none" stroke="currentColor" strokeWidth="5" />
        </g>
      </defs>
    </svg>
  )
}

export function Koszulka({ wzor, numer, wolna = false, mvp = false }: { wzor: string; numer: number | string; wolna?: boolean; mvp?: boolean }) {
  const swiatlo = useId()
  const rezerwa = typeof numer === "string"
  return (
    <svg className={`bo-koszulka${mvp ? " bo-mvp" : ""}${rezerwa ? " bo-rezerwowy" : ""}`} viewBox="0 0 100 94" aria-hidden="true">
      <g className="bo-material">
        <use
          href={`#${wzor}`} fill="var(--bo-tkanina)" stroke="currentColor" strokeLinejoin="round"
          strokeOpacity={wolna ? 1 : .45} strokeWidth={wolna ? 2.8 : 1.6} strokeDasharray={wolna ? "7 6" : undefined}
        />
        {!wolna && (
          <>
            <defs>
              <linearGradient id={swiatlo}>
                <stop stopColor="var(--bo-numer)" stopOpacity=".22" />
                <stop offset=".18" stopColor="var(--sf)" stopOpacity=".12" />
                <stop offset=".26" stopColor="var(--bo-numer)" stopOpacity=".15" />
                <stop offset=".46" stopColor="var(--sf)" stopOpacity=".04" />
                <stop offset=".74" stopColor="var(--bo-numer)" stopOpacity=".18" />
                <stop offset=".84" stopColor="var(--sf)" stopOpacity=".1" />
                <stop offset="1" stopColor="var(--bo-numer)" stopOpacity=".24" />
              </linearGradient>
            </defs>
            <use href={`#${wzor}`} fill={`url(#${swiatlo})`} />
            <use href={`#${wzor}-stroj`} />
            <text x="50" y="37" textAnchor="middle" fill="var(--bo-numer)" fontSize="16" fontWeight="900" textLength="48" lengthAdjust="spacingAndGlyphs">ESCO</text>
          </>
        )}
      </g>
      <text x="50" y={wolna ? 62 : 76} textAnchor="middle" fill="var(--bo-numer)" fontWeight="750" fontSize={rezerwa ? numer.length > 2 ? 26 : 34 : 39} letterSpacing="-1">{numer}</text>
    </svg>
  )
}
