/**
 * Co to jest: scena, bohaterowie i ruch filmu ze strony /o-aplikacji (25 s, bez dźwięku).
 * Robi: window.klatka(t, probki) rysuje jedną klatkę z sekundy t. Wszystko zależy tylko od t, więc klatki
 *   można liczyć w dowolnej kolejności i na kilku procesach naraz.
 * Używany przez: film.html, które otwiera licz.mjs.
 * Uwagi:
 * - Czasy wszystkich zdarzeń są w stałej CZAS, kamera w KAMERA, a teksty w CZAT, NAPISY i film.html.
 * - Klatka to średnia z wielu próbek o trochę innym czasie, położeniu obiektywu i słońca. Stąd rozmycie ruchu,
 *   głębia ostrości, miękkie cienie i gładkie krawędzie.
 * - Boisko, koszulki, chmury, piłka i telefon to te same wzory co w appce i na stronie.
 */
import * as T from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js"
import { utworzScene } from "/telefon.js"

const PION = location.search.includes("pion")
const W = PION ? 1080 : 1920, H = PION ? 1920 : 1080, GESTOSC = devicePixelRatio // wymiary sceny i ile pikseli filmu przypada na jeden jej punkt
// Piksel to średnia z wielu próbek, więc tekstury mogą brać ostrzejszy poziom niż zwykle i nie migoczą.
T.ShaderChunk.map_fragment = T.ShaderChunk.map_fragment.replace("texture2D( map, vMapUv )", "texture2D( map, vMapUv, -1.5 )")
document.body.classList.toggle("pion", PION)

const CZAS = {
  uderza: 4.5, // piłka trafia w czat
  lad: i => 5.7 + .165 * i, // i-ta koszulka staje na boisku
  rezerwa: 7.9, // Igor siada na ławce
  odpada: 9.8,
  przesuwa: i => 10.25 + .09 * i,
  wchodzi: 11, wszedl: 11.62,
  ptaszek: i => 13.4 + .065 * i,
  dlug: 14.3, przypomnij: 15.25, zaplacil: 16.25,
  telefon: 17.75,
  powiadomienie: i => 18.7 + .075 * i,
  zaslona: 20.6, odslona: 21.9, zmiana: 21.25,
}
const NAPISY = [
  [0, 4.55, "Organizujesz siatkówkę?", "Organizujesz|siatkówkę?"],
  [5.25, 9.4, "Dodajesz mecz. Zapisują się sami.", "Dodajesz mecz.|Zapisują się sami."],
  [9.75, 13, "Ktoś wypadł? Wchodzi rezerwa.", "Ktoś wypadł?|Wchodzi rezerwa."],
  [13.45, 17.25, "Widzisz, kto nie zapłacił.", "Widzisz,|kto nie zapłacił."],
  [17.8, 20.95, "Zmiana hali? Każdy wie od razu.", "Zmiana hali?|Każdy wie od razu."],
  [21.75, 99, "Pierwszy miesiąc za darmo.", "Pierwszy miesiąc|za darmo."],
]
const PASKI = {
  "p-zapisy": [5.35, 9.45], "p-awans": [11.5, 13.05], "p-dlug": [14.35, 15.4], "p-wyslane": [15.4, 16.3], "p-oddal": [16.3, 17.3],
  "p-ogloszenie": [18.35, 20.95], "p-koniec": [22, 99],
}
// Ujemny czas: wiadomość jest na czacie od początku. Pierwsza klatka filmu to zarazem okładka na stronie.
const CZAT = [
  [-6, "Piotr", "Kto bierze piłkę?"], [-5, "Ewa", "Ja mogę"], [-4, "Ania", "Super było w środę"], [-3, "Ty", "Tomek, brakuje 25 zł"], [-2, "Tomek", "Oddam w piątek"],
  [.4, "Ty", "Kto gra w piątek?"], [.95, "Kuba", "Ja!"], [1.35, "Marek", "Będę"], [1.75, "Ola", "Jest jeszcze miejsce?"],
  [2.15, "Adam", "Odpadam, mam dentystę"], [2.52, "Zuza", "A gdzie gramy?"], [2.84, "Adam", "Przełożyłem, gram!"],
  [3.13, "Kasia", "Ile się płaci?"], [3.4, "Ty", "To kto w końcu gra?"], [3.62, "Bartek", "Ja może"],
  [3.82, "Igor", "Ja na rezerwę"], [4, "Ewa", "A o której?"], [4.16, "Michał", "Ja też"],
]
const LUDZIE = ["Kuba", "Ania", "Ola", "Bartek", "Kasia", "Michał", "Marek", "Zuza", "Piotr", "Tomek", "Ewa", "Adam", "Igor"]
const MAREK = 6, TOMEK = 9, IGOR = 12
const AWATARY = ["#4f6fd8", "#d9822b", "#2f9e77", "#b5548f", "#6b5bd2", "#c8553d", "#3a8fb7", "#8a7a2f", "#5c6b8a", "#c0457a", "#3f8f5a", "#7a5cc0", "#b0742a"]

// [t, azymut, wysokość, odległość, cel x, y, z, przesunięcie kadru w dół, ostrość za celem, otwór obiektywu]
const KAMERA = PION ? [
  [0, -.06, .02, 50, 0, 19, 2, 186, 0, .06], [4.45, .03, .05, 47.5, 0, 19, 2, 180, 0, .06],
  [6, -.07, .86, 54.5, 0, .7, .9, 176, 0, .07], [8.9, -.02, .85, 53.5, 0, .7, .9, 172, 0, .07],
  [10.1, -.15, .64, 42.5, 0, 1.6, 4.4, 190, -1, .13], [12.4, -.1, .65, 41.5, 0, 1.6, 4.4, 190, -1, .13],
  [13.5, .03, .86, 50, 0, .7, 0, 210, -1, .06], [16.8, .06, .85, 49, 0, .7, 0, 210, -1, .06],
  [18.4, .1, .64, 47, .2, 2.4, 3, 226, -8, .12], [21.25, .15, .62, 46, .2, 2.4, 3, 226, -8, .12],
] : [
  [0, -.07, .02, 28, 0, 12, 2, 94, 0, .035], [4.45, .03, .05, 26.4, 0, 12, 2, 88, 0, .035],
  [6, -.13, .8, 36.6, 0, .7, 0, 130, 0, .05], [8.9, -.07, .8, 35.6, 0, .7, 0, 130, 0, .05],
  [10.1, -.5, .43, 25.8, -4.2, 2, 1.4, 86, -1, .11], [12.4, -.43, .45, 25.4, -4.3, 2, 1.4, 86, -1, .11],
  [13.5, -.1, .82, 35, 0, .7, 0, 128, -1, .05], [16.8, -.05, .8, 34, 0, .7, 0, 128, -1, .05],
  [18.4, .13, .52, 31.5, 4.4, 2.4, 1, 118, -7.4, .08], [21.25, .19, .5, 30.6, 4.7, 2.4, 1, 118, -7.4, .08],
]
const KAMERA_KONIEC = PION
  ? [[21.25, -.08, .1, 56, .4, 8.2, 0, 160, 2, .03], [25, .02, .1, 51, .4, 8.2, 0, 160, 2, .03]]
  : [[21.25, -.11, .1, 41, .6, 5.4, 0, 130, 2, .025], [25, .015, .1, 37, .6, 5.4, 0, 130, 2, .025]]

