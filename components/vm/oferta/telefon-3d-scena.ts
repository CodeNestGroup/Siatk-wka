/**
 * Co to jest: model telefonu z aluminiową ramą i wymiennym ekranem.
 * Eksportuje: utworzScene.
 * Robi: rysuje na żądanie pojedynczą klatkę z zadanym nachyleniem i przenikaniem ekranów.
 * Używany przez: Telefon3D w components/vm/oferta/telefon-3d.tsx.
 * Uwagi: moduł ładowany dopiero w pobliżu sekcji. Wymiary w jednostkach sceny.
 */
import * as T from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"

export function utworzScene(canvas: HTMLCanvasElement, obrazy: HTMLImageElement[]) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  const scena = new T.Scene()
  const kamera = new T.PerspectiveCamera(26, 1, 0.1, 40)
  const telefon = new T.Group()
  scena.add(telefon)
  const pokoj = new RoomEnvironment()
  const generator = new T.PMREMGenerator(renderer)
  const otoczenie = generator.fromScene(pokoj)
  scena.environment = otoczenie.texture
  pokoj.dispose()
  generator.dispose()

  const metal = (color: number, roughness = .24, metalness = .88) =>
    new T.MeshPhysicalMaterial({ color, roughness, metalness })
  const aluminium = metal(0xd0d5df)
  const chrom = metal(0xf4f6ff, .12)
  const szklo = metal(0x080910, .18, .46)
  const czern = new T.MeshBasicMaterial({ color: 0x050509 })
  const tekstury = obrazy.map(obraz => {
    const mapa = new T.Texture(obraz)
    mapa.colorSpace = T.SRGBColorSpace
    mapa.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    mapa.needsUpdate = true
    return mapa
  })
  const ekran = new T.MeshBasicMaterial({ map: tekstury[0] })

  // Ta sama geometria i test głębokości zachowują obrys ekranu oraz wyspę nad zrzutem.
  const nakladka = new T.MeshBasicMaterial({
    map: tekstury[0], transparent: true, depthWrite: false,
  })

  function dodaj(g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) {
    const element = new T.Mesh(g, m)
    element.position.set(x, y, z)
    telefon.add(element)
  }

  function obrys(w: number, h: number, r: number) {
    const s = new T.Shape()
    const x = w / 2 - r, y = h / 2 - r
    const a = Math.PI / 2
    s.absarc(x, y, r, 0, a, false)
    s.absarc(-x, y, r, a, 2*a, false)
    s.absarc(-x, -y, r, 2*a, 3*a, false)
    s.absarc(x, -y, r, 3*a, 4*a, false)
    return s
  }

  function plyta(w: number, h: number, r: number, d: number, b: number, m: T.Material,
                 z: number, x = 0, y = 0) {
    const g = new T.ExtrudeGeometry(obrys(w-2*b, h-2*b, r-b), {
      depth: d-2*b, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 12,
    })
    dodaj(g, m, x, y, z-d/2+b)
  }

  const h = 2 * 1464 / 720
  plyta(2.16, h+.16, .34, .24, .038, aluminium, 0)
  plyta(2.12, h+.12, .32, .036, .015, szklo, .125)
  const panel = new T.ShapeGeometry(obrys(2, h, .27), 16)
  const { position, uv } = panel.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i)/2+.5, position.getY(i)/h+.5)
  }
  dodaj(panel, ekran, 0, 0, .144)
  const kolejny = new T.Mesh(panel, nakladka)
  kolejny.position.z = .144
  telefon.add(kolejny)
  plyta(.51, .133, .066, .004, .001, czern, .147, 0, h/2-.117)
  const soczewka = metal(0x172550, .1, .6)
  dodaj(new T.CircleGeometry(.033, 32), soczewka, .18, h/2-.117, .15)

  for (const [x,y,l] of [[1.083,.4,.55],[-1.083,1.12,.19],[-1.083,.63,.36],[-1.083,.15,.36]]) {
    dodaj(new RoundedBoxGeometry(.05,l,.103,3,.023), chrom, x,y,0)
  }
  plyta(2.1,h+.1,.315,.026,.01,metal(0x293552,.46,.38),-.122)

  return {
    // Shadery kompilują się w tle. Bez tego pierwsza klatka zatrzymywała całą stronę.
    skompiluj: () => renderer.compileAsync(scena, kamera),
    rozmiar() {
      const w = canvas.clientWidth, h = canvas.clientHeight
      if (!w || !h) return
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(w,h,false)
      kamera.aspect = w/h
      kamera.position.z = Math.max(10.55, 6.35/kamera.aspect)
      kamera.updateProjectionMatrix()
    },
    // Telefon stoi w lekkim skosie. x i y to nachylenie za kursorem i skręt przy wjeździe na ekran, bez kołysania.
    rysuj(od: number, doEkranu: number, postep: number, x: number, y: number) {
      ekran.map = tekstury[od]
      kolejny.visible = od !== doEkranu
      nakladka.map = tekstury[doEkranu]
      nakladka.opacity = postep
      telefon.rotation.set(.055+y, -.24+x, -.047, "ZXY")
      renderer.render(scena,kamera)
    },
    zwolnij() {
      const geometrie = new Set<T.BufferGeometry>()
      const materialy = new Set<T.Material>()
      telefon.traverse(o => {
        if (o instanceof T.Mesh) {
          geometrie.add(o.geometry)
          materialy.add(o.material)
        }
      })
      geometrie.forEach(g => g.dispose())
      materialy.forEach(m => m.dispose())
      tekstury.forEach(t => t.dispose())
      otoczenie.dispose()
      renderer.dispose()
    },
  }
}
