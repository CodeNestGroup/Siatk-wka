/**
 * Co to jest: stan składu meczu — „12/12 Komplet” i pasek, w którym jeden odcinek to jedno miejsce.
 * Eksportuje: StanSkladu.
 * Używany przez: app/admin/pulpit-admina-ekran.tsx, app/admin/mecze/sklad-admina.tsx.
 * Uwagi: wspólny, bo Pulpit i Mecze miały osobne paski w różnych kolorach. Style .ss-* w nowy-wyglad.css.
 * `trwajaZapisy={false}` (mecz rozegrany lub odwołany) ukrywa „Brakuje…” — nie ma już kogo szukać.
 */
export function StanSkladu({ zajete, pojemnosc, rezerwa = 0, trwajaZapisy = true }: { zajete: number; pojemnosc: number; rezerwa?: number; trwajaZapisy?: boolean }) {
  const wolne = Math.max(0, pojemnosc - zajete)
  return (
    <div className="ss">
      <div className="ss-stan">
        <span className="num">{zajete}<small>/{pojemnosc}</small></span>
        {!wolne ? <b data-ton="ok">Komplet</b>
          : trwajaZapisy ? <b data-ton="wait">Brakuje {wolne} {wolne === 1 ? "osoby" : "osób"}</b> : null}
        {rezerwa ? <span className="ss-rez">Rezerwa: {rezerwa}</span> : null}
      </div>
      {/* Dla czytnika to samo mówi tekst wyżej. */}
      <div className="ss-miejsca" aria-hidden="true">
        {Array.from({ length: pojemnosc }, (_, i) => <i key={i} data-zaj={i < zajete} style={{ animationDelay: Math.min(i, 11) * 25 + "ms" }} />)}
      </div>
    </div>
  )
}
