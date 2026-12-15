/**
 * Co to jest: nocna hala na ekranie logowania, z parkietem, siatką i piłką.
 * Eksportuje: uruchomScene — zwraca funkcję zatrzymaj zwalniającą zasoby GPU.
 * Używany przez: TloLogowania, tylko po sprawdzeniu możliwości urządzenia.
 * Uwagi: połysk i światło na podłodze są malowane raz, bez map cieni i odbić w czasie rzeczywistym.
 * Kolor ośmiu paneli, szwy i mikrowgłębienia piłki powstają razem przy starcie sceny.
 * Kamera obraca się wokół osi odbicia. Kadr uwzględnia miejsce pod hasłem lub nad kartą.
 */
import * as T from "three"

const lampy = [
  [1, 6, -4],
  [3.2, 6, -2.6],
  [5.4, 6, -1.2],
  [7.6, 6, 0.2],
]

function tekstura(w: number, h: number, rysuj: (ctx: CanvasRenderingContext2D) => void) {
  const obraz = document.createElement("canvas")
  obraz.width = w
  obraz.height = h
  const ctx = obraz.getContext("2d")
  if (!ctx) throw new Error("Brak płótna 2D")
  rysuj(ctx)
  const mapa = new T.CanvasTexture(obraz)
  mapa.colorSpace = T.SRGBColorSpace
  return mapa
}

function parkiet(telefon: boolean) {
  const skala = telefon ? .5 : 1
  return tekstura(2048 * skala, 1024 * skala, ctx => {
    ctx.scale(skala, skala)
    ctx.fillStyle = "#995232"
    ctx.fillRect(0, 0, 2048, 1024)
    for (let y = 0; y < 1024; y += 8) {
      for (let x = -Math.random() * 96; x < 2048; x += 96) {
        ctx.fillStyle = `rgba(255,196,126,${Math.random() * .28})`
        ctx.fillRect(x, y, 95, 7.5)
      }
    }
    // Skala uwzględnia pas za liniami końcowymi.
    ctx.save()
    ctx.translate(1024, 512)
    ctx.scale(64, 1024 / 22.4)
    ctx.strokeStyle = "#ffedcf"
    ctx.lineWidth = .055
    ctx.fillStyle = ctx.strokeStyle
    ctx.strokeRect(-4.5, -9, 9, 18)
    for (const z of [-3, 0, 3]) ctx.fillRect(-4.5, z, 9, .05)
    ctx.restore()
    // Długie, lekko poszarpane refleksy wzdłuż włókien drewna.
    ctx.globalCompositeOperation = "screen"
    for (const x of [930, 1100, 1260, 1430]) {
      for (let y = 0; y < 1024; y += 1 / skala) {
        const srodek = x + (Math.random() - .5) * 13
        const promien = 22 + Math.random() * 80
        const blask = ctx.createLinearGradient(srodek - promien, 0, srodek + promien, 0)
        blask.addColorStop(0, "transparent")
        blask.addColorStop(.5, "#ffcb81")
        blask.addColorStop(1, "transparent")
        ctx.fillStyle = blask
        ctx.globalAlpha = .3 + Math.random() * .55
        ctx.fillRect(srodek - promien, y, promien * 2, 1 / skala)
      }
    }
    ctx.globalCompositeOperation = "source-over"
    ctx.globalAlpha = 1
    const cien = ctx.createLinearGradient(0, 0, 0, 1024)
    cien.addColorStop(0, "#091132ee")
    cien.addColorStop(.48, "#130f2522")
    cien.addColorStop(1, "#100d23aa")
    ctx.fillStyle = cien
    ctx.fillRect(0, 0, 2048, 1024)
    // Poza boiskiem rozciągamy tylko jednolicie ciemny skraj tekstury.
    for (const [x, y, dx, dy] of [[0, 0, 128, 0], [2048, 0, -128, 0], [0, 0, 0, 80], [0, 1024, 0, -80]]) {
      const brzeg = ctx.createLinearGradient(x, y, x + dx, y + dy)
      brzeg.addColorStop(.05, "#110f25")
      brzeg.addColorStop(1, "#110f2500")
      ctx.fillStyle = brzeg
      ctx.fillRect(0, 0, 2048, 1024)
    }
  })
}

