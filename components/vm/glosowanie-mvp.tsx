"use client"

/**
 * Głosowanie na MVP meczu — sekcja w szczegółach rozegranego meczu (nowy wygląd)
 *
 * Co to jest: blok „Głosowanie na MVP meczu” z prototypu (Main.dc.html, md.vote*): zawodnik ze
 * składu wybiera kandydata (pigułki) i klika „Oddaj głos”; po głosie widzi, kto prowadzi, i może
 * głos zmienić. Pozostali (rezerwa, nieobecni) widzą tylko aktualnego lidera.
 * Eksportuje: GlosowanieMvp({ idMeczu, wToku, onLider, onGlos? }).
 *   `onGlos` — po zapisanym głosie (pulpit chowa wtedy przypomnienie „Wymaga Twojej uwagi”).
 * Używany przez: components/vm/szczegoly-meczu.tsx (od rozpoczęcia nieodwołanego meczu).
 * Uwagi:
 * - Stan i reguły liczy serwer (/api/mecze/[id]/mvp, lib/mvp.ts) — tak samo jak stara appka,
 *   bo obie piszą do tej samej tabeli. Tu tylko wyświetlamy i wysyłamy wybór.
 * - Prototyp ma termin końca głosowania; stara appka go nie ma (głos można zmienić zawsze),
 *   więc zostajemy przy zasadach starej appki i nie pokazujemy terminu.
 * - `onLider` przekazuje id prowadzącego do listy składu (podpis „MVP meczu” przy nazwisku).
 */
import { useEffect, useState } from "react"
import { Check, CircleCheck, Star } from "lucide-react"
import type { StanMvp } from "@/lib/mvp"
import { PrzyciskAkcji, useAkcja } from "./przycisk-akcji"
import { useToast } from "./ui"

const odmianaGlosow = (n: number) => (n === 1 ? "głos" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "głosy" : "głosów")

