/**
 * Tekst z klikalnymi linkami
 *
 * Co to jest: zamienia adresy http(s) w zwykłym tekście na linki otwierane w nowej karcie.
 * Eksportuje: TekstZLinkami({ tekst }).
 * Używany przez: app/ogloszenia/ogloszenia-ekran.tsx, app/admin/ogloszenia/ogloszenia-admina-ekran.tsx.
 * Uwagi: tylko treść ogłoszeń, które pisze admin. Komentarzy zawodników celowo nie zamieniamy na linki.
 *   Klasa .lk się tu nie nadaje: ma nowrap, więc długi adres wychodził poza ekran telefonu.
 */
const ADRES = /(https?:\/\/[^\s<>"„”]+)/i

/** Kropka, przecinek czy nawias zamykający zdanie nie należą do adresu; nawias otwarty w adresie (Wikipedia) zostaje. */
function bezKonca(adres: string) {
  let a = adres
  for (;;) {
    const z = a.at(-1) ?? ""
    const zbedny = ".,;:!?".includes(z) || (z === ")" && a.split(")").length > a.split("(").length) || (z === "]" && a.split("]").length > a.split("[").length)
    if (!zbedny) return a
    a = a.slice(0, -1)
  }
}

export function TekstZLinkami({ tekst }: { tekst: string }) {
  return tekst.split(ADRES).map((x, i) => {
    if (i % 2 === 0) return x
    const a = bezKonca(x)
    return (
      <span key={i}>
        <a href={a} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", textUnderlineOffset: 3, overflowWrap: "anywhere" }}>{a}</a>
        {x.slice(a.length)}
      </span>
    )
  })
}