function pilka(telefon: boolean) {
  const w = telefon ? 768 : 1536
  const h = w / 2
  const kolor = new ImageData(w, h)
  const relief = new ImageData(w, h)
  // Cztery pary skrzydeł. Przesunięcie południków zależy od szerokości
  // geograficznej, więc wzór zamyka się dokładnie po pełnym obrocie.
  const para = w / 4
  const radian = h / Math.PI
  const rzedy = 84
  for (let y = 0; y < h; y++) {
    const v = (y + .5) / h
    const kat = (v - .5) * Math.PI
    const obwod = Math.cos(kat)
    const luk = -.22 * Math.sin(3 * kat) + .45 * kat
    const nachylenie = (-.66 * Math.cos(3 * kat) + .45) * obwod
    const skalaSzwu = obwod / Math.sqrt(1 + nachylenie ** 2)
    const polPasa = radian * (.265 + .06 * nachylenie ** 2)
    // Mniej punktów w krótszych rzędach przy biegunach, co drugi rząd przesunięty.
    const rzad = Math.floor(v * rzedy)
    const punkty = Math.round(1.73 * rzedy * Math.sin(Math.PI * (rzad + .5) / rzedy))
    const dy = (v * rzedy - rzad - .5) * .866
    for (let x = 0; x < w; x++) {
      const u = x + .5 - luk * radian
      const brzeg = Math.abs(u - para * Math.round(u / para)) - polPasa
      const odleglosc = brzeg * skalaSzwu
      const zolty = T.MathUtils.clamp(.5 + odleglosc, 0, 1)
      const szew = Math.max(0, 1 - Math.abs(odleglosc) / (radian * .018))
      const kolumna = (x + .5) / w * punkty + .5 * (rzad % 2)
      const dx = kolumna - Math.round(kolumna)
      const dolek = Math.max(0, 1 - 19 * (dx * dx + dy * dy))
      const ton = 1 - .42 * szew ** 2 - .09 * dolek
      const i = 4 * (y * w + x)
      kolor.data[i] = (28 + 214 * zolty) * ton
      kolor.data[i + 1] = (44 + 139 * zolty) * ton
      kolor.data[i + 2] = (156 - 151 * zolty) * ton
      kolor.data[i + 3] = 255
      relief.data[i] = 255 * (1 - .95 * szew ** 2) * (1 - .38 * dolek)
      relief.data[i + 3] = 255
    }
  }
  const map = tekstura(w, h, ctx => ctx.putImageData(kolor, 0, 0))
  const bumpMap = tekstura(w, h, ctx => ctx.putImageData(relief, 0, 0))
  bumpMap.colorSpace = T.NoColorSpace
  map.wrapS = bumpMap.wrapS = T.RepeatWrapping
  const segmenty = telefon ? 40 : 72
  const bryla = new T.SphereGeometry(1, segmenty, segmenty / 2)
  bryla.rotateZ(Math.PI / 2)
  return new T.Mesh(bryla, new T.MeshPhysicalMaterial({
    map, bumpMap, bumpScale: .48, roughness: .55, clearcoat: .12, clearcoatRoughness: .38,
  }))
}

