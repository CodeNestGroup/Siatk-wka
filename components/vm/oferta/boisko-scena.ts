/**
 * Co to jest: przelot kamery, boisko i skład w sekcji zapisów na /o-aplikacji.
 * Eksportuje: utworzBoisko — rysuje kadr i zwraca położenie piłki w pikselach CSS.
 * Używany przez: pilka-scena.ts, na tym samym płótnie i kontekście WebGL co piłka.
 * Uwagi: jednostką jest metr, oś Z biegnie wzdłuż boiska. Przelot q kończy
 * się dokładnie w kadrze p = 0, zanim ruszy licznik i najazd na telefon.
 */
import * as T from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { KROJ, LAMOWKI } from "../koszulka"

const { clamp, degToRad, lerp, smoothstep } = T.MathUtils
const nazwiska = [
  "Wrona", "Malinowski", "Pawlak", "Mazur", "Kowalczyk", "Nowicki",
  "Zielińska", "Lis", "Wójcik", "Dudek", "Sikora", "Kur", "Pawłowska",
]
const rzedy = [-7.16, -1.98, 2.85, 7.1]
const szer = 9.8, dl = 18.8 // Pole 9 × 18 i po 40 cm obrzeża.
const slupek = 4.82

function tekstura(w: number, h: number, rysuj: (ctx: CanvasRenderingContext2D) => void) {
  const obraz = document.createElement("canvas")
  obraz.width = w
  obraz.height = h
  const ctx = obraz.getContext("2d")
  if (!ctx) throw new Error("Brak kontekstu do rysowania boiska")
  rysuj(ctx)
  const mapa = new T.CanvasTexture(obraz)
  mapa.colorSpace = T.SRGBColorSpace
  mapa.anisotropy = 4
  return mapa
}

function parkiet() {
  // Paleta i delikatne klepki jak w /img/parkiet.svg na bilecie zawodnika.
  return tekstura(980, 1880, c => {
    c.translate(490, 940)
    const rant = c.createLinearGradient(-490, -940, 490, 940)
    rant.addColorStop(0, "#7592de")
    rant.addColorStop(.52, "#4771d8")
    rant.addColorStop(1, "#3857ae")
    c.fillStyle = rant
    c.fillRect(-490, -940, 980, 1880)
    const pole = c.createLinearGradient(-450, -900, 380, 900)
    pole.addColorStop(0, "#bdd5ff")
    pole.addColorStop(.45, "#9cbafa")
    pole.addColorStop(1, "#819fea")
    c.fillStyle = pole
    c.fillRect(-450, -900, 900, 1800)
    c.fillStyle = "#4269d61a"
    c.fillRect(-450, -300, 900, 600)
    c.save()
    c.beginPath()
    c.rect(-450, -900, 900, 1800)
    c.clip()
    // Ten sam rysunek słojów po każdym wejściu. Po wysłaniu mapy do GPU
    // nie odświeżamy już ani faktury, ani miękkiego odbicia lampy.
    let ziarno = 17
    const los = () => (ziarno = ziarno * 16807 % 2147483647) / 2147483647
    for (let i = 0; i < 80; i++) {
      for (let j = 0; j < 6; j++) {
        const x = -450 - (i * 73 % 201) + j * 201, y = i * 23 - 900
        c.fillStyle = los() < .5 ? "#ffffff12" : "#3556a30c"
        c.fillRect(x, y, 200, 22)
        for (let k = 0; k < 10; k++) {
          c.fillStyle = los() < .5 ? "#ffffff13" : "#3556a30c"
          c.fillRect(x + los() * 110, y + los() * 20, 12 + los() * 78, .6 + los() * 1.6)
        }
      }
    }
    const odbicie = c.createLinearGradient(-450, 0, 450, 360)
    odbicie.addColorStop(0, "#273f922e")
    odbicie.addColorStop(.3, "#ffffff36")
    odbicie.addColorStop(.55, "#ffffff05")
    odbicie.addColorStop(.83, "#ffffff1e")
    odbicie.addColorStop(1, "#192d751f")
    c.fillStyle = odbicie
    c.fillRect(-450, -900, 900, 1800)
    c.restore()
    c.strokeStyle = "#4868bb40"
    c.lineWidth = 10
    c.strokeRect(-450, -900, 900, 1800)
    c.strokeStyle = "#fff"
    c.lineWidth = 8
    c.strokeRect(-450, -900, 900, 1800)
    for (const z of [-300, 0, 300]) {
      c.fillStyle = "#fff"
      c.fillRect(-450, z - 3.5, 900, 7)
    }
    c.strokeStyle = "#ffffffa0"
    c.lineWidth = 3
    c.strokeRect(-488, -938, 976, 1876)
  })
}

