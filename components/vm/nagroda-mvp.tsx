"use client"

/**
 * Ekran „Jesteś MVP!” po zamknięciu głosowania
 *
 * Co to jest: pełnoekranowe gratulacje z żółtą koszulką, liczbą głosów i licznikiem tytułów. Pokazuje się raz.
 * Eksportuje: NagrodaMvpOkno({ nagroda }).
 * Używany przez: app/pulpit/page.tsx (dane: lib/mvp.ts, nowaNagrodaMvp).
 * Uwagi:
 * - Obejrzenie zapisujemy przy zamknięciu, nie przy otwarciu: kto w tej chwili zgubi zasięg albo zamknie appkę,
 *   zobaczy gratulacje następnym razem.
 * - Nagroda jest w stanie komponentu, bo zapis odświeża dane strony (siec.tsx) i okno zniknęłoby w pół animacji.
 * - Ruch tylko w CSS (.nm-*); przy „ogranicz ruch” wszystko jest od razu na miejscu.
 */
import { useId, useLayoutEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Star } from "lucide-react"
import type { NagrodaMvp } from "@/lib/mvp"
import { poziomMvp } from "@/lib/odznaki"
import { Koszulka, WzorKoszulki } from "./koszulka"
import { odmiana } from "@/lib/odmiana"
import { MONG } from "./mecz-format"
import { useBlokadaPrzewijania } from "./ui"
import { poZamknieciuOkien, useWstecz } from "./use-wstecz"

export function NagrodaMvpOkno({ nagroda }: { nagroda: NagrodaMvp }) {
  const [n] = useState(nagroda)
  const [otwarte, setOtwarte] = useState(true)
  return otwarte ? <Okno n={n} zamknij={() => setOtwarte(false)} /> : null
}

function Okno({ n, zamknij }: { n: NagrodaMvp; zamknij: () => void }) {
  const okno = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const wzor = useId()
  const poziom = poziomMvp(n.razy)
  useBlokadaPrzewijania(true)
  useWstecz(true, () => koniec())
  useLayoutEffect(() => {
    const d = okno.current!
    d.showModal()
    return () => d.close()
  }, [])

  function koniec(dalej?: string) {
    // keepalive: zapis ma dojść także wtedy, gdy zawodnik od razu przechodzi na kartę.
    void fetch(`/api/mecze/${n.idMeczu}/mvp/odbior`, { method: "POST", keepalive: true }).catch(() => {})
    zamknij()
    if (dalej) poZamknieciuOkien(() => router.push(dalej))
  }

  return (
    <dialog ref={okno} className="nm-okno" aria-labelledby={wzor + "t"} onCancel={(e) => { e.preventDefault(); koniec() }}>
      <div className="nm-tresc">
        <p className="nm-mecz">Mecz {Number(n.data.slice(8))} {MONG[Number(n.data.slice(5, 7)) - 1]}</p>
        <h2 id={wzor + "t"}>Jesteś MVP!</h2>
        <p className="nm-glosy">{n.glosy} z {n.wszystkich} {odmiana(n.wszystkich, "głosu", "głosów", "głosów")} na Ciebie</p>
        <div className="nm-koszulka">
          <WzorKoszulki id={wzor} />
          <Koszulka wzor={wzor} numer={n.numer ?? "MVP"} />
        </div>
        <p className="nm-licznik"><Star className="i" aria-hidden="true" style={{ color: poziom?.kolor }} />MVP ×{n.razy}</p>
        <p className="nm-poziom">
          {n.razy === 1 ? "Pierwszy raz! " : ""}{poziom?.nowy ? `Nowa odznaka: ${poziom.nazwa}` : poziom?.nastepny ? `Do ${poziom.nastepny.doNiej} brakuje ${poziom.nastepny.brakuje}` : poziom?.nazwa}
        </p>
        <button type="button" className="nm-glowny" onClick={() => koniec("/zawodnicy?karta=moja")}>Zobacz swoją kartę</button>
        <button type="button" className="nm-zamknij" onClick={() => koniec()}>Zamknij</button>
      </div>
    </dialog>
  )
}