function hala(scena: T.Scene, telefon: boolean) {
  scena.background = new T.Color(0x0a1240)
  scena.fog = new T.Fog(0x091333, 10, 25)
  const boisko = new T.Group()
  boisko.position.x = 2.1
  boisko.rotation.y = -.22
  scena.add(boisko)
  const drewno = parkiet(telefon)
  drewno.center.set(.5, .5)
  drewno.repeat.set(192 / 32, 160 / 22.4)
  const podloga = new T.Mesh(new T.PlaneGeometry(192, 160), new T.MeshBasicMaterial({ map: drewno }))
  podloga.rotation.x = -Math.PI / 2
  boisko.add(podloga)

  const siatka = tekstura(1024, 128, ctx => {
    ctx.fillStyle = "#aab8d5aa"
    for (let x = 0; x < 1024; x += 12) ctx.fillRect(x, 0, 1, 128)
    for (let y = 0; y < 128; y += 12) ctx.fillRect(0, y, 1024, 1)
    ctx.fillStyle = "#fff2dc"
    ctx.fillRect(0, 0, 1024, 8)
    ctx.fillRect(0, 123, 1024, 5)
    ctx.fillRect(0, 0, 5, 128)
    ctx.fillRect(1019, 0, 5, 128)
  })
  const siec = new T.Mesh(new T.PlaneGeometry(9.8, 1), new T.MeshBasicMaterial({
    map: siatka, transparent: true, depthWrite: false,
  }))
  siec.position.y = 1.93
  siec.renderOrder = 2
  boisko.add(siec)
  const prawySlupek = boisko.localToWorld(new T.Vector3(4.95, 0, 0))
  for (const x of [-4.95, 4.95]) {
    const slupek = new T.Mesh(new T.CylinderGeometry(.055, .055, 2.65, 12), new T.MeshPhongMaterial({ color: 0xa2acc5 }))
    slupek.position.set(x, 1.325, 0)
    const oslona = new T.Mesh(new T.CylinderGeometry(.12, .12, 1.95, 12), new T.MeshPhongMaterial({ color: 0x142973 }))
    oslona.position.set(x, .975, 0)
    boisko.add(slupek, oslona)
  }

  const sciana = tekstura(512, 128, ctx => {
    const tlo = ctx.createLinearGradient(0, 0, 0, 128)
    tlo.addColorStop(0, "#050817")
    tlo.addColorStop(.75, "#203154")
    tlo.addColorStop(1, "#0b1124")
    ctx.fillStyle = tlo
    ctx.fillRect(0, 0, 512, 128)
    ctx.fillStyle = "#03081a55"
    for (let x = 0; x < 512; x += 32) ctx.fillRect(x, 0, 1, 128)
    for (const y of [24, 27, 119]) ctx.fillRect(0, y, 512, 1)
  })
  sciana.wrapS = T.RepeatWrapping
  sciana.repeat.x = 4
  const tyl = new T.Mesh(new T.PlaneGeometry(240, 20), new T.MeshBasicMaterial({ map: sciana, fog: false }))
  tyl.position.set(0, 10, -10)
  scena.add(tyl)

  const belki = []
  for (let z = -12; z <= 3; z += 2) {
    belki.push(-48, 6.5, z, 48, 6.5, z, -48, 7, z, 48, 7, z)
    for (let x = -48; x < 48; x++) belki.push(x, 6.5, z, x + 1, 7, z, x + 1, 7, z, x + 2, 6.5, z)
  }
  scena.add(new T.LineSegments(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(belki, 3)),
    new T.LineBasicMaterial({ color: 0x554857 })))

  const blask = tekstura(128, 128, ctx => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, "#fff")
    gradient.addColorStop(.23, "#ffffff77")
    gradient.addColorStop(1, "#ffffff00")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
  const reflektor = tekstura(128, 64, ctx => {
    ctx.fillStyle = "#fff7e2"
    for (const x of [2, 45, 88]) for (const y of [2, 34]) ctx.fillRect(x, y, 38, 28)
  })
  // Wygaszamy brzegi stożka i jego podstawę, żeby nie było widać konturu bryły.
  const snop = new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    vertexShader: `
      varying float sila;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        float krawedz = max(0., dot(normalMatrix * normal, normalize(-p.xyz)));
        sila = krawedz * krawedz * uv.y * uv.y;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying float sila;
      void main() { gl_FragColor = vec4(1., .72, .4, .45 * sila); }`,
  })
  const stozek = new T.CylinderGeometry(.32, 2.1, 6, 32, 12, true)
  const oprawa = new T.PlaneGeometry(.72, .32)
  const zarowki = new T.MeshBasicMaterial({ map: reflektor, transparent: true, fog: false, depthWrite: false })
  const poswiata = new T.SpriteMaterial({ map: blask, color: 0xffc182, blending: T.AdditiveBlending, depthWrite: false, fog: false })
  for (const [x, y, z] of lampy) {
    const lampa = new T.Mesh(oprawa, zarowki)
    lampa.position.set(x, y, z)
    lampa.rotation.z = .13
    const aureola = new T.Sprite(poswiata)
    aureola.position.copy(lampa.position)
    aureola.scale.setScalar(2.6)
    const swiatlo = new T.Mesh(stozek, snop)
    swiatlo.position.set(x - .52, y / 2, z)
    swiatlo.rotation.z = -.175
    scena.add(lampa, aureola, swiatlo)
  }

  const liczba = telefon ? 150 : 600
  const pyl = new Float32Array(liczba * 3)
  for (let i = 0; i < liczba; i++) {
    const [x, , z] = lampy[i % lampy.length]
    const h = Math.random() * 5.8
    const r = Math.random() * (.35 + h * .29)
    const kat = Math.random() * Math.PI * 2
    pyl.set([x - .175 * h + r * Math.cos(kat), 6 - h, z + r * Math.sin(kat)], i * 3)
  }
  const kurz = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(pyl, 3)),
    new T.PointsMaterial({ size: .085, color: 0xffdfaa, map: blask, transparent: true, opacity: .8,
      blending: T.AdditiveBlending, depthWrite: false, fog: false }))
  scena.add(kurz)

  const klucz = new T.DirectionalLight(0xffefd7, 2.4)
  klucz.position.set(-3, 6, 4)
  const kontra = new T.DirectionalLight(0xffdfba, 3.5)
  kontra.position.set(4, 3, -4)
  scena.add(klucz, kontra, new T.HemisphereLight(0xe4eeff, 0x907497, 1.5))
  // Deformacja w osi świata, niezależna od obrotu paneli.
  const kula = new T.Group()
  const panele = pilka(telefon)
  kula.add(panele)
  const plama = tekstura(128, 128, ctx => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, "#fff")
    gradient.addColorStop(.34, "#ffffffd9")
    gradient.addColorStop(1, "#ffffff00")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
  const cien = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
    color: 0x070b26, map: plama, transparent: true, depthWrite: false,
  }))
  cien.rotation.x = -Math.PI / 2
  scena.add(kula, cien)
  return { kula, panele, cien, kurz, liczba, prawySlupek }
}