/* ---------- krzywe ruchu ---------- */
const { PI, sin, cos, exp, min, max } = Math
const og = (x, a = 0, b = 1) => min(b, max(a, x)), od = (t, a, b) => og((t - a) / (b - a)), mix = (a, b, u) => a + (b - a) * u
const hamuj = u => 1 - (1 - u) ** 4, plynnie = u => u * u * u * (u * (u * 6 - 15) + 10)
const sprezyna = s => s <= 0 ? 0 : 1 - exp(-9 * s) * cos(15 * s) // s w sekundach, lekko przestrzela i siada
const luk = (t, a, ile, h) => { const u = od(t, a, a + ile); return 4 * h * u * (1 - u) }
const los = n => { const x = sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
const V = (x, y, z) => new T.Vector3(x, y, z)

/** Gładkie przejście przez klucze bez przestrzeliwania (Fritsch–Carlson), dla każdej kolumny osobno. */
function tor(klucze) {
  const n = klucze.length, dt = klucze.slice(1).map((k, i) => k[0] - klucze[i][0])
  const nach = klucze[0].map((_, c) => {
    const d = dt.map((h, i) => (klucze[i + 1][c] - klucze[i][c]) / h)
    return klucze.map((_, i) => i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : 3 * (dt[i - 1] + dt[i]) / ((2 * dt[i] + dt[i - 1]) / d[i - 1] + (dt[i] + 2 * dt[i - 1]) / d[i]))
  })
  return t => {
    let i = 0
    while (i < n - 2 && t > klucze[i + 1][0]) i++
    const h = dt[i], u = og((t - klucze[i][0]) / h), u2 = u * u, u3 = u2 * u
    return klucze[i].map((a, c) => (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * nach[c][i] + (3 * u2 - 2 * u3) * klucze[i + 1][c] + (u3 - u2) * h * nach[c][i + 1])
  }
}
const torKamery = tor(KAMERA), torKonca = tor(KAMERA_KONIEC)

/* ---------- obrazy i płótna ---------- */
await Promise.all(['500 40px Inter', '600 40px Inter', '700 40px Inter', '750 40px Inter', '400 40px "Instrument Sans"', '500 90px "Instrument Sans"'].map(f => document.fonts.load(f, "0aąćęłńóśźż")))
const obrazek = async u => { const i = new Image(); i.src = u; await i.decode(); return i }
function tekstura(zrodlo, kolor = true) {
  const t = zrodlo instanceof HTMLCanvasElement ? new T.CanvasTexture(zrodlo) : new T.Texture(zrodlo)
  t.colorSpace = kolor ? T.SRGBColorSpace : T.NoColorSpace
  t.anisotropy = 16
  t.needsUpdate = true
  return t
}
function plotno(w, h, rysuj, gesto = 1) {
  const c = document.createElement("canvas"), x = c.getContext("2d")
  c.width = Math.round(w * gesto); c.height = Math.round(h * gesto)
  x.scale(gesto, gesto)
  rysuj(x, c.width / gesto, c.height / gesto)
  return c
}
const O = "/img/oferta/"
const [pilkaKolor, pilkaFaktura, pilkaMala, ob1, ob2, ob3, panel, telOgl, telMecze] = await Promise.all([
  "wejscie/pilka-kolor", "wejscie/pilka-faktura", "wejscie/pilka", "niebo/oblok-1", "niebo/oblok-2", "niebo/oblok-3", "panel-mecze", "tel-ogloszenia", "tel-mecze",
].map(n => obrazek(`${O}${n}.webp`)))

/** Zrzut z appki z podmienionym tekstem, żeby dzień i hala zgadzały się z resztą filmu. */
function zrzut(obraz, [x, y, w, h], font, kolor, tx, ty, tekst) {
  return plotno(obraz.width, obraz.height, c => {
    c.drawImage(obraz, 0, 0)
    const [r, g, b] = c.getImageData(x, y, 1, 1).data
    c.fillStyle = `rgb(${r},${g},${b})`
    c.fillRect(x, y, w, h)
    c.fillStyle = kolor
    c.font = font
    c.fillText(tekst, tx, ty)
  })
}
const EKRAN_OGLOSZENIA = zrzut(telOgl, [84, 526, 780, 62], "550 45px Inter", "#0e1433", 92, 572, "W piątek gramy w Hali Szkoły nr 2")
const EKRAN_MECZE = zrzut(telMecze, [90, 554, 820, 60], '400 45px "Instrument Sans"', "#4a5276", 97, 595, "Piątek  ·  18:00–20:00")

/* ---------- scena, światło, materiały ---------- */
const r = new T.WebGLRenderer({ canvas: document.getElementById("obraz"), preserveDrawingBuffer: true })
r.setSize(W * GESTOSC, H * GESTOSC, false)
r.shadowMap.enabled = true
r.localClippingEnabled = true
const sc = new T.Scene(), kam = new T.PerspectiveCamera(28, W / H, 1, 200)
sc.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture
sc.environmentIntensity = .42
sc.background = tekstura(plotno(8, 1024, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h)
  for (const [m, k] of [[0, "#b4d2f4"], [.4, "#dfecfb"], [.72, "#fff4df"], [1, "#ffe0a0"]]) g.addColorStop(m, k)
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}))
const slonce = new T.DirectionalLight(0xfff0d6, 2.3)
slonce.castShadow = true
slonce.shadow.mapSize.set(2048, 2048)
Object.assign(slonce.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 2, far: 80 })
slonce.shadow.bias = -.0005
slonce.shadow.normalBias = .03
sc.add(slonce, slonce.target, new T.HemisphereLight(0xd6e4ff, 0xffecc8, .75))

const mat = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: .5, ...o })
function bryla(geometria, material) { const m = new T.Mesh(geometria, material); m.castShadow = m.receiveShadow = true; return m }
function naklejka(mapa, w, h, { swiatlo = false, ...o } = {}) {
  const wsp = { map: mapa instanceof T.Texture ? mapa : tekstura(mapa), transparent: true, depthWrite: false, ...o }
  return new T.Mesh(new T.PlaneGeometry(w, h), swiatlo ? new T.MeshStandardMaterial({ roughness: .85, ...wsp }) : new T.MeshBasicMaterial(wsp))
}
/** Prostokąt z osobnym promieniem każdego rogu: lewy dolny, prawy dolny, prawy górny, lewy górny. */
function rog(w, h, [a, b, c, d]) {
  const s = new T.Shape(), x = w / 2, y = h / 2
  s.moveTo(-x + a, -y); s.lineTo(x - b, -y); s.absarc(x - b, -y + b, b, -PI / 2, 0)
  s.lineTo(x, y - c); s.absarc(x - c, y - c, c, 0, PI / 2)
  s.lineTo(-x + d, y); s.absarc(-x + d, y - d, d, PI / 2, PI)
  s.lineTo(-x, -y + a); s.absarc(-x + a, -y + a, a, PI, PI * 1.5)
  return s
}
const plyta = (ksztalt, gr, f = .06) => new T.ExtrudeGeometry(ksztalt, { depth: gr, bevelSize: f, bevelOffset: -f, bevelThickness: f, bevelSegments: 5, curveSegments: 18 })

