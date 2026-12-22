/**
 * ZgloszeniaEkran — lista zgłoszeń grup na darmowy miesiąc (/admin/zgloszenia)
 *
 * Eksportuje: ZgloszeniaEkran. Props: `lista` (z lib/admin-zgloszenia.ts), null = tabeli nie ma jeszcze w bazie.
 * Używany przez: app/admin/zgloszenia/page.tsx.
 * Uwagi: bez stanu i efektów, komponent serwerowy.
 */
import { Mail } from "lucide-react"
import type { ZgloszenieGrupy } from "@/lib/admin-zgloszenia"

const kiedy = (iso: string) => new Date(iso).toLocaleString("pl-PL", {
  timeZone: "Europe/Warsaw", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
})

export function ZgloszeniaEkran({ lista }: { lista: ZgloszenieGrupy[] | null }) {
  return (
    <section className="card tdo" aria-labelledby="zgh">
      <div className="tdoh"><h1 id="zgh" className="h3">Zgłoszenia grup</h1></div>
      {lista?.length ? (
        <ul className="tdol">
          {lista.map((z) => (
            <li key={z.id} className="tdoi">
              <span className="tdot">
                <b>{z.grupa || "Grupa bez nazwy"}</b>
                <small style={{ overflowWrap: "anywhere" }}>{z.imie}, {z.email}</small>
                <small>Zawodnicy: {z.ile}. Wysłano {kiedy(z.od)}</small>
              </span>
              <a className="b2 sm" href={`mailto:${encodeURIComponent(z.email)}`} aria-label={`Napisz do: ${z.imie}${z.grupa ? ", " + z.grupa : ""}`}>
                <Mail className="i" aria-hidden="true" />Napisz
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tdo0">
          {lista ? "Nie ma jeszcze żadnych zgłoszeń." : "Zgłoszenia nie są jeszcze włączone. Uruchom w Supabase plik supabase/zgloszenia-grup.sql."}
        </p>
      )}
    </section>
  )
}