const zPilki = 6.5
const zKamery = 12

function odbicie({ kula, panele, cien }: ReturnType<typeof hala>, czas: number, promien: number, skok: number) {
  const okres = 1.24
  const kontakt = .08
  // Start w najwyższym punkcie. Na obu końcach paraboli spód piłki dotyka parkietu.
  const faza = (czas + (okres - kontakt) / 2) % okres
  const lot = Math.min(1, faza / (okres - kontakt))
  const wysokosc = 4 * lot * (1 - lot)
  const nacisk = Math.sin(Math.PI * Math.max(0, faza - (okres - kontakt)) / kontakt)
  const pion = 1 - .09 * nacisk + .04 * (1 - wysokosc) ** 2 * Math.min(1, 6 * wysokosc)
  const bok = promien / Math.sqrt(pion)
  kula.scale.set(bok, promien * pion, bok)
  kula.position.y = kula.scale.y + skok * wysokosc
  panele.rotation.set(czas * .35, -.32 * Math.cos(czas * .27), -.16, "ZYX")
  cien.scale.setScalar(promien * (3.3 + 2.4 * wysokosc))
  cien.material.opacity = .98 - .68 * wysokosc
}

type Opcje = {
  profil: { telefon: boolean; gl: WebGL2RenderingContext }
  poGotowosci: () => void
  poBledzie: () => void
}