/* ---------- boisko z appki jako wyspa w chmurach ---------- */
// W pionie boisko stoi dłuższym bokiem w głąb kadru, tak jak w appce.
const naBoisku = (x, y, z) => PION ? V(z, y, -x) : V(x, y, z)
const RZEDY = PION ? [7.3, 3.45, -2.9, -7.3] : [6.5, 2.95, -2.95, -6.5] // w pionie drugi rząd stoi dalej, bo siatka zasłaniała imiona
const miejsce = i => naBoisku(RZEDY[Math.floor(i / 3)], 2.02, (i % 3 - 1) * 3.75)
const LAWKA = PION ? V(-2.3, 2.02, 10.3) : V(-10, 2.02, 3.75)
const BW = 22.4, BH = 12.6, boisko = new T.Group()
boisko.rotation.y = PION ? PI / 2 : 0
sc.add(boisko)
{
  const mapa = tekstura(plotno(2240, 1260, (c, w, h) => {
    c.fillStyle = "#86a6f0"; c.fillRect(0, 0, w, h)
    c.fillStyle = "#c6d6fc"; c.fillRect(220, 180, 1800, 900)
    c.fillStyle = "#b7cafa"; c.fillRect(820, 180, 600, 900)
    c.strokeStyle = "#fff"; c.lineWidth = 15; c.strokeRect(220, 180, 1800, 900)
    for (const x of [820, 1120, 1420]) { c.beginPath(); c.moveTo(x, 180); c.lineTo(x, 1080); c.stroke() }
  }))
  mapa.repeat.set(1 / BW, 1 / BH)
  mapa.offset.set(.5, .5)
  const p = bryla(plyta(rog(BW, BH, [1.4, 1.4, 1.4, 1.4]), .55, .15), [mat(0xffffff, { map: mapa, roughness: .42, clearcoat: .3, clearcoatRoughness: .35 }), mat(0x6f92ea, { roughness: .45 })])
  p.rotation.x = -PI / 2
  p.position.y = -.7
  boisko.add(p)
  for (const z of [-5.35, 5.35]) { const s = bryla(new T.CapsuleGeometry(.13, 2.9, 6, 16), mat(0x2a43d3, { roughness: .35 })); s.position.set(0, 1.5, z); boisko.add(s) }
  const oczka = plotno(2140, 240, (c, w, h) => {
    c.strokeStyle = "#3a55b4"; c.lineWidth = 3.4
    for (let i = 0; i <= w; i += 26) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke() }
    for (let i = 0; i <= h; i += 26) { c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke() }
    c.fillStyle = "#fff"; c.fillRect(0, 0, w, 30); c.fillRect(0, h - 14, w, 14)
  })
  const siec = naklejka(oczka, 10.7, 1.2, { swiatlo: true, side: T.DoubleSide })
  siec.rotation.y = PI / 2
  siec.position.set(0, 2.35, 0)
  const tasma = bryla(new RoundedBoxGeometry(.13, .17, 10.7, 3, .05), mat(0xffffff)) // z góry widać głównie górną taśmę
  tasma.position.set(0, 2.92, 0)
  boisko.add(siec, tasma)
}

/* ---------- dymki czatu ---------- */
const miara = document.createElement("canvas").getContext("2d")
function dymek(tekst, kto, { kolor = 0xe6ebf8, podpisany = true } = {}) {
  const ja = kto === "Ty", g = new T.Group(), nr = LUDZIE.indexOf(kto)
  miara.font = "500 60px Inter"
  const w = miara.measureText(tekst).width / 100 + 1.1, h = 1.12
  const cialo = bryla(plyta(rog(w, h, ja ? [.54, .14, .54, .54] : [.14, .54, .54, .54]), .1, .04), mat(ja ? 0x2a43d3 : kolor, { roughness: .42 }))
  const napis = naklejka(plotno(w * 150, h * 150, c => { c.scale(1.5, 1.5); c.font = "500 60px Inter"; c.fillStyle = ja ? "#fff" : "#0e1433"; c.fillText(tekst, 55, 77) }, 2), w, h)
  napis.position.z = .16
  g.add(cialo, napis)
  const opis = new T.Group()
  if (!ja && podpisany) {
    const imie = naklejka(plotno(480, 72, c => { c.font = "500 50px Inter"; c.fillStyle = "#5e6689"; c.fillText(kto, 4, 50) }, 2), 3.2, .48)
    imie.position.set(-w / 2 + 1.75, h / 2 + .23, .1)
    const awatar = naklejka(plotno(160, 160, c => {
      c.fillStyle = AWATARY[nr]; c.beginPath(); c.arc(80, 80, 78, 0, 7); c.fill()
      c.fillStyle = "#fff"; c.font = "600 76px Inter"; c.textAlign = "center"; c.fillText(kto[0], 80, 107)
    }, 2), .9, .9)
    awatar.position.set(-w / 2 - .66, -h / 2 + .45, .08)
    opis.add(imie, awatar)
  }
  g.add(opis)
  sc.add(g)
  return { g, w, h, opis, cialo, wys: ja || !podpisany ? h : h + .46 }
}
const CZ = PION ? { w: 10.2, h: 13.1, s: 1.25, m: .9 } : { w: 15, h: 10.3, s: 1, m: .8 } // wymiary okna czatu, jego skala i skala wiadomości
const CZ_SRODEK = V(0, PION ? 19 : 12, 2), NAGLOWEK = 1.8, POLE = 1.45, ODSTEP = .24 * CZ.m, SM = CZ.s * CZ.m
const czat = new T.Group()
sc.add(czat)
const licznikCzatu = plotno(420, 120, () => {}, 2), licznikMapa = tekstura(licznikCzatu)
{
  const k = 110, { w, h } = CZ
  const tlo = naklejka(plotno(w * k, h * k, c => {
    c.scale(k, k)
    c.beginPath(); c.roundRect(0, 0, w, h, .95); c.clip()
    c.fillStyle = "#fff"; c.fillRect(0, 0, w, h)
    c.fillStyle = "#e4e8f3"; c.fillRect(0, NAGLOWEK, w, .025); c.fillRect(0, h - POLE, w, .025)
    c.fillStyle = "#e6ecfd"; c.beginPath(); c.arc(1.35, NAGLOWEK / 2, .58, 0, 7); c.fill()
    c.drawImage(pilkaMala, .93, NAGLOWEK / 2 - .42, .84, .84)
    c.fillStyle = "#0e1433"; c.font = "650 .54px Inter"; c.fillText("Siatka w piątek", 2.2, .92)
    c.fillStyle = "#5e6689"; c.font = "400 .36px Inter"; c.fillText("13 osób na czacie", 2.2, 1.38)
    // słuchawka i kamera z zestawu Lucide, tego samego co w appce
    c.strokeStyle = "#2340d6"; c.lineCap = c.lineJoin = "round"
    const znak = (x, y, s, ...sciezki) => { c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.lineWidth = 2.1; for (const d of sciezki) c.stroke(new Path2D(d)); c.restore() }
    znak(w - 1.55, .55, .72, "m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5", "M4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z")
    if (!PION) znak(w - 2.75, .55, .68, "M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384")
    const y = h - POLE / 2
    c.fillStyle = "#f0f3fb"; c.beginPath(); c.roundRect(1.45, y - .44, w - 3, .88, .44); c.fill()
    c.fillStyle = "#7780a3"; c.font = "400 .42px Inter"; c.fillText("Napisz wiadomość", 1.95, y + .15)
    znak(.62, y - .3, .6, "M12 5v14", "M5 12h14")
    znak(w - 1.25, y - .31, .62, "M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z", "m21.854 2.147-10.94 10.939")
  }, 2), w, h)
  const spod = bryla(plyta(rog(w, h, [.95, .95, .95, .95]), .3, .06), mat(0xf4f6fd))
  spod.position.z = -.34
  const licznik = naklejka(licznikMapa, PION ? 2 : 2.45, PION ? .57 : .7)
  licznik.position.set(PION ? w / 2 - 2.78 : w / 2 - 4.6, h / 2 - NAGLOWEK / 2, .03)
  tlo.position.z = .035
  czat.add(spod, tlo, licznik)
  tlo.renderOrder = 1; licznik.renderOrder = 2
}
let ostatniLicznik = 0
function rysujLicznik(n) {
  if (n === ostatniLicznik) return
  ostatniLicznik = n
  const c = licznikCzatu.getContext("2d")
  c.clearRect(0, 0, 420, 120)
  c.fillStyle = "#d92d27"; c.beginPath(); c.roundRect(4, 14, 412, 92, 46); c.fill()
  c.fillStyle = "#fff"; c.font = "650 54px Inter"; c.textAlign = "center"; c.fillText(`${n} nowych`, 210, 79)
  licznikMapa.needsUpdate = true
}
const ciecie = new T.Plane(V(0, -1, 0), 0) // wiadomości chowają się pod nagłówek czatu
const wiadomosci = CZAT.map(([t, kto, tekst], j) => {
  const d = dymek(tekst, kto)
  for (const k of ["w", "h", "wys"]) d[k] *= CZ.m
  d.g.traverse(m => { if (m.material) { m.material.clippingPlanes = [ciecie]; m.renderOrder = 3 } })
  return { ...d, t, kto, j, x: kto === "Ty" ? CZ.w / 2 - .55 - d.w / 2 : -CZ.w / 2 + 1.65 + d.w / 2 }
})
/** Położenie wiadomości w oknie czatu: każda nowa podnosi wszystkie wcześniejsze. */
function wCzacie(m, t) {
  let y = -CZ.h / 2 + POLE + .3 + m.h / 2
  for (const n of wiadomosci) if (n.j > m.j) y += (n.wys + ODSTEP) * hamuj(od(t, n.t - .03, n.t + .26))
  return y
}
// Ostatnia widoczna wiadomość każdej osoby zamieni się w jej koszulkę. Reszta osób dostaje krótkie „gram”.
const lot = new Map()
for (const m of wiadomosci) {
  const i = LUDZIE.indexOf(m.kto)
  m.widac = wCzacie(m, CZAS.uderza) + m.h / 2 < CZ.h / 2 - NAGLOWEK + .3
  if (i >= 0 && m.widac) lot.set(i, m)
}
const SZARY_DYMEK = new T.Color(0xcbd4ee), BIALY = new T.Color(0xffffff)
const KROTKIE = ["Gram!", "Będę", "Jestem", "Wchodzę", "Ja też", "+1", "Gram", "Zapisz mnie"]
const dopisane = LUDZIE.map((kto, i) => lot.has(i) ? null : { ...dymek(KROTKIE[i % KROTKIE.length], kto, { podpisany: false, kolor: 0xffffff }), i })