// 4 × 4 pola po 512 px. Pierwsza klatka pustego boiska potrzebuje
// tylko małej mapy cieni i znaczników, bez rasteryzacji nazwisk.
function atlasSkladu() {
  return tekstura(2048, 2048, c => {
    const kroj = new Path2D(KROJ), lamowki = new Path2D(LAMOWKI)
    c.scale(2, 2)
    nazwiska.forEach((nazwisko, i) => {
      c.save()
      c.translate(i % 4 * 256, Math.floor(i / 4) * 256)
      koszulka(c, kroj, lamowki, nazwisko, i)
      c.restore()
    })
  })
}

const cien = 0, znacznik = 1
function atlasPodlogi() {
  return tekstura(512, 256, c => {
    const plamka = c.createRadialGradient(128, 128, 0, 128, 128, 124)
    plamka.addColorStop(0, "#0e1e55df")
    plamka.addColorStop(.24, "#12276594")
    plamka.addColorStop(.52, "#192d753d")
    plamka.addColorStop(.8, "#192d750d")
    plamka.addColorStop(1, "#192d7500")
    c.fillStyle = plamka
    c.fillRect(0, 0, 256, 256)
    c.beginPath()
    c.arc(384, 128, 115, 0, Math.PI * 2)
    c.fillStyle = "#ffffff38"
    c.fill()
    c.strokeStyle = "#ffffffc2"
    c.lineWidth = 8
    c.stroke()
  })
}

function koszulka(c: CanvasRenderingContext2D, kroj: Path2D, lamowki: Path2D, nazwisko: string, i: number) {
  const rezerwa = i === 12
  c.save()
  c.translate(43, 9)
  c.scale(1.7, 1.7)
  const tkanina = c.createLinearGradient(0, 0, 100, 0)
  tkanina.addColorStop(0, "#dce8ff")
  tkanina.addColorStop(.2, "#fff")
  tkanina.addColorStop(.28, "#e5eeff")
  tkanina.addColorStop(.48, rezerwa ? "#f3eeff" : "#fff")
  tkanina.addColorStop(.76, "#edf3ff")
  tkanina.addColorStop(.84, "#fff")
  tkanina.addColorStop(1, "#cfddfc")
  c.shadowColor = "#192d755c"
  c.shadowBlur = 16
  c.shadowOffsetY = 10
  c.fillStyle = tkanina
  c.fill(kroj)
  c.shadowColor = "transparent"
  c.strokeStyle = rezerwa ? "#8b5cf6" : "#5874cd"
  c.lineWidth = 1.6
  c.stroke(kroj)
  c.lineWidth = 5
  c.strokeStyle = rezerwa ? "#6d28d9" : "#345bd0"
  c.stroke(lamowki)
  c.textAlign = "center"
  c.font = "bold 47px Arial, sans-serif"
  c.fillStyle = rezerwa ? "#5b21b6" : "#213578"
  c.fillText(rezerwa ? "R1" : String(i + 1), 50, 70, 50)
  c.restore()
  // Długie nazwiska zachowują proporcje liter. Węższe dostają więcej
  // miejsca między plakietkami sąsiadów, zwłaszcza w pierwszym rzędzie.
  c.font = "bold 49px Arial, sans-serif"
  const rozmiar = 49 * Math.min(1, 214 / c.measureText(nazwisko).width)
  c.font = `bold ${rozmiar}px Arial, sans-serif`
  const szerokosc = c.measureText(nazwisko).width + 26
  c.shadowColor = "#192d7570"
  c.shadowBlur = 12
  c.shadowOffsetY = 6
  c.fillStyle = "#fff"
  c.beginPath()
  c.roundRect(128 - szerokosc / 2, 171, szerokosc, 64, 32)
  c.fill()
  c.shadowColor = "transparent"
  c.textAlign = "center"
  c.fillStyle = "#0e1433"
  c.fillText(nazwisko, 128, 203 + rozmiar * .34)
}

