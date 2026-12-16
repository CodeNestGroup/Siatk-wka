/**
 * Co to jest: zasady podziału składu głównego na dwie drużyny.
 * Eksportuje: Druzyna, WyborDruzyny, zaDuzoPrzypiec, poprawnyPodzial i losujZoltych.
 * Używany przez: lib/admin-mecze.ts, lib/mecze.ts i widoki drużyn.
 * Uwagi: 1 = żółta, 2 = niebieska. Serwer weryfikuje podgląd przed publikacją.
 */
export type Druzyna = 1 | 2
export type WyborDruzyny = { id: string; przypiecie: Druzyna | null }

export function zaDuzoPrzypiec(sklad: WyborDruzyny[]) {
  const limit = Math.ceil(sklad.length / 2)
  return [1, 2].some((d) => sklad.filter((o) => o.przypiecie === d).length > limit)
}

/** Po walidacji przypięć wystarczy wylosować żółtych. Reszta składu gra w niebieskiej. */
export function losujZoltych(sklad: WyborDruzyny[]) {
  const zolci = sklad.filter((o) => o.przypiecie === 1).map((o) => o.id)
  const wolni = sklad.filter((o) => o.przypiecie === null).map((o) => o.id)
  const polowa = Math.floor(sklad.length / 2)
  // Przy nieparzystym składzie losujemy stronę z dodatkową osobą, chyba że określają ją przypięcia.
  const minimum = Math.max(polowa, zolci.length)
  const maksimum = Math.min(Math.ceil(sklad.length / 2), zolci.length + wolni.length)
  const cel = Math.random() < 0.5 ? minimum : maksimum
  const brakuje = cel - zolci.length
  for (let i = 0; i < brakuje; i++) {
    const indeks = Math.floor(Math.random() * wolni.length)
    zolci.push(wolni.splice(indeks, 1)[0])
  }
  return zolci
}

/** Podgląd musi obejmować dokładnie bieżący skład i respektować wszystkie przypięcia. */
export function poprawnyPodzial(sklad: WyborDruzyny[], zolci: unknown): zolci is string[] {
  if (!Array.isArray(zolci) || Math.abs(2 * zolci.length - sklad.length) > 1) return false
  const ids = new Set(sklad.map((o) => o.id))
  const wybrani = new Set(zolci)
  return wybrani.size === zolci.length && zolci.every((id) => ids.has(id)) &&
    sklad.every((o) => !o.przypiecie || wybrani.has(o.id) === (o.przypiecie === 1))
}