const problemy = [
  { ...dymek("Jednak nie dam rady", "Marek", { kolor: 0xffffff }), a: 9.1, b: 10.15, gdzie: () => PION ? V(.6, 5, 3.2) : miejsce(MAREK).add(V(1.2, 2.5, .4)) },
  { ...dymek("Kto nie oddał za piątek?", "Ty"), a: 13, b: 14.5, gdzie: () => naBoisku(0, 5.4, 0) },
  { ...dymek("A gdzie gramy?", "Zuza", { kolor: 0xffffff }), a: 17.2, b: 18.5, gdzie: () => PION ? V(.4, 5, 3.2) : miejsce(MAREK).add(V(1, 2.5, .4)) },
]

/* ---------- koszulki ---------- */
const S = .0222, KROJ = "M37 5Q50 9 63 5L80 12Q84 14 86 18L96 37Q97 39 95 40L80 47Q78 48 77 46L75 42L78 85Q78 88 75 88Q50 91 25 88Q22 88 22 85L25 42L23 46Q22 48 20 47L5 40Q3 39 4 37L14 18Q16 14 20 12Z"
const LAMOWKI = "M7 33L24 41M93 33L76 41M36 6Q38 16 50 20Q62 16 64 6"
const gKoszulki = new T.ExtrudeGeometry(new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${KROJ}"/></svg>`).paths[0].toShapes(), { depth: 9, bevelSize: 2.4, bevelOffset: -2.4, bevelThickness: 3.6, bevelSegments: 7, curveSegments: 12 })
gKoszulki.translate(-50, -47, -4.5)
gKoszulki.rotateX(PI)
gKoszulki.scale(S, S, S)
const STANY = { gra: ["#ffffff", "#3a55b4", "#213578"], nowa: ["#ffc62b", "#a87400", "#213578"], dlug: ["#ffc9bd", "#d8432f", "#a92a18"] }
const wzorPrzodu = (nr, stan) => plotno(800, 752, c => {
  c.scale(8, 8)
  const p = new Path2D(KROJ), g = c.createLinearGradient(4, 0, 96, 0)
  for (const [m, a] of [[0, .16], [.18, 0], [.27, .1], [.46, 0], [.74, .12], [.84, 0], [1, .16]]) g.addColorStop(m, `rgba(33,53,120,${a})`)
  c.fillStyle = g; c.fill(p)
  c.save(); c.clip(p); c.strokeStyle = STANY[stan][1]; c.lineWidth = 5; c.stroke(new Path2D(LAMOWKI)); c.restore()
  c.fillStyle = STANY[stan][2]; c.font = `750 ${String(nr).length > 1 && nr[0] === "R" ? 34 : 40}px Inter`; c.textAlign = "center"; c.letterSpacing = "-1px"; c.fillText(nr, 50, 68)
})
const tabliczka = (tekst, kolor = "#1c2f73") => { const n = naklejka(plotno(800, 128, c => { c.font = "650 82px Inter"; c.textAlign = "center"; c.fillStyle = kolor; c.letterSpacing = "-2px"; c.fillText(tekst, 400, 92) }, 2), 4.7, .75); n.position.set(0, -1.36, .25); n.renderOrder = 5; return n }
const ROG = V(.86, .84, .42) // prawy górny róg koszulki, miejsce na znaczek
const krazek = (rysuj, w) => { const z = naklejka(plotno(256, 256, rysuj), w, w); z.position.copy(ROG); z.renderOrder = 6; return z }
const PTASZEK = c => { c.fillStyle = "#fff"; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = "#17934a"; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 26; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(80, 132); c.lineTo(114, 166); c.lineTo(178, 94); c.stroke() }
const DZWONEK = c => { c.fillStyle = "#fff"; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = "#ffc62b"; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.fill(); c.translate(62, 60); c.scale(5.5, 5.5); c.strokeStyle = "#0e1433"; c.lineWidth = 2.4; c.lineCap = c.lineJoin = "round"; c.stroke(new Path2D("M10.268 21a2 2 0 0 0 3.464 0")); c.stroke(new Path2D("M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326")) }
const zawodnicy = LUDZIE.map((imie, i) => {
  const g = new T.Group(), cialo = bryla(gKoszulki, mat(0xffffff, { roughness: .62, sheen: .4, sheenRoughness: .6 })), wzory = {}
  const wzor = (klucz, nr, stan) => { const p = naklejka(wzorPrzodu(String(nr), stan), 100 * S, 94 * S, { swiatlo: true }); p.position.z = 8.3 * S + .003 * Object.keys(wzory).length; p.renderOrder = 4; g.add(p); wzory[klucz] = p }
  if (i === IGOR) { wzor("a", "R1", "nowa"); wzor("nowa", 12, "nowa"); wzor("b", 12, "gra") }
  else { wzor("a", i + 1, "gra"); if (i > MAREK) wzor("b", i, "gra"); if (i === TOMEK) wzor("dlug", i, "dlug") }
  const nazwa = tabliczka(imie), druga = i === TOMEK ? tabliczka("Tomek 25 zł", "#b3240f") : i === IGOR ? tabliczka("Igor, rezerwa") : null
  const ptaszek = krazek(PTASZEK, .86), dzwonek = krazek(DZWONEK, .86)
  g.add(cialo, nazwa, ptaszek, dzwonek)
  if (druga) g.add(druga)
  sc.add(g)
  const fala = naklejka(plotno(256, 256, c => { c.strokeStyle = "#fff"; c.lineWidth = 14; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.stroke() }), 2, 2)
  fala.rotation.x = -PI / 2
  sc.add(fala)
  return { g, cialo, wzory, nazwa, druga, ptaszek, dzwonek, fala, i, biel: new T.Color(0xffffff) }
})
const KOLOR = { zolty: new T.Color(STANY.nowa[0]), czerwony: new T.Color(STANY.dlug[0]), szary: new T.Color("#b4bddb") }
const pusteWzor = tekstura(plotno(800, 752, c => { c.scale(8, 8); c.strokeStyle = "#6f86cf"; c.fillStyle = "#ffffff55"; c.lineWidth = 2.6; c.setLineDash([7, 6]); const p = new Path2D(KROJ); c.fill(p); c.stroke(p) }))
const puste = Array.from({ length: 12 }, (_, i) => { const p = naklejka(pusteWzor, 100 * S, 94 * S); p.position.copy(miejsce(i)); sc.add(p); return p })

/* ---------- piłka, powiadomienia, telefon, laptop, chmury ---------- */
const gPilki = new T.SphereGeometry(1, 128, 96)
{
  const p = gPilki.attributes.position // mapa piłki to rzut azymutalny wokół znaku ESCO, do 118° od środka
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), k = Math.acos(og(p.getZ(i), -1, 1)) / (118 * PI / 180) / max(1e-5, Math.hypot(x, y)) / 2
    gPilki.attributes.uv.setXY(i, .5 + x * k, .5 + y * k)
  }
}
const pilka = bryla(gPilki, mat(0xffffff, { map: tekstura(pilkaKolor), normalMap: tekstura(pilkaFaktura, false), normalMapType: T.ObjectSpaceNormalMap, roughness: .45, clearcoat: .25, clearcoatRoughness: .4 }))
sc.add(pilka)
const PR = .74, UDERZENIE = V(PION ? 2.4 : 3.2, PION ? 19 : 12.5, 3.2)
const POSTOJ = PION ? V(-5.3, PR, 4.6) : V(4.72, PR, 5.25) // tu piłka zostaje do końca scen na boisku
const ODBICIA = [ // od, do, skąd, dokąd, wysokość łuku
  [CZAS.uderza - .8, CZAS.uderza, V(PION ? 9 : 16, PION ? 30 : 22, 13), UDERZENIE, .6],
  [CZAS.uderza, 5.85, UDERZENIE, naBoisku(-1, PR, 1.9), 3.6],
  [5.85, 6.75, naBoisku(-1, PR, 1.9), naBoisku(1.3, PR, -1.9), 4.4],
  [6.75, 7.45, naBoisku(1.3, PR, -1.9), naBoisku(4.7, PR, 1.9), 2.6],
  [7.45, 8.05, naBoisku(4.7, PR, 1.9), POSTOJ, PION ? 3.4 : 1.3],
  [8.05, 8.35, POSTOJ, POSTOJ, .35],
]
const NA_CHMURE = PION ? V(-3.9, 2.7, 8.4) : V(-9.9, 2.9, 8.6)
const ODBICIA_KONIEC = [[22.3, 23.05, V(NA_CHMURE.x - 3, 22, 3), NA_CHMURE, 0], [23.05, 23.7, NA_CHMURE, NA_CHMURE, 1.5], [23.7, 24.1, NA_CHMURE, NA_CHMURE, .5], [24.1, 24.35, NA_CHMURE, NA_CHMURE, .14]]
function ustawPilke(t, az) {
  const lista = t < CZAS.zmiana ? ODBICIA : ODBICIA_KONIEC
  pilka.visible = t >= lista[0][0]
  if (!pilka.visible) return
  const o = lista.find(x => t < x[1]) ?? lista.at(-1), u = od(t, o[0], o[1]), nalot = o === lista[0]
  pilka.position.lerpVectors(o[2], o[3], nalot && lista === ODBICIA_KONIEC ? u * u : u)
  pilka.position.y += 4 * o[4] * u * (1 - u)
  pilka.scale.setScalar(lista === ODBICIA ? mix(1.2, PR, od(t, CZAS.uderza, 5.8)) : 1.05)
  const spokoj = lista === ODBICIA ? 1 - od(t, 7.4, 8.4) : 1 - od(t, 23, 24.4)
  pilka.rotation.set(-.25 + sin(t * 5.2) * .5 * spokoj, az - .15 + sin(t * 3.7) * .6 * spokoj, .12 + sin(t * 4.4) * .35 * spokoj)
}
const lecace = LUDZIE.map(() => { const z = krazek(DZWONEK, .86); z.renderOrder = 8; sc.add(z); return z })