function oczka() {
  return tekstura(1728, 180, c => {
    c.fillStyle = "#112459db"
    for (let x = 0; x < 1728; x += 24) c.fillRect(x, 0, 4, 180)
    for (let y = 6; y < 180; y += 24) c.fillRect(0, y, 1728, 4)
    c.fillStyle = "#f4f8ff"
    c.fillRect(0, 172, 1728, 8)
    for (const x of [52, 1664]) c.fillRect(x, 0, 12, 180)
  })
}

function podloze() {
  return tekstura(640, 960, c => {
    c.shadowColor = "#192d755e"
    c.shadowBlur = 55
    c.shadowOffsetY = 20
    c.fillStyle = "#93adeb"
    c.fillRect(124, 104, 392, 752)
    c.shadowBlur = 12
    c.shadowOffsetY = 5
    c.fillRect(124, 104, 392, 752)
  })
}

// Jedno wywołanie dla całej warstwy, także gdy jeden zawodnik dopiero
// się pojawia. Kolor wierzchołka przenosi indywidualne krycie do materiału.
function warstwa(limit: number, kolumny: number, wiersze: number, kolejnosc: number) {
  const geo = new T.BufferGeometry()
  const pozycje = new T.BufferAttribute(new Float32Array(limit * 12), 3).setUsage(T.DynamicDrawUsage)
  const uv = new T.BufferAttribute(new Float32Array(limit * 8), 2).setUsage(T.DynamicDrawUsage)
  const kolory = new T.BufferAttribute(new Float32Array(limit * 16).fill(1), 4).setUsage(T.DynamicDrawUsage)
  const indeksy = []
  for (let i = 0; i < limit * 4; i += 4) indeksy.push(i, i + 2, i + 1, i + 1, i + 2, i + 3)
  geo.setIndex(indeksy)
  geo.setAttribute("position", pozycje)
  geo.setAttribute("uv", uv)
  geo.setAttribute("color", kolory)
  const material = new T.MeshBasicMaterial({
    transparent: true, vertexColors: true, toneMapped: false, depthWrite: false, depthTest: false,
  })
  const obiekt = new T.Mesh(geo, material)
  obiekt.renderOrder = kolejnosc
  obiekt.frustumCulled = false
  let liczba = 0
  const rog = new T.Vector3()

  function dodaj(nr: number, x: number, y: number, z: number, w: number, h: number, alfa: number, obrot?: T.Quaternion) {
    if (alfa <= 0) return
    for (let i = 0; i < 4; i++) {
      const u = i % 2, v = i >> 1
      if (obrot) rog.set((u - .5) * w, (.5 - v) * h, 0).applyQuaternion(obrot)
      else rog.set((u - .5) * w, 0, (v - .5) * h)
      pozycje.setXYZ(liczba, x + rog.x, y + rog.y, z + rog.z)
      uv.setXY(liczba, (nr % kolumny + u) / kolumny, 1 - (Math.floor(nr / kolumny) + v) / wiersze)
      kolory.setW(liczba++, alfa)
    }
  }

  function zamknij(krycie: number) {
    material.opacity = krycie
    obiekt.visible = liczba > 0
    geo.setDrawRange(0, liczba / 4 * 6)
    pozycje.needsUpdate = uv.needsUpdate = kolory.needsUpdate = true
    liczba = 0
  }
  return { obiekt, dodaj, zamknij }
}

// Słupki, ich osłony i dwukolorowe antenki są nieruchome. Łączymy je
// raz, żeby liczba pasków antenek nie wpływała na liczbę wywołań GPU.
function slupki() {
  const czesci: T.BufferGeometry[] = []
  function walec(x: number, r: number, od: number, doY: number, kolor: string) {
    const geo = new T.CylinderGeometry(r, r, doY - od, r < .05 ? 8 : 24)
    geo.translate(x, (od + doY) / 2, 0)
    const barwa = new T.Color(kolor)
    const kolory = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
    for (let i = 0; i < kolory.count; i++) kolory.setXYZ(i, barwa.r, barwa.g, barwa.b)
    geo.setAttribute("color", kolory)
    czesci.push(geo)
  }
  for (const strona of [-1, 1]) {
    const x = strona * slupek
    walec(x, .23, 0, .085, "#213578")
    walec(x, .145, .085, 1.67, "#345bd0")
    walec(x, .148, 1.47, 1.54, "#deebff")
    walec(x, .077, 1.67, 2.43, "#edf3ff")
    for (let i = 0; i < 7; i++) {
      walec(strona * 4.5, .033, 2.43 + i * .12, 2.55 + i * .12, i % 2 ? "#ffffff" : "#2442d6")
    }
  }
  return mergeGeometries(czesci)
}

