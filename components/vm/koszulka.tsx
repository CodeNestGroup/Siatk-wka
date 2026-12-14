/**
 * Koszulka siatkarska na bilecie zawodnika.
 *
 * Eksportuje: WzorKoszulki (wspólne kształty i cieniowanie SVG) i Koszulka (jeden numer).
 * Używany przez: SkladBoisko w sklad-boisko.tsx. Kolory zawodników i rezerwy pochodzą z CSS.
 */
const KROJ = "M36 5Q50 9 64 5L84 13Q88 15 90 21L98 39L81 47L77 39L79 87Q50 92 21 87L23 39L19 47L2 39L10 21Q12 15 16 13Z"

export function WzorKoszulki({ id }: { id: string }) {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
      <defs>
        <linearGradient id={id + "-faldy"}>
          <stop stopColor="#0d1b51" stopOpacity=".22" />
          <stop offset=".14" stopColor="#fff" stopOpacity=".16" />
          <stop offset=".22" stopColor="#162150" stopOpacity=".16" />
          <stop offset=".36" stopColor="#fff" stopOpacity=".08" />
          <stop offset=".6" stopColor="#fff" stopOpacity="0" />
          <stop offset=".79" stopColor="#0d1b51" stopOpacity=".22" />
          <stop offset=".88" stopColor="#fff" stopOpacity=".08" />
          <stop offset="1" stopColor="#112359" stopOpacity=".24" />
        </linearGradient>
        <path id={id + "-obrys"} d={KROJ} />
        <g id={id}>
          <use href={`#${id}-obrys`} fill="currentColor" stroke="#1b2b61" strokeOpacity=".32" strokeWidth="1.8" />
          <use href={`#${id}-obrys`} fill={`url(#${id}-faldy)`} />
          <path fill="#142661" opacity=".08" d="M25 29l8 17-8-10 5 31-7 12zM76 28l-9 17 7-6-4 42 7-9zM22 86l18-14-6 10 29-8-17 10z" />
          <path d="M4 36l16 7m76-7-16 7M15 16l18-7m52 7L67 9" stroke="#3149b3" strokeWidth="5" />
          <path d="M34 6Q50 1 66 6Q62 20 50 21Q38 20 34 6Z" fill="#233986" />
          <path d="M39 7Q50 10 61 7Q50 23 39 7Z" fill="#8597da" />
          <path d="M22 84Q50 89 78 84" stroke="#142661" strokeOpacity=".2" strokeWidth="2" fill="none" />
        </g>
      </defs>
    </svg>
  )
}

export function Koszulka({ wzor, numer, wolna = false }: { wzor: string; numer: number | string; wolna?: boolean }) {
  const rezerwa = typeof numer === "string"
  return (
    <svg className={`bo-koszulka${rezerwa ? " bo-rezerwowy" : ""}`} viewBox="0 0 100 94" aria-hidden="true">
      {wolna
        ? <use href={`#${wzor}-obrys`} fill="currentColor" stroke="var(--bo-obrys)" strokeWidth="3" strokeDasharray="7 5" />
        : <use className="bo-material" href={`#${wzor}`} />}
      <text x="50" y={rezerwa ? 62 : 66} textAnchor="middle" fill="var(--bo-numer, #101e4c)" fontWeight="700" fontSize={rezerwa ? numer.length > 2 ? 24 : 34 : 39} letterSpacing="-1">{numer}</text>
    </svg>
  )
}