const { telefon, kolejny, tekstury } = utworzScene(document.getElementById("telefon"), [EKRAN_OGLOSZENIA, EKRAN_MECZE])
telefon.traverse(m => { m.castShadow = true })
kolejny.material.map = tekstury[1]
sc.add(telefon)
const laptop = new T.Group()
{
  const alu = mat(0xcfd5e2, { roughness: .32, metalness: .8 }), pokrywa = new T.Group()
  const wieko = bryla(plyta(rog(16.8, 10.9, [.55, .55, .55, .55]), .16), alu)
  wieko.position.z = -.13
  const ramka = new T.Mesh(new T.ShapeGeometry(rog(16.55, 10.65, [.42, .42, .42, .42]), 12), new T.MeshBasicMaterial({ color: 0x07080d }))
  ramka.position.z = .1
  const ekran = new T.Mesh(new T.PlaneGeometry(16, 10), new T.MeshBasicMaterial({ map: tekstura(panel) }))
  ekran.position.z = .115
  pokrywa.add(wieko, ramka, ekran)
  for (const m of pokrywa.children) m.position.y += 5.45
  pokrywa.position.set(0, .12, -5.4)
  pokrywa.rotation.x = -.13
  const spod = bryla(new RoundedBoxGeometry(16.8, .4, 11, 5, .18), alu)
  spod.position.y = -.1
  const klawisze = naklejka(plotno(1500, 620, c => { c.fillStyle = "#1a1d27"; for (let a = 0; a < 5; a++) for (let b = 0; b < 14; b++) { c.beginPath(); c.roundRect(b * 107 + 6, a * 122 + 6, 95, 108, 14); c.fill() } }), 14.4, 5.4, { swiatlo: true })
  klawisze.rotation.x = -PI / 2
  klawisze.position.set(0, .115, -1.7)
  laptop.add(pokrywa, spod, klawisze)
  sc.add(laptop)
}

const obloki = []
function oblok(obraz, w, x, y, z, grupa, odbity) {
  const m = naklejka(tekstura(obraz), w, w * obraz.height / obraz.width, { side: T.DoubleSide })
  m.userData = { x, y, z, grupa, znak: odbity ? -1 : 1, faza: obloki.length * 1.7 }
  obloki.push(m)
  sc.add(m)
}
const xs = PION ? .62 : 1 // w pionie kadr jest węższy, więc chmury schodzą się do środka
for (const a of [[ob1, 30, -21, 2, -24], [ob2, 30, 20, 4, -26, 1], [ob3, 24, 1, 0, -20], [ob2, 12, 16.5, -1.6, -1], [ob3, 11, -16.5, -1.2, -3, 1]]) oblok(a[0], a[1], a[2] * xs, a[3], a[4], "dal", a[5])
for (const a of PION
  ? [[ob1, 15, -7, -2.6, 13], [ob2, 16, 7, -2.8, 13.6, 1], [ob3, 12, 0, -3.4, 14, 1], [ob2, 11, -9.5, -1.4, 3], [ob1, 11, 10, -1.6, -2, 1]]
  : [[ob1, 17, -13, -2.7, 7.6], [ob2, 19, 11.5, -2.9, 8.2], [ob3, 13, -1, -3.6, 8.4, 1]]) oblok(a[0], a[1], a[2], a[3], a[4], "blisko", a[5])
for (const a of PION
  ? [[ob1, 12, -5.6, 9.6, 5.4], [ob2, 13, 5.4, 9.2, 5.8, 1]]
  : [[ob1, 12, -11.4, 7.2, 5.4], [ob2, 13, 11.6, 7, 5.8, 1], [ob3, 12, -14, 15, -6], [ob1, 14, 15, 15.9, -7, 1]]) oblok(a[0], a[1], a[2], a[3], a[4], "czat", a[5])
for (const a of PION
  ? [[ob2, 24, -9, 14, -18], [ob1, 24, 9, 18, -20, 1], [ob1, 15, -5.4, -.4, 8.6], [ob2, 16, 5, -1, 9.4], [ob3, 13, 0, -2, 10, 1]]
  : [[ob2, 30, -17, 7, -18], [ob1, 30, 18, 9, -20, 1], [ob1, 19, -9.5, .1, 8], [ob2, 20, 8, -.6, 9], [ob3, 15, -.5, -1.2, 9.6, 1], [ob3, 8, -10.4, .9, 9.5]]) oblok(a[0], a[1], a[2], a[3], a[4], "koniec", a[5])