// Do dopasowania kadru wystarczy obwiednia rzutów narożników. Przy najazdzie
// ekran telefonu zastępuje prostokąt startowy, a ławka trafia pod ostatni rząd.
function kadrowanie(kamera: T.PerspectiveCamera) {
  const punkt = new T.Vector3()
  return (p: number, q: number, czas: number, oddalenie: number, pole: DOMRect, ekran: DOMRect, w: number, h: number) => {
    // Odsłaniamy drugi rząd, zanim pojawi się czwarta koszulka.
    const wznos = smoothstep(clamp((p - .2) / .5, 0, 1) ** .56, 0, 1)
    const telefon = smoothstep(p, .7, .8)
    const oddech = 1 - smoothstep(p, .14, .2)
    const daleko = 1 - smoothstep(q, 0, 1)
    const kat = degToRad(18 + 32 * daleko + 37 * wznos + 35 * telefon + .55 * oddech * Math.sin(czas * .74))
    const azymut = degToRad(27 + 25 * daleko - 21 * wznos - 6 * telefon + 1.4 * oddech * Math.sin(czas * .51))
    const dystans = 25 + 50 * daleko + 16 * wznos + 120 * telefon
    // Jawna orientacja utrzymuje pion boiska również dokładnie nad siatką.
    kamera.rotation.set(-kat, azymut, 0, "YXZ")
    kamera.position.set(0, 0, dystans).applyQuaternion(kamera.quaternion)
    kamera.updateMatrixWorld()

    let lewo = Infinity, prawo = -Infinity, gora = -Infinity, dol = Infinity
    function uwzglednij(x: number, z: number) {
      punkt.set(x, 0, z).applyMatrix4(kamera.matrixWorldInverse)
      punkt.multiplyScalar(-dystans / punkt.z)
      lewo = Math.min(lewo, punkt.x)
      prawo = Math.max(prawo, punkt.x)
      gora = Math.max(gora, punkt.y)
      dol = Math.min(dol, punkt.y)
    }
    for (const x of [-szer / 2, szer / 2]) {
      for (const z of [-dl / 2, dl / 2]) uwzglednij(x, z)
    }
    uwzglednij(-szer / 2 - 3.15 * smoothstep(p, .51, .65), 6.5)
    // Ujemne marginesy pola mogą wykraczać poza okno na małym laptopie.
    const prawa = Math.min(w - 12, pole.right)
    // Samo odsunięcie kamery zniósłby dobór FOV do narożników. W trakcie
    // przelotu zachowujemy więc także zmianę skali wynikającą z odległości.
    const duza = .96 * (1 - .034 * oddalenie) / (1 + 2 * daleko)
      * Math.min((prawa - pole.left) / (prawo - lewo), pole.height / (gora - dol))
    // Zapas nad boiskiem na wyspę telefonu i pod nim na rezerwę.
    // (Claude: większy zapas — przy 23,6 podpis koszulki rezerwowej chował się pod ramką telefonu.)
    const mala = Math.min(ekran.width / 10.6, ekran.height / 26)
    const skala = lerp(duza, mala, telefon)
    const x = lerp((pole.left + prawa - (prawo + lewo) * duza) / 2, ekran.left + ekran.width / 2, telefon)
    const y = lerp(pole.top + (pole.height + (gora + dol) * duza) / 2, ekran.top + ekran.height / 2 - 1.4 * mala, telefon)
    kamera.fov = T.MathUtils.radToDeg(2 * Math.atan(h / (2 * dystans * skala)))
    // Na początku środek pola DOM jest jeszcze pod dolną krawędzią okna.
    kamera.setViewOffset(w, h, w / 2 - x, h / 2 - lerp(y, h * .84, daleko), w, h)
    return { kat, telefon, wznos }
  }
}