export function GlosowanieMvp({ idMeczu, wToku, onLider, onGlos }: { idMeczu: string; wToku: boolean; onLider: (id: string | null) => void; onGlos?: () => void }) {
  const toast = useToast()
  const [stan, setStan] = useState<StanMvp | null>(null)
  const [blad, setBlad] = useState(false)
  const [wybor, setWybor] = useState<string | null>(null)
  const [zmieniam, setZmieniam] = useState(false)
  const akcja = useAkcja()

  function przyjmij(s: StanMvp) {
    setStan(s)
    // Lider tylko przy jednoznacznym prowadzeniu — przy remisie nikt nie dostaje podpisu na liście.
    const [a, b] = s.wyniki
    onLider(a && (!b || b.glosy < a.glosy) ? a.id : null)
  }

  // Pulpit zmienia wToku w chwili końca meczu. Otwarte okno pobiera wtedy
  // uprawnienia i kandydatów z serwera, bez własnego zegara i odpytywania w pętli.
  useEffect(() => {
    let anulowane = false
    setBlad(false)
    fetch(`/api/mecze/${idMeczu}/mvp`, { cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()) as StanMvp) : Promise.reject(r.status)))
      .then((s) => { if (!anulowane) przyjmij(s) })
      .catch(() => { if (!anulowane) setBlad(true) })
    return () => { anulowane = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idMeczu, wToku])

  async function glosuj() {
    if (!wybor || akcja.zajety || !stan) return
    akcja.start()
    try {
      const r = await fetch(`/api/mecze/${idMeczu}/mvp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ naKogo: wybor }) })
      const dane = (await r.json().catch(() => null)) as (StanMvp & { blad?: string }) | null
      if (!r.ok || !dane || dane.blad) {
        toast("err", dane?.blad ?? "Nie udało się zapisać głosu. Spróbuj ponownie.")
        await akcja.blad()
        return
      }
      const na = stan.kandydaci.find((k) => k.id === wybor)?.nazwa ?? "zawodnika"
      await akcja.potwierdz() // przycisk znika razem z listą kandydatów, więc najpierw potwierdzenie
      przyjmij(dane)
      onGlos?.()
      setZmieniam(false)
      setWybor(null)
      toast("ok", `Głos na zawodnika ${na} został zapisany.`)
    } catch {
      toast("err", "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.")
      await akcja.blad()
    } finally {
      akcja.koniec()
    }
  }

  if (blad) return <Ramka><p className="mut3" style={{ margin: "8px 0 0", fontSize: 14 }}>Nie udało się wczytać głosowania. Odśwież stronę, aby spróbować ponownie.</p></Ramka>
  if (!stan || stan.stan === "brak") return null

  if (stan.stan === "przed") {
    return (
      <Ramka>
        <p className="mut" style={{ margin: "8px 0 0", fontSize: 14 }}>Głosowanie ruszy po zakończeniu meczu, o {stan.koniec}. Głosują zawodnicy ze składu głównego.</p>
      </Ramka>
    )
  }

  const [lider, drugi] = stan.wyniki
  const remis = !!lider && !!drugi && drugi.glosy === lider.glosy
  const prowadzi = !lider ? null : remis ? stan.wyniki.filter((w) => w.glosy === lider.glosy).map((w) => w.nazwa).join(", ") : lider.nazwa
  const notka = stan.glosow ? `${stan.glosow} ${odmianaGlosow(stan.glosow)} · głosują zawodnicy ze składu` : "Głosują zawodnicy ze składu głównego"
  const mojKandydat = stan.kandydaci.find((k) => k.id === stan.mojGlos)?.nazwa ?? stan.wyniki.find((w) => w.id === stan.mojGlos)?.nazwa
  const wybieram = stan.moge && (!stan.mojGlos || zmieniam)

  return (
    <Ramka notka={notka}>
      {wybieram ? (
        <>
          <div role="group" aria-label="Kandydaci do MVP" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
            {stan.kandydaci.map((k) => (
              <button key={k.id} type="button" className={`pill ${wybor === k.id ? "on" : ""}`} aria-pressed={wybor === k.id} onClick={() => setWybor(k.id)}>
                {k.nazwa}
              </button>
            ))}
            {stan.kandydaci.length === 0 ? <p className="mut3" style={{ margin: 0, fontSize: 14 }}>W składzie nie ma innych zawodników.</p> : null}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", marginTop: 14 }}>
            <PrzyciskAkcji faza={akcja.faza} ikona={Check} gotowe="Głos oddany" disabled={!wybor} onClick={() => void glosuj()}>
              {zmieniam ? "Zmień głos" : "Oddaj głos"}
            </PrzyciskAkcji>
            {zmieniam ? <button type="button" className="lk" onClick={() => { setZmieniam(false); setWybor(null) }}>Anuluj</button> : null}
          </div>
        </>
      ) : stan.moge ? (
        <p style={{ margin: "12px 0 0", display: "flex", alignItems: "flex-start", gap: 8, fontSize: 15 }}>
          <CircleCheck className="i ok" aria-hidden="true" style={{ flex: "none", marginTop: 3 }} />
          <span>
            Głos{mojKandydat ? ` na ${mojKandydat}` : ""} został zapisany. {remis ? `Remis: ${prowadzi}.` : `Obecnie prowadzi: ${prowadzi}.`}{" "}
            <button type="button" className="lk" onClick={() => { setZmieniam(true); setWybor(stan.mojGlos) }}>Zmień głos</button>
          </span>
        </p>
      ) : (
        <p style={{ margin: "12px 0 0", display: "flex", alignItems: "flex-start", gap: 8, fontSize: 15 }}>
          <Star className="i" aria-hidden="true" style={{ flex: "none", marginTop: 3 }} />
          {prowadzi ? <span>{remis ? "Remis: " : "MVP meczu: "}{prowadzi}</span> : <span className="mut">Nikt jeszcze nie zagłosował.</span>}
        </p>
      )}
    </Ramka>
  )
}

function Ramka({ children, notka }: { children: React.ReactNode; notka?: string }) {
  return (
    <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid var(--ln)" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <h3 className="h3">Głosowanie na MVP meczu</h3>
        {notka ? <span className="mut3" style={{ fontSize: 13 }}>{notka}</span> : null}
      </div>
      {children}
    </div>
  )
}