/* ---------- stan świata w sekundzie t ---------- */
const pokaz = (m, sila) => { m.material.opacity = sila; m.visible = sila > .004 }
/** Miejsce koszulki na boisku razem ze skokami: przesunięcie po Marku i wejście Igora z ławki. */
function naMiejscu(i, t) {
  if (i === IGOR) {
    const p = LAWKA.clone().lerp(miejsce(11), plynnie(od(t, CZAS.wchodzi, CZAS.wszedl)))
    p.y += luk(t, CZAS.wchodzi, CZAS.wszedl - CZAS.wchodzi, 3)
    return p
  }
  const p = miejsce(i)
  if (i > MAREK) { const a = CZAS.przesuwa(i - 7); p.lerp(miejsce(i - 1), plynnie(od(t, a, a + .5))); p.y += luk(t, a, .5, 1) }
  return p
}
/** W scenach z niską kamerą koszulki zasłaniają cudze imiona, więc zostają tylko te, o które chodzi. */
const widacImie = (i, t) => min(i === MAREK || i === IGOR ? 1 : 1 - od(t, 9.4, 9.8) + od(t, 12.9, 13.3), 1 - od(t, 17.3, 17.7))
const nrMiejsca = i => i === IGOR ? 11 : i > MAREK ? i - 1 : i
const SPAD = .4, NAD = 3.3 // tyle trwa spadanie i na tej wysokości nad miejscem czeka dymek

