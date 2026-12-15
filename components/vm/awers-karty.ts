/**
 * Co to jest: rysunek kolekcjonerskiej karty w układzie 360 × 450, w skali 3:1.
 * Eksportuje: przygotujKarte, DaneKarty i rysujAwers.
 * Używany przez: okno karty zawodnika i eksport do PNG.
 * Uwagi: na ekranie na rysunek nakładamy komponenty Awatar i Koszulka.
 * Do rysowania przekazujemy wyłącznie dane sportowe i nazwę zawodnika.
 */
import { odznaki, statystykiKarty, type WynikiKarty } from "@/lib/odznaki"

export function przygotujKarte(
  { nazwa, pozycja, mecze, mvp, rekord, ostatnie }: WynikiKarty & { nazwa: string; pozycja: number | null },
  rozegrane: number, sezon: string | null, biezacy: boolean,
) {
  const wyniki = { mecze, mvp, rekord, ostatnie }
  const wszystkie = odznaki(wyniki, rozegrane)
  return {
    nazwa, numer: biezacy ? pozycja : null, okres: sezon ? "Sezon " + sezon : "Wszystkie mecze",
    rozegrane, rekord, ostatnie, odznaki: wszystkie,
    wyroznione: wszystkie.filter((o) => o.zdobyta).slice(0, 3).map((o) => o.nazwa + o.wynik),
    statystyki: statystykiKarty(wyniki, rozegrane),
  }
}

export type DaneKarty = ReturnType<typeof przygotujKarte>

const granat = "#0E1433", zloty = "#FFD12A", bialy = "#FFFFFF"

export function rysujAwers(canvas: HTMLCanvasElement, karta: DaneKarty, element: HTMLElement) {
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Brak obsługi canvas")
  ctx.scale(3, 3)
  const styl = getComputedStyle(element)
  const tekst = styl.fontFamily
  const tytul = styl.getPropertyValue("--vm-display") || tekst

  function napis(wartosc: string, x: number, y: number, maks: number, font: string, kolor: string, wyrownanie: CanvasTextAlign = "center") {
    ctx!.font = font
    ctx!.textAlign = wyrownanie
    ctx!.fillStyle = kolor
    ctx!.fillText(wartosc, x, y, maks)
  }

  ctx.fillStyle = granat
  ctx.fillRect(0, 0, 360, 450)
  // Linie boiska w perspektywie i ukośne pasy jak na koszulce.
  ctx.fillStyle = "#2442D6"
  ctx.fill(new Path2D("M0 126L360 48V153L0 231Z"))
  ctx.fillStyle = zloty
  ctx.fill(new Path2D("M0 235L360 157V164L0 242Z M0 247L360 169V171L0 249Z"))
  ctx.strokeStyle = "#ffffff42"
  ctx.lineWidth = 1.5
  ctx.stroke(new Path2D("M0 160L360 82 M0 195L360 117 M27 120L107 208 M253 71L333 159"))
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(21 + i * 7, 21, 4, 17)
  }
  napis("ESCO", 46, 38, 88, "italic 700 24px " + tytul, bialy, "left")
  napis(karta.okres.toUpperCase(), 339, 35, 202, "700 13px " + tekst, zloty, "right")

  // Trzy identyczne panele piłki wokół miejsca na inicjały.
  ctx.save()
  ctx.translate(180, 137)
  ctx.fillStyle = zloty
  ctx.strokeStyle = granat
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(0, 0, 80, 0, 2 * Math.PI)
  ctx.fill()
  ctx.stroke()
  ctx.clip()
  for (let i = 0; i < 3; i++) {
    ctx.stroke(new Path2D("M0 0Q-63 -16 -56 -64 M-52 -5Q-78 -33 -63 -66"))
    ctx.rotate(2 * Math.PI / 3)
  }
  ctx.restore()

  const czesci = karta.nazwa.trim().split(/\s+/)
  const imie = czesci.length > 1 ? czesci.shift() : null
  if (imie) napis(imie, 180, 250, 294, "500 22px " + tytul, "#C9D3F1")
  napis(czesci.join(" ").toUpperCase(), 180, imie ? 289 : 273, 320, "700 39px " + tytul, bialy)

  const liczba = karta.wyroznione.length
  if (!liczba) napis("Jeszcze bez odznak", 180, 342, 300, "500 15px " + tekst, "#C9D3F1")
  karta.wyroznione.forEach((nazwa, i) => {
    const x = 180 + (i - (liczba - 1) / 2) * 112
    ctx.save()
    ctx.translate(x, 323)
    ctx.fillStyle = zloty
    ctx.fill(new Path2D("M0 -15L4 -5L15 -5L6 2L9 13L0 7L-9 13L-6 2L-15 -5L-4 -5Z"))
    ctx.restore()
    napis(nazwa, x, 359, 106, "600 13px " + tekst, bialy)
  })
  ctx.fillStyle = zloty
  ctx.fillRect(0, 378, 360, 72)
  karta.statystyki.forEach(({ wartosc, nazwa }, i) => {
    const x = 60 + i * 120
    napis(wartosc, x, 414, 108, "700 30px " + tytul, granat)
    napis(nazwa.toUpperCase(), x, 433, 108, "700 11px " + tekst, granat)
  })
  ctx.fillStyle = "#0e143349"
  for (const x of [120, 240]) ctx.fillRect(x, 394, 1, 40)
  return { ctx, tekst, tytul }
}
