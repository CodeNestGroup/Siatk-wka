/**
 * Co to jest: rysunek kolekcjonerskiej karty w układzie 360 × 450, w skali 3:1.
 * Eksportuje: przygotujKarte, DaneKarty, ZNAKI, rysujAwers i pobierzKarte.
 * Używany przez: okno karty zawodnika i eksport do PNG.
 * Uwagi: na ekranie na rysunek nakładamy komponenty Awatar i Koszulka.
 * Do rysowania przekazujemy wyłącznie dane sportowe i nazwę zawodnika.
 */
import { KROJ, LAMOWKI } from "./koszulka"
import { inicjaly } from "./use-sesja"
import { odznaki, statystykiKarty, type WynikiKarty } from "@/lib/odznaki"

export function przygotujKarte(
  { nazwa, pozycja, mecze, mvp, mvpRazem, rekord, ostatnie }: WynikiKarty & { nazwa: string; pozycja: number | null },
  rozegrane: number, sezon: string | null, biezacy: boolean, zMvp: boolean,
) {
  const wyniki = { mecze, mvp, mvpRazem, rekord, ostatnie }
  const wszystkie = odznaki(wyniki, rozegrane, zMvp)
  return {
    nazwa, numer: biezacy ? pozycja : null, okres: sezon ? "Sezon " + sezon : "Wszystkie mecze",
    rozegrane, rekord, ostatnie, odznaki: wszystkie,
    wyroznione: wszystkie.filter((o) => o.zdobyta).slice(0, 3),
    statystyki: statystykiKarty(wyniki, rozegrane, zMvp),
  }
}

export type DaneKarty = ReturnType<typeof przygotujKarte>

// Te same ścieżki na płótnie i w ikonach SVG na rewersie.
export const ZNAKI = {
  gwiazda: "M0 -15L4 -5L15 -5L6 2L9 13L0 7L-9 13L-6 2L-15 -5L-4 -5Z",
  tarcza: "M0 -15L13 -10V-2Q13 9 0 15Q-13 9 -13 -2V-10Z M-9 0L-6 -3L-2 1L6 -7L9 -4L-2 7Z",
  piorun: "M1 -15H12L3 -3H12L-7 16L-3 3H-12Z",
  medal: "M-14 -15H-5L0 -7L5 -15H14L7 -5H-7Z M0 -4A10 10 0 1 1 0 16A10 10 0 1 1 0 -4Z",
  boisko: "M-15 -10H15V10H-15Z M-12 -7V7H-2V-7Z M2 -7V7H12V-7Z",
}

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

  const napis = (wartosc: string, x: number, y: number, maks: number, font: string, kolor: string, wyrownanie: CanvasTextAlign = "center") => {
    ctx.font = font
    ctx.textAlign = wyrownanie
    ctx.fillStyle = kolor
    ctx.fillText(wartosc, x, y, maks)
  }

  ctx.fillStyle = granat
  ctx.fillRect(0, 0, 360, 450)
  // Linie boiska w perspektywie i ukośne pasy jak na koszulce.
  ctx.fillStyle = "#ffffff14"
  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 12 - y; x++) {
      ctx.fillRect(6 + x * 6, 66 + y * 6, 2, 2)
      ctx.fillRect(352 - x * 6, 245 - y * 6, 2, 2)
    }
  }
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
  karta.wyroznione.forEach(({ znak, nazwa, wynik, kolor }, i) => {
    const x = 180 + (i - (liczba - 1) / 2) * 112
    ctx.save()
    ctx.translate(x, 323)
    ctx.fillStyle = kolor ?? zloty
    ctx.fill(new Path2D(ZNAKI[znak]), "evenodd")
    ctx.restore()
    napis(nazwa + wynik, x, 359, 106, "600 13px " + tekst, bialy)
  })
  ctx.fillStyle = zloty
  ctx.fillRect(0, 378, 360, 72)
  // Dwie albo trzy liczby (bez MVP, gdy grupa wyłączyła głosowanie) na równe części.
  const szer = 360 / karta.statystyki.length
  karta.statystyki.forEach(({ wartosc, nazwa }, i) => {
    const x = szer * (i + .5)
    napis(wartosc, x, 414, 108, "700 30px " + tytul, granat)
    napis(nazwa.toUpperCase(), x, 433, 108, "700 11px " + tekst, granat)
  })
  ctx.fillStyle = "#0e143349"
  for (let i = 1; i < karta.statystyki.length; i++) ctx.fillRect(szer * i, 394, 1, 40)
  return { ctx, tekst, tytul }
}

// W pliku dorysowujemy dwa elementy, które na ekranie są komponentami React.
function narysujPNG(karta: DaneKarty, element: HTMLElement) {
  const canvas = document.createElement("canvas")
  const { ctx, tekst, tytul } = rysujAwers(canvas, karta, element)
  ctx.fillStyle = granat
  ctx.beginPath()
  ctx.arc(180, 137, 57.6, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = bialy
  ctx.textAlign = "center"
  ctx.font = "700 57.6px " + tytul
  ctx.fillText(inicjaly(karta.nazwa), 180, 157, 107)

  if (karta.numer != null) {
    ctx.translate(223.2, 162)
    ctx.scale(.612, .612)
    ctx.strokeStyle = granat
    ctx.lineJoin = "round"
    ctx.lineWidth = 2
    const kroj = new Path2D(KROJ)
    ctx.fill(kroj)
    ctx.stroke(kroj)
    ctx.lineWidth = 5
    ctx.stroke(new Path2D(LAMOWKI))
    ctx.fillStyle = granat
    ctx.font = "750 39px " + tekst
    ctx.fillText(String(karta.numer), 50, 67, 51)
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Brak obrazu PNG")), "image/png")
  })
}

export async function pobierzKarte(karta: DaneKarty, element: HTMLElement) {
  await document.fonts.ready
  const blob = await narysujPNG(karta, element)
  const nazwa = ("karta-" + karta.nazwa + "-" + karta.okres).toLowerCase()
    .replace(/ł/g, "l").normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/-$/, "") + ".png"

  if (navigator.share && navigator.canShare && matchMedia("(pointer: coarse)").matches) {
    try {
      const dane = { files: [new File([blob], nazwa, { type: blob.type })] }
      if (navigator.canShare(dane)) {
        await navigator.share(dane)
        return
      }
    } catch (blad) {
      // Anulowanie przez użytkownika nie powinno uruchamiać pobierania.
      if (blad instanceof Error && blad.name === "AbortError") return
    }
  }
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = nazwa
  link.click()
  // Safari może jeszcze odczytywać obraz po powrocie z click().
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