function ustaw(t) {
  const [, az, el, D, cx, cy, cz, przes, ost, otwor] = (t < CZAS.zmiana ? torKamery : torKonca)(t)
  const final = t >= CZAS.zmiana, poch = -el * .55, wstrzas = t > CZAS.uderza ? exp(-9 * (t - CZAS.uderza)) * sin(52 * (t - CZAS.uderza)) * 9 : 0
  const przodem = (g, rz = 0, ry = 0) => g.rotation.set(poch, az + ry, rz, "YXZ")
  boisko.visible = !final

  // Czat: nowe wiadomości, a po uderzeniu okno odlatuje w tył.
  const u = od(t, CZAS.uderza, CZAS.uderza + 1.1), s = t - CZAS.uderza
  czat.visible = u < 1
  czat.scale.setScalar(CZ.s)
  czat.position.set(CZ_SRODEK.x - 5 * u * u, CZ_SRODEK.y - 15 * u * u, CZ_SRODEK.z - 30 * u ** 1.6)
  czat.rotation.set(-1.7 * u, -.35 * hamuj(u), .3 * u)
  rysujLicznik(Math.round(mix(9, 47, od(t, .3, 4.3))))
  ciecie.constant = s > 0 ? 1e4 : CZ_SRODEK.y + CZ.s * (CZ.h / 2 - NAGLOWEK) - .02
  for (const m of wiadomosci) {
    const i = LUDZIE.indexOf(m.kto), leci = lot.get(i) === m
    const y = CZ_SRODEK.y + CZ.s * wCzacie(m, min(t, CZAS.uderza)), x = CZ_SRODEK.x + CZ.s * m.x, z = CZ_SRODEK.z + CZ.s * .1
    m.cialo.castShadow = s > 0
    if (m.kto !== "Ty") m.cialo.material.color.lerpColors(SZARY_DYMEK, BIALY, od(s, 0, .3)) // na białym tle czatu szary, w powietrzu biały
    m.opis.visible = s < 0
    if (s <= 0) {
      const p = m.t < 0 ? 1 : sprezyna(t - m.t)
      m.g.visible = p > .01 && y - CZ.s * m.h / 2 < CZ_SRODEK.y + CZ.s * (CZ.h / 2 - NAGLOWEK)
      m.g.position.set(x + (m.kto === "Ty" ? 1 : -1) * (1 - p) * m.w * CZ.s / 2, y - (1 - p) * .4, z)
      m.g.scale.setScalar(SM * max(p, .001))
      m.g.rotation.set(0, 0, 0)
    } else if (leci) lecDymkiem(m, i, V(x, y, z), SM, t)
    else { // wiadomości organizatora i nadmiarowe rozpryskują się na boki
      m.g.visible = m.widac && s < 1.1
      m.g.position.set(x + (x * .9 + mix(-4, 4, los(m.j))) * s, y + (4 + 5 * los(m.j + 9)) * s - 11 * s * s, z + (5 + 5 * los(m.j + 5)) * s)
      m.g.rotation.set(s * mix(-2, 2, los(m.j + 2)), s * mix(-2, 2, los(m.j + 3)), s * mix(-3, 3, los(m.j + 4)))
      m.g.scale.setScalar(SM * max(.001, 1 - od(s, .5, 1.05)))
    }
  }
  for (const d of dopisane) if (d) {
    d.g.visible = s > 0 && !final
    if (d.g.visible) lecDymkiem(d, d.i, V(mix(-4.5, 4.5, los(d.i + 20)) * CZ.s * (PION ? .7 : 1), CZ_SRODEK.y + mix(-3.4, 2.4, los(d.i + 30)) * CZ.s, CZ_SRODEK.z + .3), SM * hamuj(od(s, 0, .16)), t)
  }
  /** Dymek po uderzeniu: rozprysk, chwila w powietrzu nad swoim miejscem i spadek, w którym zmienia się w koszulkę. */
  function lecDymkiem(d, i, skad, skala, t) {
    const lad = i === IGOR ? CZAS.rezerwa : CZAS.lad(i), cel = i === IGOR ? LAWKA : miejsce(i), start = CZAS.uderza + .012 * i
    const a = hamuj(od(t, start, start + .95)), v = od(t, lad - SPAD, lad)
    d.g.position.copy(skad).lerp(V(cel.x, cel.y + NAD, cel.z), a)
    d.g.position.y += luk(t, start, .95, 2.4) + sin(t * 3 + i) * .14 * a - NAD * v * v
    przodem(d.g, sin(t * 2.4 + i * 2) * .12 + (1 - a) * sin(i * 3) * 1.4 * od(t, start, start + .2))
    d.g.scale.setScalar(max(.001, mix(skala, i === IGOR ? .64 : .82, a) * (1 - od(v, .22, .6))))
    if (v > .6) d.g.visible = false
    else d.g.visible = true
  }

  // Problem wyskakuje jako wiadomość nad boiskiem.
  for (const p of problemy) {
    const sk = sprezyna(t - p.a) * (1 - plynnie(od(t, p.b - .22, p.b)))
    p.g.visible = sk > .01 && !final
    if (!p.g.visible) continue
    p.g.position.copy(p.gdzie())
    p.g.position.y += sin(t * 2.2) * .08
    przodem(p.g, sin(t * 1.7) * .02)
    p.g.scale.setScalar(sk * (PION ? 1.2 : 1.3))
  }

  // Koszulki.
  for (const o of zawodnicy) {
    const { i, g } = o, igor = i === IGOR, lad = igor ? CZAS.rezerwa : CZAS.lad(i), v = od(t, lad - SPAD, lad), k = nrMiejsca(i)
    g.visible = v > .2 && !final
    o.fala.visible = false
    if (!g.visible) continue
    const p = naMiejscu(i, t), po = t - lad
    p.y += NAD * (1 - v * v) + luk(t, lad, .3, .32)
    let sk = od(v, .22, .62), rz = 0, szary = 0
    if (i === MAREK) {
      const w = od(t, CZAS.odpada, CZAS.odpada + 1.15), e = w * w * (1.6 - .6 * w)
      p.x += cos(az) * 15 * e; p.z += -sin(az) * 15 * e; p.y += 4.6 * sin(min(1, w * 1.25) * PI / 2) * w
      rz = -1.5 * e; szary = od(t, CZAS.odpada - .35, CZAS.odpada + .1)
      if (w >= 1) { g.visible = false; continue }
    }
    // dług i wpłata Tomka
    const dlug = i === TOMEK ? plynnie(od(t, CZAS.dlug, CZAS.dlug + .25)) * (1 - plynnie(od(t, CZAS.zaplacil, CZAS.zaplacil + .25))) : 0
    p.y += .55 * dlug
    sk *= 1 + .22 * dlug
    if (i === TOMEK) { p.y += luk(t, CZAS.dlug, .32, .5) + luk(t, CZAS.zaplacil, .45, 1.3); rz += dlug * sin((t - CZAS.dlug) * 26) * .06 * exp(-3 * max(0, t - CZAS.dlug)) }
    // powiadomienie o nowej hali
    const pow = CZAS.powiadomienie(k)
    p.y += luk(t, pow, .36, .8)
    const zgniot = po > 0 ? exp(-10 * po) * sin(24 * po) * .2 : 0
    g.position.copy(p)
    g.scale.set(sk * (1 + zgniot * .7), sk * (1 - zgniot), sk)
    przodem(g, rz + (1 - v) * sin(i * 5) * .5)
    // kolor materiału i wzór na piersi
    const bialy = igor ? plynnie(od(t, CZAS.wszedl + .45, CZAS.wszedl + .8)) : 1
    o.cialo.material.color.copy(o.biel)
    if (igor) o.cialo.material.color.lerpColors(KOLOR.zolty, o.biel, bialy)
    if (dlug) o.cialo.material.color.lerp(KOLOR.czerwony, dlug)
    if (szary) o.cialo.material.color.lerp(KOLOR.szary, szary)
    const drugi = igor ? od(t, CZAS.wchodzi + .2, CZAS.wchodzi + .34) : i > MAREK ? od(t, CZAS.przesuwa(i - 7) + .18, CZAS.przesuwa(i - 7) + .32) : 0
    pokaz(o.wzory.a, 1 - drugi)
    if (igor) { pokaz(o.wzory.nowa, drugi * (1 - bialy)); pokaz(o.wzory.b, drugi * bialy) }
    else if (o.wzory.b) pokaz(o.wzory.b, drugi * (1 - dlug))
    if (o.wzory.dlug) pokaz(o.wzory.dlug, dlug)
    const zPodpisem = od(t, lad + .02, lad + .22) * (1 - szary) * widacImie(i, t), drugaNazwa = igor ? 1 - drugi : dlug
    pokaz(o.nazwa, zPodpisem * (o.druga ? 1 - drugaNazwa : 1))
    if (o.druga) pokaz(o.druga, zPodpisem * drugaNazwa)
    const ptT = i === TOMEK ? CZAS.zaplacil + .1 : CZAS.ptaszek(k), pt = i === MAREK ? 0 : sprezyna(t - ptT) * (1 - plynnie(od(t, 17.35, 17.6)))
    o.ptaszek.visible = pt > .01; o.ptaszek.scale.setScalar(max(.001, pt))
    const siadl = t - pow, dz = i === MAREK || siadl < 0 ? 0 : 1 + .45 * exp(-9 * siadl) * sin(21 * siadl)
    o.dzwonek.visible = dz > .01; o.dzwonek.scale.setScalar(max(.001, dz))
    const f = od(po, 0, .55)
    if (po > 0 && f < 1) { o.fala.visible = true; o.fala.position.set(p.x, .06, p.z); o.fala.scale.setScalar(mix(.7, 2, hamuj(f))); o.fala.material.opacity = .85 * (1 - f) }
  }
  puste.forEach((p, i) => {
    let wolne = 1 - od(t, CZAS.lad(i) - .16, CZAS.lad(i))
    if (i === MAREK) wolne = max(wolne, od(t, CZAS.odpada + .1, CZAS.odpada + .3) * (1 - od(t, CZAS.przesuwa(0) + .3, CZAS.przesuwa(0) + .5)))
    if (i === 11) wolne = max(wolne, od(t, CZAS.przesuwa(4) + .1, CZAS.przesuwa(4) + .3) * (1 - od(t, CZAS.wszedl - .16, CZAS.wszedl)))
    pokaz(p, final ? 0 : wolne)
    przodem(p)
  })

  // Telefon: najpierw z ogłoszeniem obok boiska, na końcu obok laptopa.
  telefon.visible = t > CZAS.telefon
  laptop.visible = final
  if (!final) {
    const w = hamuj(od(t, CZAS.telefon, CZAS.telefon + 1.05)), [x, y, z, sk] = PION ? [.4, 3.3, 12.5, 2.5] : [11.6, 4.4, 8.6, 2.25]
    // W pionie nadjeżdża od strony widza. Prosto z dołu przecinał płytę boiska.
    telefon.position.set(x, mix(y - 17, y, w) + sin(t * 1.6) * .1, z + (PION ? 6 * (1 - w) : 0))
    telefon.scale.setScalar(sk)
    telefon.rotation.set(poch * 1.35, az - .2 + (1 - w) * .9, -.03, "YXZ")
    kolejny.visible = false
  } else {
    const w = hamuj(od(t, CZAS.zmiana - .1, 22.7)), [x, y, z, sk] = PION ? [3.2, 4.9, 6, 2.1] : [8.3, 4.5, 4, 1.86]
    telefon.position.set(x, mix(y - 7, y, w) + sin(t * 1.5) * .09, z)
    telefon.scale.setScalar(sk)
    telefon.rotation.set(-.03, -.26 - .25 * (1 - w), -.03, "YXZ")
    kolejny.visible = t > 22.9
    kolejny.material.opacity = plynnie(od(t, 22.9, 23.25))
    const l = hamuj(od(t, CZAS.zmiana - .1, 22.5))
    laptop.position.set(PION ? -.2 : -2.9, mix(-7, PION ? 7 : .4, l), PION ? -4 : -1)
    laptop.rotation.y = .14
    laptop.scale.setScalar(PION ? .76 : 1)
  }
  // Dzwonki wylatują zza telefonu i siadają na koszulkach dokładnie tam, gdzie potem zostają.
  telefon.updateMatrixWorld()
  lecace.forEach((z, i) => {
    const kiedy = CZAS.powiadomienie(nrMiejsca(i)), w = od(t, kiedy - .62, kiedy)
    z.visible = i !== MAREK && w > 0 && w < 1 && !final
    if (!z.visible) return
    const { g } = zawodnicy[i]
    g.updateMatrixWorld()
    z.position.lerpVectors(telefon.localToWorld(V(0, 1.5, -.45)), g.localToWorld(ROG.clone()), plynnie(w))
    z.position.y += 4 * 2.6 * w * (1 - w)
    przodem(z)
    z.scale.setScalar(mix(1.5, 1, w))
  })
  ustawPilke(t, az)

  for (const m of obloki) {
    const { x, y, z, grupa, znak, faza } = m.userData, uciekaj = grupa === "czat" ? od(t, CZAS.uderza - .05, CZAS.uderza + .9) : 0
    m.visible = final === (grupa === "koniec") && uciekaj < 1
    m.position.set(x + sin(t * .22 + faza) * .55 + Math.sign(x) * 9 * uciekaj, y + sin(t * .31 + faza * 2) * .16 - 5 * uciekaj, z)
    m.scale.x = znak
    m.material.opacity = 1 - uciekaj
  }
  return { az, el, D, C: V(cx, cy, cz), przes: przes + wstrzas, ost, otwor }
}