export function uruchomScene(kontener: HTMLElement, { profil, poGotowosci, poBledzie }: Opcje) {
  const { gl, telefon } = profil
  const canvas = gl.canvas as HTMLCanvasElement
  const scena = new T.Scene()
  const kamera = new T.PerspectiveCamera(45, 1, .02, 50)
  let renderer: T.WebGLRenderer | undefined
  let obserwator: ResizeObserver | undefined
  let klatka = 0
  let koniec = false
  let zwolniono = false
  let sprzatniecie = 0
  let celX = 0, celY = 0

  function mysz(e: PointerEvent) {
    celX = T.MathUtils.clamp(2 * e.clientX / window.innerWidth - 1, -1, 1)
    celY = T.MathUtils.clamp(1 - 2 * e.clientY / window.innerHeight, -1, 1)
  }

  function odlacz() {
    koniec = true
    cancelAnimationFrame(klatka)
    obserwator?.disconnect()
    document.removeEventListener("visibilitychange", widocznosc)
    window.removeEventListener("pointermove", mysz)
    canvas.removeEventListener("webglcontextlost", blad)
  }

  function zatrzymaj() {
    if (zwolniono) return
    zwolniono = true
    odlacz()
    clearTimeout(sprzatniecie)
    const zasoby = new Set<{ dispose(): void }>()
    scena.traverse(obiekt => {
      if (obiekt instanceof T.Mesh || obiekt instanceof T.LineSegments ||
          obiekt instanceof T.Points || obiekt instanceof T.Sprite) {
        zasoby.add(obiekt.geometry)
        zasoby.add(obiekt.material)
        if (obiekt.material.map) zasoby.add(obiekt.material.map)
        if (obiekt.material.bumpMap) zasoby.add(obiekt.material.bumpMap)
      }
    })
    for (const zasob of zasoby) zasob.dispose()
    scena.clear()
    renderer?.dispose()
    if (!gl.isContextLost()) {
      if (renderer) renderer.forceContextLoss()
      else gl.getExtension("WEBGL_lose_context")?.loseContext()
    }
    renderer = undefined
    canvas.remove()
  }

  function blad() {
    if (koniec) return
    odlacz()
    poBledzie()
    // Ostatnia klatka zostaje pod gradientem na czas przenikania do zdjęcia.
    sprzatniecie = window.setTimeout(zatrzymaj, 850)
  }

  let poprzednia = 0, czas = 0
  let pomiar = 0, klatki = 0
  let jakosc: "pelna" | "niska" | "sprawdzona" = "pelna"
  let x = 0, y = 0
  let promien = 0, skok = 0, os = 0, poziom = 0
  let gotowa = false
  let obiekty: ReturnType<typeof hala>

  function widocznosc() {
    cancelAnimationFrame(klatka)
    poprzednia = 0
    if (!document.hidden && !koniec) klatka = requestAnimationFrame(rysuj)
  }

  function rysuj(teraz: number) {
    if (koniec || !renderer) return
    try {
      const dt = poprzednia ? (teraz - poprzednia) / 1000 : 0
      poprzednia = teraz
      if (jakosc !== "sprawdzona" && dt > 0) {
        pomiar += dt
        klatki++
        if (pomiar >= 2) {
          const fps = klatki / pomiar
          if (jakosc === "pelna" && fps < 30) {
            renderer.setPixelRatio(1)
            obiekty.kurz.geometry.setDrawRange(0, obiekty.liczba / 2)
            jakosc = "niska"
            pomiar = klatki = 0
          } else if (jakosc === "niska" && fps < 24) {
            return blad()
          } else jakosc = "sprawdzona"
        }
      }

      czas += Math.min(dt, .1)
      const lagodzenie = 1 - Math.exp(-3 * dt)
      x += (celX - x) * lagodzenie
      y += (celY - y) * lagodzenie
      const dx = telefon ? .26 * Math.sin(czas * .32) : .52 * x
      const dy = Math.min(1, poziom / .5) * (telefon ? .08 * Math.sin(czas * .23) : .16 * y)
      const najazd = Math.pow(Math.max(0, 1 - czas / 1.6), 4)
      kamera.position.set(os + dx, poziom + dy, zKamery + .65 * najazd)
      kamera.lookAt(os, poziom, zPilki)
      odbicie(obiekty, czas, promien, skok)
      const { kurz } = obiekty
      kurz.position.set(dx * .23, dy * .23, 0)
      // Różne fazy ruchu zapobiegają przesuwaniu się całej chmury w jednym rytmie.
      const pyl = kurz.geometry.attributes.position
      const liczba = Math.min(pyl.count, kurz.geometry.drawRange.count)
      const krok = .045 * Math.min(dt, .1)
      for (let i = 0; i < liczba; i++) {
        pyl.setX(i, pyl.getX(i) + krok * Math.cos(czas * .4 + i))
        pyl.setY(i, pyl.getY(i) + krok * Math.sin(czas * .32 + i * 7))
      }
      pyl.needsUpdate = true
      renderer.render(scena, kamera)
      if (gl.isContextLost()) return blad()
      if (!gotowa) {
        gotowa = true
        poGotowosci()
      }
      klatka = requestAnimationFrame(rysuj)
    } catch {
      blad()
    }
  }

  try {
    canvas.addEventListener("webglcontextlost", blad)
    renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: !telefon })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, telefon ? 1.25 : 1.75))
    obiekty = hala(scena, telefon)
    kontener.appendChild(canvas)
    const ekran = kontener.closest(".glog")
    const karta = ekran?.querySelector<HTMLElement>(".gkarta")
    const haslo = ekran?.querySelector<HTMLElement>(".glog-h")
    function rozmiar() {
      const w = kontener.clientWidth, h = kontener.clientHeight
      if (!w || !h || !renderer) return
      renderer.setSize(w, h, false)
      // Oś optyczna przechodzi przez tor piłki. Przesuwamy okno projekcji,
      // żeby przy obrocie kamery tor nie uciekał w stronę formularza.
      const wasko = !haslo?.offsetHeight
      const pas = wasko ? karta?.offsetTop ?? h * .15 : h
      const gora = wasko ? 0 : haslo.offsetTop + haslo.offsetHeight
      const dol = pas * .89
      const miejsce = Math.max(1, dol - gora)
      const ogniskowa = Math.max(w * .32, pas * 1.25)
      const metrNaPiksel = (zKamery - zPilki) / ogniskowa
      const przesuniecie = wasko ? w * .22 : Math.min(w * .2, 225)
      // Prawy słupek w okolicy 90% szerokości kadru daje punkt odniesienia
      // dla ruchu lamp. Na szerokim monitorze zostajemy blisko środka boiska.
      const slupek = obiekty.prawySlupek
      const doSlupka = (w * .4 - przesuniecie) * (zKamery - slupek.z) / ogniskowa
      os = wasko ? 3.2 : Math.max(2.1, slupek.x - doSlupka)
      poziom = Math.min(1.5, pas * .34 * metrNaPiksel)
      const horyzont = dol - poziom / metrNaPiksel
      kamera.fov = T.MathUtils.radToDeg(2 * Math.atan(h / (2 * ogniskowa)))
      kamera.setViewOffset(w, h, -przesuniecie, h / 2 - horyzont, w, h)
      promien = metrNaPiksel * Math.min(w * .105, miejsce * .22)
      skok = miejsce * .93 * metrNaPiksel - 2 * promien
      obiekty.kula.position.set(os, promien, zPilki)
      obiekty.cien.position.set(os, .002, zPilki)
    }
    rozmiar()
    obserwator = new ResizeObserver(rozmiar)
    obserwator.observe(kontener)
    if (karta) obserwator.observe(karta)
    if (haslo) obserwator.observe(haslo)
    if (!telefon) window.addEventListener("pointermove", mysz)
    document.addEventListener("visibilitychange", widocznosc)
    widocznosc()
  } catch {
    blad()
  }
  return { zatrzymaj }
}
