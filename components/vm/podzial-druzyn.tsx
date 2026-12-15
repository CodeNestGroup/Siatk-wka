/**
 * Co to jest: zapisany podział składu głównego, wspólny dla zawodnika i admina.
 * Eksportuje: PodzialDruzyn.
 * Używany przez: szczegoly-meczu.tsx i panel losowania w /admin/mecze.
 * Uwagi: po awansie z rezerwy zawodnik czeka na kolejne losowanie bez drużyny.
 */
import type { Druzyna } from "@/lib/druzyny"

type Osoba = { id: string; nazwa: string; druzyna: Druzyna | null; ja?: boolean }

export function PodzialDruzyn({ sklad }: { sklad: Osoba[] }) {
  if (!sklad.some((o) => o.druzyna)) return null

  function grupa(numer: Druzyna | null, nazwa: string) {
    const osoby = sklad.filter((o) => o.druzyna === numer)
    if (!numer && !osoby.length) return null
    return (
      <div className="druzyna" data-druzyna={numer ?? 0}>
        <h4><span>{nazwa}</span><span className="tn">{osoby.length}</span></h4>
        <ul aria-label={nazwa}>
          {osoby.map((o) => (
            <li key={o.id} className={o.ja ? "druzyna-ja" : undefined}>
              {o.nazwa}{o.ja && <span> (Ty)</span>}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div className="podzial-druzyn">
      {grupa(1, "Drużyna żółta")}
      {grupa(2, "Drużyna niebieska")}
      {grupa(null, "Bez drużyny")}
    </div>
  )
}