export function utworzBoisko() {
  const scena = new T.Scene()
  const kamera = new T.PerspectiveCamera(35, 1, .1, 200)
  const ustawKamere = kadrowanie(kamera)
  const lampa = new T.DirectionalLight(0xfffaf4, 2.55)
  lampa.position.set(-5, 8, 4)
  const kontra = new T.DirectionalLight(0xc5d9ff, 1.65)
  kontra.position.set(6, 3, -6)
  scena.add(lampa, kontra, new T.HemisphereLight(0xf1f6ff, 0x829deb, 1.65))
  const plaszczyzna = new T.PlaneGeometry()
  // Na podłodze poza miejscami zawodników mieszczą się cienie dwóch słupków, siatki i piłki.
  const podloga = warstwa(nazwiska.length + 4, 2, 1, 1)
  podloga.obiekt.material.map = atlasPodlogi()
  const stroje = warstwa(nazwiska.length, 4, 4, 3)
  scena.add(podloga.obiekt, stroje.obiekt)
  const materialy = new Set<T.MeshBasicMaterial | T.MeshStandardMaterial>()
  const geometrie = new Set<T.BufferGeometry>()

  function dodaj(geometria: T.BufferGeometry, kolor: string | T.Texture, kolejnosc = 0) {
    // Kolory z biletu są już w sRGB. Światło studyjne modeluje bryły i rant.
    const material = typeof kolor === "string"
      ? new T.MeshStandardMaterial({ color: kolor, roughness: .48 })
      : new T.MeshBasicMaterial({ map: kolor, toneMapped: false })
    material.transparent = true
    material.depthWrite = geometria !== plaszczyzna
    geometrie.add(geometria)
    materialy.add(material)
    const obiekt = new T.Mesh(geometria, material)
    obiekt.renderOrder = kolejnosc
    scena.add(obiekt)
    return obiekt
  }

  function poziomo(mapa: T.Texture, x: number, y: number, z: number, w: number, h: number, kolejnosc: number) {
    const obiekt = dodaj(plaszczyzna, mapa, kolejnosc)
    obiekt.rotation.x = -Math.PI / 2
    obiekt.position.set(x, y, z)
    obiekt.scale.set(w, h, 1)
    return obiekt
  }

  const grunt = poziomo(podloze(), 0, -.26, 0, 16, 24, -2)
  const podest = dodaj(new T.BoxGeometry(szer, .24, dl), "#486bd0", -1)
  podest.position.y = -.13
  poziomo(parkiet(), 0, 0, 0, szer, dl, 0)

  const siatka = dodaj(plaszczyzna, oczka(), 2)
  siatka.scale.set(2 * slupek, 1, 1)
  siatka.position.y = 1.93
  const tasma = dodaj(new T.BoxGeometry(2 * slupek, .095, .065), "#ffffff", 2)
  tasma.position.y = 2.385
  tasma.material.toneMapped = false
  const maszty = dodaj(slupki(), "#ffffff", 2)
  maszty.material.vertexColors = true

  const lawka = poziomo(tekstura(256, 224, c => {
    c.beginPath()
    c.roundRect(4, 4, 248, 216, 32)
    c.fillStyle = "#dbe6ff"
    c.fill()
    c.lineWidth = 4
    c.strokeStyle = "#7592de"
    c.setLineDash([12, 8])
    c.stroke()
  }), 0, .01, 0, 3, 2.6, 0)
  const punkt = new T.Vector3()
  const pion = new T.Vector3()

  function rysuj(
    renderer: T.WebGLRenderer, p: number, q: number, czas: number, pole: DOMRect, ekran: DOMRect, w: number, h: number,
    wejscie: { oddalenie: number; wysokosc: number } | null, widacPilke: boolean,
  ) {
    const { kat, telefon, wznos } = ustawKamere(p, q, czas, wejscie?.oddalenie ?? 0, pole, ekran, w, h)
    const wysokoscPilki = wejscie?.wysokosc ?? 0
    const krycie = smoothstep(q, 0, .5) * (1 - smoothstep(p, .84, .9))
    const promien = lerp(1.16, .56, smoothstep(p, .2, .52))
    const xPilki = lerp(1.34, 1.37, wznos)
    const zPilki = lerp(1.52, .32, wznos) + .24 * telefon
    punkt.set(xPilki, promien + wysokoscPilki, zPilki).applyMatrix4(kamera.matrixWorldInverse)
    const d = promien * h * kamera.projectionMatrix.elements[5] / -punkt.z
    punkt.applyMatrix4(kamera.projectionMatrix)
    const x = (punkt.x + 1) * w / 2, y = (1 - punkt.y) * h / 2
    if (!krycie) return { x, y, d }

    // Po odbiciach lub na początku przewijania zdążymy wysłać atlas
    // do GPU przed pierwszą koszulką. Obejmuje też wejście w środek strony.
    if (!stroje.obiekt.material.map && (p > 0 || (widacPilke && !wejscie))) {
      stroje.obiekt.material.map = atlasSkladu()
      renderer.initTexture(stroje.obiekt.material.map)
    }

    materialy.forEach(m => { m.opacity = krycie })
    grunt.material.opacity *= 1 - telefon
    podest.visible = telefon < 1
    podloga.dodaj(cien, .06, .01, .28, 12, 1.12, .32)
    for (const x of [-slupek, slupek]) podloga.dodaj(cien, x + .05, .01, .04, 1.35, 1.14, .95)
    if (widacPilke) {
      const rozmycie = 1 + wysokoscPilki * .24
      const nacisk = smoothstep(q, .69, .8) * (1 - smoothstep(p, .84, .865)) / rozmycie ** 2
      podloga.dodaj(cien, xPilki, .03, zPilki, 3.2 * promien * rozmycie, 2.7 * promien * rozmycie, nacisk)
    }
    // W telefonie rezerwa mieści się pod boiskiem, tak jak w SkladBoisko.
    lawka.visible = p > .63
    lawka.material.opacity *= smoothstep(p, .63, .66)
    lawka.position.x = -6.55 * (1 - smoothstep(telefon, .38, 1))
    lawka.position.z = lerp(5.2, 10.85, smoothstep(telefon, 0, .55))

    pion.set(0, 1, 0).applyQuaternion(kamera.quaternion)
    // Najpierw rysujemy spadającą koszulkę, aby po drodze nie przykryła
    // nazwisk z poprzedniego rzędu. Przy wyższej kamerze odsłaniamy taśmę.
    const odSiatki = smoothstep(p, .33, .54)
    for (let i = nazwiska.length - 1; i >= 0; i--) {
      const rezerwa = i === 12
      const start = rezerwa ? .66 : .2 + i * .036
      const t = clamp((p - start) / .03, 0, 1)
      const x = rezerwa ? lawka.position.x : (i % 3 - 1) * 3
      const rzad = Math.floor(i / 3)
      const z = rezerwa ? lawka.position.z : rzedy[rzad] - (rzad === 1 ? odSiatki : 0)
      if (!rezerwa && t < .25) podloga.dodaj(znacznik, x, .025, z, 1.2, 1.2, 1 - smoothstep(t, 0, .25))
      if (!t) continue
      const lot = clamp((t - .72) / .28, 0, 1)
      const upadek = 1 - Math.min(1, t / .72) ** 2
      const wznios = 5.3 * upadek + .32 * 4 * lot * (1 - lot)
      const rozmiar = rezerwa ? 2.58 : lerp(2.85, 3, smoothstep(p, .26, .61))
      // Przy niskiej kamerze dolna krawędź stoi na polu, z góry widać środek koszulki.
      const podniesienie = (rezerwa ? .08 : .42) * rozmiar * Math.cos(kat)
      punkt.set(x, .05, z).addScaledVector(pion, wznios + podniesienie)
      stroje.dodaj(i, punkt.x, punkt.y, punkt.z, rozmiar, rozmiar, smoothstep(t, 0, .2), kamera.quaternion)
      const nacisk = 1 / (1 + wznios * 1.6)
      const podPodpisem = .34 * rozmiar * Math.sin(kat) ** 2
      podloga.dodaj(cien, x, .025, z + podPodpisem, 2.95, 1.14, .73 * nacisk * smoothstep(t, .25, .6))
    }
    podloga.zamknij(krycie)
    stroje.zamknij(krycie)
    renderer.render(scena, kamera)
    return { x, y, d }
  }

  function zwolnij() {
    geometrie.forEach(g => g.dispose())
    materialy.forEach(m => {
      m.map?.dispose()
      m.dispose()
    })
    for (const { obiekt } of [podloga, stroje]) {
      obiekt.geometry.dispose()
      obiekt.material.map?.dispose()
      obiekt.material.dispose()
    }
  }
  return { rysuj, zwolnij }
}