/* ---------- uśrednianie próbek ---------- */
const cel = (type, depthBuffer) => new T.WebGLRenderTarget(W * GESTOSC, H * GESTOSC, { type, depthBuffer, minFilter: T.NearestFilter, magFilter: T.NearestFilter })
const probka = cel(T.HalfFloatType, true)
let A = cel(T.FloatType, false), B = cel(T.FloatType, false)
const przejscie = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader, uniforms, depthTest: false, depthWrite: false })
const suma = przejscie("uniform sampler2D a, b; uniform float w; varying vec2 v; void main() { gl_FragColor = vec4(texture2D(a, v).rgb + texture2D(b, v).rgb * w, 1.); }", { a: { value: null }, b: { value: null }, w: { value: 0 } })
// Miękkie domknięcie świateł, przeliczenie na sRGB i odrobina szumu przeciw paskom na niebie.
const wynik = przejscie(`uniform sampler2D a; varying vec2 v;
  float los(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 c = max(texture2D(a, v).rgb, 0.);
    c = min(c, vec3(.9)) + .1 * (1. - exp(-max(c - .9, 0.) / .1));
    c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(vec3(.0031308), c));
    gl_FragColor = vec4(c + (los(gl_FragCoord.xy) - .5) / 255., 1.);
  }`, { a: { value: null } })
const kwadrat = new T.Mesh(new T.PlaneGeometry(2, 2), suma), kw = new T.Scene(), kk = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
kwadrat.frustumCulled = false
kw.add(kwadrat)
const halton = (i, b) => { let f = 1, x = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; x += f * (i % b) } return x }
const MIGAWKA = .55 / 60

function obraz(t, n) {
  r.setRenderTarget(A); r.setClearColor(0, 1); r.clear()
  for (let i = 0; i < n; i++) {
    // Podmiana sceny nie może wejść w rozmycie ruchu, bo mignęłyby obie naraz.
    const chwila = t + ((i + .5) / n - .5) * MIGAWKA
    const { az, el, D, C, przes, ost, otwor } = ustaw((chwila < CZAS.zmiana) === (t < CZAS.zmiana) ? chwila : t)
    const P = V(sin(az) * cos(el), sin(el), cos(az) * cos(el)).multiplyScalar(D).add(C)
    kam.position.copy(P); kam.lookAt(C); kam.updateMatrixWorld()
    const prawo = V(0, 0, 0).setFromMatrixColumn(kam.matrixWorld, 0), gora = V(0, 0, 0).setFromMatrixColumn(kam.matrixWorld, 1), F = P.clone().lerp(C, (D + ost) / D)
    for (const m of obloki) m.quaternion.copy(kam.quaternion)
    // Kolejność próbek w obiektywie jest inna niż w czasie, żeby rozmycia nie układały się w smugi.
    const j = (i * 29) % n, kat = j * 2.399963, q = Math.sqrt((j + .5) / n)
    kam.position.addScaledVector(prawo, cos(kat) * q * otwor).addScaledVector(gora, sin(kat) * q * otwor)
    kam.lookAt(F)
    kam.setViewOffset(W, H, (halton(i, 2) - .5) / GESTOSC, (halton(i, 3) - .5) / GESTOSC - przes, W, H)
    slonce.position.set(-10 + cos(kat * 1.7 + 1) * q * 2.6, 26, 13 + sin(kat * 1.7 + 1) * q * 2.6)
    r.setRenderTarget(probka); r.render(sc, kam)
    kwadrat.material = suma
    suma.uniforms.a.value = A.texture; suma.uniforms.b.value = probka.texture; suma.uniforms.w.value = 1 / n
    r.setRenderTarget(B); r.render(kw, kk);
    [A, B] = [B, A]
  }
  r.setRenderTarget(null)
  kwadrat.material = wynik
  wynik.uniforms.a.value = A.texture
  r.render(kw, kk)
}

/* ---------- napisy i paski ---------- */
const napisy = NAPISY.map(([a, b, szeroki, waski]) => {
  const el = document.createElement("p")
  el.className = "napis"
  el.innerHTML = (PION ? waski : szeroki).split("|").map(w => w.split(" ").map(s => `<span>${s}</span>`).join(" ")).join("<br>")
  document.getElementById("napisy").append(el)
  return { a, b, el, slowa: [...el.querySelectorAll("span")] }
})
const paski = Object.entries(PASKI).map(([id, [a, b]]) => ({ a, b, el: document.getElementById(id) }))
const zapisani = document.querySelector("#p-zapisy em"), zapisz = document.querySelector("#p-zapisy u"), przypomnij = document.querySelector("#p-dlug u"), dotyk = document.getElementById("dotyk")
const zaslona = document.getElementById("zaslona")
for (const [obr, w, x, y, odb] of [[ob1, 78, -14, 7, 0], [ob2, 84, 44, 5, 1], [ob3, 66, 16, 10, 0], [ob2, 80, -12, 66, 1], [ob1, 82, 40, 67, 0], [ob3, 64, 18, 71, 1]]) {
  const i = obr.cloneNode()
  const sk = PION ? 1.7 : 1
  i.style.cssText = `width:${w * sk}%;left:${50 + (x + w / 2 - 50) * 1 - w * sk / 2}%;top:${y}%;transform:scaleX(${odb ? -1 : 1})`
  zaslona.append(i)
}
await Promise.all([...document.images].map(i => i.decode()))

function nakladka(t) {
  for (const { a, b, el, slowa } of napisy) {
    el.hidden = t < a || t > b
    if (el.hidden) continue
    slowa.forEach((s, i) => {
      const w = a === 0 ? 1 : hamuj(od(t, a + i * .055, a + i * .055 + .55)), z = plynnie(od(t, b - .3 + i * .012, b - .02))
      s.style.opacity = w * (1 - z)
      s.style.transform = `translateY(${(1 - w) * 54 - z * 26}px)`
    })
  }
  for (const { a, b, el } of paski) {
    const w = sprezyna((t - a) * .85), z = plynnie(od(t, b - .2, b))
    el.style.visibility = t >= a && t <= b ? "visible" : "hidden"
    el.style.opacity = og((t - a) * 9) * (1 - z)
    el.style.transform = `translateX(-50%) translateY(${-z * 16}px) scale(${mix(.72, 1, w)})`
  }
  // Każdy zapis to jedno dotknięcie przycisku.
  const ile = LUDZIE.slice(0, 12).filter((_, i) => t >= CZAS.lad(i)).length, komplet = t > CZAS.lad(11) + .12
  zapisani.textContent = `${ile}/12`
  zapisz.textContent = komplet ? "Komplet" : "Zapisz się"
  zapisz.className = komplet ? "gotowe" : ""
  const klik = max(...LUDZIE.slice(0, 12).map((_, i) => { const s = t - CZAS.lad(i) + .1; return s > 0 && s < .16 ? sin(s / .16 * PI) : 0 }))
  zapisz.style.transform = `scale(${1 - .07 * klik})`
  const p = od(t, CZAS.przypomnij - .12, CZAS.przypomnij + .1)
  przypomnij.style.transform = `scale(${1 - .09 * sin(p * PI)})`
  const palec = t < 12 ? [5.45, CZAS.lad(11) + .2, zapisz, klik] : [CZAS.przypomnij - .5, CZAS.przypomnij + .16, przypomnij, sin(p * PI)]
  const r0 = palec[2].getBoundingClientRect(), sila = og((t - palec[0]) * 6) * (1 - og((t - palec[1]) * 7))
  dotyk.style.opacity = t >= palec[0] ? sila : 0
  dotyk.style.transform = `translate(${r0.x + r0.width * .74}px, ${r0.y + r0.height * .66 + (1 - og((t - palec[0]) * 4)) * 60}px) scale(${1 - .28 * palec[3]})`
  const z = od(t, CZAS.zaslona, CZAS.odslona)
  zaslona.style.visibility = z > 0 && z < 1 ? "visible" : "hidden"
  zaslona.style.transform = `translateY(${mix(54, -106, mix(z, plynnie(z), .35))}%)`
}

window.klatka = async (t, n = 48) => {
  nakladka(t)
  obraz(t, n)
  await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)))
}
window.gotowe = true
