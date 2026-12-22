"use client"

/**
 * usePrzeciaganie — przeciąganie wierszy listy myszą i palcem
 *
 * Co to jest: obsługa przestawiania na ekranie Zawodnicy w panelu admina. Własna, bo przeciąganie
 * wbudowane w przeglądarkę (draggable) nie działa na dotyk w iPhonie.
 * Eksportuje: usePrzeciaganie(onUpusc, zablokowane), typ Cel.
 * Robi: zwraca przeciągany wiersz (`id`), miejsce upuszczenia (`cel`), ref dymka z nazwiskiem i `chwyc` do onPointerDown.
 * Używany przez: app/admin/zawodnicy/zawodnicy-admina-ekran.tsx.
 * Uwagi:
 * - Wiersze mają data-zid, sekcje data-zsek. Uchwyt ma data-uchwyt i touch-action: none.
 * - Palcem łapie się tylko za uchwyt, żeby lista dalej się przewijała. Myszą za cały wiersz.
 * - Ruch zaczyna się po 6 px, więc zwykłe kliknięcie nadal otwiera kartę zawodnika.
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react"

/** Przed wierszem `id`, za nim (`za`) albo na końcu sekcji (id = null). */
export type Cel = { sekcja: string; id: string | null; za: boolean }

const PROG = 6
const BRZEG = 70 // tyle px od krawędzi okna strona zaczyna się sama przewijać

export function usePrzeciaganie(onUpusc: (id: string, cel: Cel) => void, zablokowane: boolean) {
  const [id, setId] = useState<string | null>(null)
  const [cel, setCel] = useState<Cel | null>(null)
  const dymek = useRef<HTMLDivElement>(null)
  const sprzataj = useRef<(() => void) | null>(null)
  const upusc = useRef(onUpusc)
  useEffect(() => { upusc.current = onUpusc })
  useEffect(() => () => sprzataj.current?.(), [])

  const chwyc = useCallback((e: RPointerEvent, idWiersza: string) => {
    if (zablokowane || e.button !== 0 || !e.isPrimary) return
    const element = e.target as Element
    if (element.closest("[data-bez-ciagniecia]") || (e.pointerType !== "mouse" && !element.closest("[data-uchwyt]"))) return
    sprzataj.current?.()
    const start = { x: e.clientX, y: e.clientY }, wskaznik = e.pointerId
    let poz = start, ruszyl = false, ostatni: Cel | null = null, klatka = 0

    const szukajCelu = () => {
      const pod = document.elementFromPoint(poz.x, poz.y)
      const sekcja = pod?.closest<HTMLElement>("[data-zsek]")
      const wiersz = pod?.closest<HTMLElement>("[data-zid]")
      let c: Cel | null = null
      if (sekcja && wiersz) {
        const r = wiersz.getBoundingClientRect()
        c = { sekcja: sekcja.dataset.zsek!, id: wiersz.dataset.zid!, za: poz.y > r.top + r.height / 2 }
      } else if (sekcja) c = { sekcja: sekcja.dataset.zsek!, id: null, za: true }
      if (c?.id === ostatni?.id && c?.za === ostatni?.za && c?.sekcja === ostatni?.sekcja) return
      ostatni = c
      setCel(c)
    }
    const petla = () => {
      const dol = window.innerHeight - poz.y
      const krok = poz.y < BRZEG ? -(BRZEG - poz.y) / 5 : dol < BRZEG ? (BRZEG - dol) / 5 : 0
      if (krok) { window.scrollBy(0, krok); szukajCelu() }
      const d = dymek.current
      // Na telefonie dymek nie może wyjechać za prawą krawędź.
      if (d) d.style.transform = `translate(${Math.min(poz.x + 14, window.innerWidth - d.offsetWidth - 8)}px, ${poz.y - 22}px)`
      klatka = requestAnimationFrame(petla)
    }
    const ruch = (ev: PointerEvent) => {
      if (ev.pointerId !== wskaznik) return
      poz = { x: ev.clientX, y: ev.clientY }
      if (!ruszyl) {
        if (Math.hypot(poz.x - start.x, poz.y - start.y) < PROG) return
        ruszyl = true
        setId(idWiersza)
        klatka = requestAnimationFrame(petla)
      }
      szukajCelu()
    }
    const koniec = () => {
      window.removeEventListener("pointermove", ruch)
      window.removeEventListener("pointerup", pusc)
      window.removeEventListener("pointercancel", koniec)
      window.removeEventListener("keydown", klawisz)
      cancelAnimationFrame(klatka)
      sprzataj.current = null
      setId(null)
      setCel(null)
    }
    // Po puszczeniu myszy przeglądarka wysyła jeszcze kliknięcie, które otworzyłoby kartę zawodnika.
    const polknijKlik = () => {
      const stop = (ev: Event) => { ev.preventDefault(); ev.stopPropagation() }
      window.addEventListener("click", stop, { capture: true, once: true })
      setTimeout(() => window.removeEventListener("click", stop, true), 0)
    }
    const pusc = (ev: PointerEvent) => {
      if (ev.pointerId !== wskaznik) return
      const c = ostatni
      koniec()
      if (!ruszyl) return
      polknijKlik()
      if (c && c.id !== idWiersza) upusc.current(idWiersza, c)
    }
    const klawisz = (ev: KeyboardEvent) => { if (ev.key === "Escape") koniec() }
    window.addEventListener("pointermove", ruch)
    window.addEventListener("pointerup", pusc)
    window.addEventListener("pointercancel", koniec)
    window.addEventListener("keydown", klawisz)
    sprzataj.current = koniec
  }, [zablokowane])

  return { id, cel, dymek, chwyc }
}
