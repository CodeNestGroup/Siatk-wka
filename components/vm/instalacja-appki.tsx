"use client"

/**
 * InstalacjaAppki — dodawanie appki do ekranu głównego
 *
 * Co to jest: link „Jak dodać appkę do ekranu głównego?” dla gości oraz karta z przyciskiem w ustawieniach.
 * Robi: sama rozpoznaje urządzenie. iPhone: animowany pokaz na cały ekran (components/vm/pokaz-iphone.tsx), bo Apple
 * nie daje API do instalacji. Android: od razu systemowe okno instalacji, a gdy przeglądarka go nie daje,
 * krótka instrukcja. Komputer: pokaz z dopiskiem, że robi się to na telefonie.
 * W appce uruchomionej z ekranu głównego nie pokazuje nic.
 * Eksportuje: InstalacjaAppki, KartaInstalacji.
 * Używany przez: app/logowanie/page.tsx, app/rejestracja/page.tsx (po założeniu konta),
 * app/ustawienia/ustawienia-ekran.tsx (KartaInstalacji).
 * Uwagi: tryb standalone sprawdzamy dopiero po zamontowaniu (useEffect), żeby render z serwera i pierwszy
 * render w przeglądarce były takie same. Style: .inst2 i .pi-* w app/nowy-wyglad.css.
 */

import { useEffect, useRef, useState, type ReactNode } from "react"
import { SquarePlus, X } from "lucide-react"
import { PokazIphone } from "@/components/vm/pokaz-iphone"
import { useWstecz } from "@/components/vm/use-wstecz"
import { czyZainstalowana, jakiSystem, zainstalujSama, type System } from "@/lib/instalacja"

function InstrukcjaAndroid({ zamknij }: { zamknij: () => void }) {
  const okno = useRef<HTMLDialogElement>(null)
  useEffect(() => { okno.current?.showModal() }, [])
  useWstecz(true, zamknij)
  return (
    <dialog ref={okno} className="inst-and" aria-labelledby="inst-and-t" onCancel={(e) => { e.preventDefault(); zamknij() }} onClick={(e) => { if (e.target === e.currentTarget) zamknij() }}>
      <div>
        <button type="button" className="xb" aria-label="Zamknij" onClick={zamknij}><X size={20} aria-hidden="true" /></button>
        <h2 id="inst-and-t" className="h3">Dodaj appkę do ekranu głównego</h2>
        <ol>
          <li>Otwórz tę stronę w Chrome.</li>
          <li>Stuknij trzy kropki w prawym górnym rogu.</li>
          <li>Wybierz „Dodaj do ekranu głównego” albo „Zainstaluj aplikację”.</li>
        </ol>
      </div>
    </dialog>
  )
}

function useInstalacja(): { zainstalowana: boolean; otworz: () => void; okno: ReactNode } {
  const [zainstalowana, setZainstalowana] = useState(false)
  const [otwarte, setOtwarte] = useState<System | null>(null)
  useEffect(() => { setZainstalowana(czyZainstalowana()) }, [])

  const otworz = async () => {
    const system = jakiSystem()
    if (system === "android" && (await zainstalujSama())) return
    setOtwarte(system)
  }
  const zamknij = () => setOtwarte(null)
  const okno = !otwarte ? null : otwarte === "android" ? <InstrukcjaAndroid zamknij={zamknij} /> : <PokazIphone naKomputerze={otwarte === "komputer"} zamknij={zamknij} />
  return { zainstalowana, otworz, okno }
}

export function InstalacjaAppki() {
  const { zainstalowana, otworz, okno } = useInstalacja()
  if (zainstalowana) return null
  return (
    <div className="inst2">
      <button type="button" className="lk" aria-haspopup="dialog" onClick={otworz}>Jak dodać appkę do ekranu głównego?</button>
      {okno}
    </div>
  )
}

export function KartaInstalacji() {
  const { zainstalowana, otworz, okno } = useInstalacja()
  if (zainstalowana) return null
  return (
    <section className="card inst-karta" aria-labelledby="u-inst">
      <div>
        <h2 id="u-inst" className="h3">Appka na telefonie</h2>
        <p className="mut">Otwieraj ją z ikony, jak każdą inną. Na iPhonie bez tego nie działają powiadomienia.</p>
      </div>
      <button type="button" className="b2" aria-haspopup="dialog" onClick={otworz}><SquarePlus className="i i18" aria-hidden="true" />Dodaj do ekranu głównego</button>
      {okno}
    </section>
  )
}
