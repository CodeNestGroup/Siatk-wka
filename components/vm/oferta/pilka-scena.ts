/**
 * Co to jest: scena piłki ESCO i lot między elementami [data-pilka] na /o-aplikacji.
 * Eksportuje: uruchomScene — podpina ruch i zwalnia zasoby po przerwaniu przez AbortSignal.
 * Używany przez: PilkaLot po sprawdzeniu urządzenia i utworzeniu kontekstu WebGL2.
 * Uwagi: kamera ortograficzna operuje w pikselach CSS. Pozycje czytamy z ekranu,
 * żeby piłka trzymała się sekcji również podczas płynnego przewijania.
 */
import * as T from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

// Kolor panelu i cień w szwie są zapisane w wierzchołkach. Osobne UV dla
// nadruku pozwalają zachować ostry znak bez powielania faktury na 18 panelach.
const wierzcholki = /* glsl */ `
  attribute vec4 tangent;
  attribute vec2 uv1;
  varying vec4 vUv;
  varying vec3 vN, vT, vKolor, vP;
  void main() {
    vUv = vec4(uv, uv1);
    vKolor = color.rgb;
    vN = normalize(normalMatrix * normal);
    vT = normalize(mat3(modelViewMatrix) * tangent.xyz);
    vP = normalize(mat3(modelViewMatrix) * position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`

// Miękkie światło z lewej, chłodna kontra i odbicie od podłoża, bez map środowiska.
// Taki sam układ lamp i materiał służą do renderowania obu obrazów zastępczych.
const powierzchnia = /* glsl */ `
  uniform sampler2D nadruk, faktura;
  uniform float relief;
  varying vec4 vUv;
  varying vec3 vN, vT, vKolor, vP;

  float lampa(vec3 n, vec3 kierunek) {
    float x = max(0., dot(n, normalize(kierunek)) + .35) / 1.35;
    return x * x;
  }

  float polysk(vec3 n, vec3 kierunek, float ostrosc) {
    return exp((dot(n, normalize(kierunek)) - 1.) * ostrosc);
  }

  void main() {
    vec3 barwa = texture2D(nadruk, vUv.zw).rgb * vKolor;
    vec3 m = texture2D(faktura, vUv.xy).xyz * 2. - 1.;
    vec3 n = normalize(vN * m.z + relief * (vT * m.x + cross(vN, vT) * m.y));
    vec3 swiatlo = vec3(.085, .095, .155)
      + vec3(1.19, 1.165, 1.12) * lampa(n, vec3(-.65, .71, .86))
      + vec3(.67, .72, .96) * lampa(n, vec3(.93, .54, -.56))
      + vec3(.205, .156, .184) * lampa(n, vec3(.24, -1., .08))
      + vec3(.175, .165, .20) * lampa(n, vec3(.84, -.2, .6));
    float brzeg = 1. - clamp(n.z, 0., 1.);
    vec3 odbicie = vec3(1., .975, .94) * (
        .17 * polysk(n, vec3(-.37, .49, .8), 42.)
      + .048 * polysk(n, vec3(-.75, .1, .62), 53.))
      + vec3(.62, .8, 1.) * (
        .28 * polysk(n, vec3(.83, .4, .31), 27.)
      + .13 * polysk(n, vec3(-.93, .21, .13), 17.)
      + .135 * brzeg * brzeg * brzeg);
    odbicie += vec3(.025, .04, .09) * polysk(n, vec3(-.72, -.61, .19), 24.);
    vec3 wynik = (barwa * swiatlo + odbicie) * (1. - .73 * exp(-12. * max(0., vP.y + 1.)));
    vec3 nadmiar = max(wynik - .79, vec3(0.));
    gl_FragColor = vec4(wynik - nadmiar * nadmiar / (nadmiar + .21), 1.);
    #include <colorspace_fragment>
  }
`

const { clamp, degToRad, lerp, smoothstep } = T.MathUtils
const pelnyObrot = 2 * Math.PI
const obrotStartowy = "-14,32"

function przystanek(element: HTMLElement) {
  const nazwa = element.dataset.pilka
  const domyslny = nazwa === "start" ? obrotStartowy : "0,0"
  const [x, y] = (element.dataset.pilkaObrot || domyslny).split(",").map(Number)
  const obrot = new T.Quaternion().setFromEuler(new T.Euler(
    Number.isFinite(x) ? degToRad(x) : 0,
    Number.isFinite(y) ? degToRad(y) : 0,
    0,
  ))
  return { element, nazwa, obrot, x: 0, y: 0, d: 0 }
}

type Stacja = ReturnType<typeof przystanek>

// Część całkowita to numer przystanku, ułamek to postęp lotu do następnego.
// Po obu stronach środka ekranu zostawiamy czas na obejrzenie piłki w miejscu.
function odcinek(stacje: Stacja[], h: number) {
  const srodek = h * .5
  for (let i = 0; i < stacje.length - 1; i++) {
    const a = stacje[i]
    const b = stacje[i + 1]
    if (b.y < srodek) continue
    const odstep = b.y - a.y
    if (odstep <= 0) return i
    const postoj = Math.min(odstep * .145, h * .16)
    // Na bardzo wysokim ekranie otwarcie może od razu leżeć powyżej środka.
    const wyjazd = a.nazwa === "start"
      ? Math.min(h * .36, a.y - document.body.getBoundingClientRect().top - 60)
      : srodek - postoj
    const przyjazd = srodek + (b.nazwa === "cel" ? Math.min(h * .18, odstep * .3) : postoj)
    return i + clamp((wyjazd - a.y) / Math.max(1, odstep + wyjazd - przyjazd), 0, 1)
  }
  return stacje.length - 1
}

function sprezyna() {
  let stan = NaN
  let predkosc = 0
  return (cel: number, dt: number) => {
    // Rozwiązanie krytycznie tłumionej sprężyny, niezależne od Hz monitora.
    // Przy skoku kotwicą pomijamy sekcje, których już nie ma w kadrze.
    const roznica = stan - cel
    if (!Number.isFinite(stan) || Math.abs(roznica) > 1.1 || !dt) {
      stan = cel
      predkosc = 0
    } else {
      const omega = 46
      const zanik = Math.exp(-omega * dt)
      const korekta = (predkosc + omega * roznica) * dt
      stan = cel + (roznica + korekta) * zanik
      predkosc = (predkosc - omega * korekta) * zanik
      if (Math.abs(stan - cel) < .00004 && Math.abs(predkosc) < .002) {
        stan = cel
        predkosc = 0
      }
    }
    return stan
  }
}

function obslugaObrotu(obudz: () => void) {
  let start: HTMLElement | undefined
  let palec: number | null = null
  let x = 0, y = 0, czas = 0
  let vx = 0, vy = 0
  const obrot = new T.Quaternion()
  const zmiana = new T.Quaternion()
  const os = new T.Vector3()

  function obroc(dx: number, dy: number) {
    const kat = Math.hypot(dx, dy)
    if (kat > 0) obrot.premultiply(zmiana.setFromAxisAngle(os.set(dy, dx, 0).normalize(), kat)).normalize()
  }

  function zlap(e: PointerEvent) {
    if (!start || !e.isPrimary || e.button !== 0 || palec !== null) return
    // Blokujemy natywne przeciąganie obrazka. Dotyk w pionie obsługuje touch-action: pan-y.
    e.preventDefault()
    start.setPointerCapture(e.pointerId)
    palec = e.pointerId
    x = e.clientX
    y = e.clientY
    czas = e.timeStamp
    vx = vy = 0
    obudz()
  }

  function przesun(e: PointerEvent) {
    if (!start || palec !== e.pointerId) return
    const skala = 2.4 / Math.max(1, start.clientWidth)
    const dx = (e.clientX - x) * skala
    const dy = (e.clientY - y) * skala
    const dt = Math.max(.006, (e.timeStamp - czas) / 1000)
    obroc(dx, dy)
    vx = lerp(vx, clamp(dx / dt, -12, 12), .55)
    vy = lerp(vy, clamp(dy / dt, -12, 12), .55)
    x = e.clientX
    y = e.clientY
    czas = e.timeStamp
    obudz()
  }

  function pusc(e: PointerEvent) {
    if (palec !== e.pointerId) return
    if (e.type !== "pointerup" || e.timeStamp - czas > 90) vx = vy = 0
    palec = null
    obudz()
  }

  let gesty: AbortController | undefined
  function podlacz(element?: HTMLElement) {
    if (start === element) return
    gesty?.abort()
    if (palec !== null && start?.hasPointerCapture(palec)) start.releasePointerCapture(palec)
    palec = null
    vx = vy = 0
    start = element
    if (!start) return
    gesty = new AbortController()
    const { signal } = gesty
    start.addEventListener("pointerdown", zlap, { signal })
    start.addEventListener("pointermove", przesun, { signal })
    start.addEventListener("pointerup", pusc, { signal })
    start.addEventListener("pointercancel", pusc, { signal })
    start.addEventListener("lostpointercapture", pusc, { signal })
  }

  function krok(dt: number) {
    if (palec !== null || Math.hypot(vx, vy) < .008) return false
    const zanik = Math.exp(-4.3 * dt)
    obroc(vx * (1 - zanik) / 4.3, vy * (1 - zanik) / 4.3)
    vx *= zanik
    vy *= zanik
    return true
  }
  return { obrot, podlacz, krok, trzymana: () => palec !== null }
}

function final() {
  let czas = -1
  let uderzenia = 0
  // Czas lotu w górę i w dół maleje wraz z prędkością po odbiciu.
  const spadek = .39
  const sily = [1, .48, .215]
  const kontakt = .074
  return (stacja: Stacja, h: number, dt: number, dotarla: boolean) => {
    if (stacja.y > h * 1.12 || stacja.y < -stacja.d) {
      czas = -1
      uderzenia = 0
    }
    const wysokosc = Math.min(stacja.d * 1.4, h * .29)
    if (czas < 0 && dotarla && stacja.y <= h * .68 && stacja.y > stacja.d / 2) czas = 0
    if (czas < 0) {
      const podejscie = 1 - smoothstep(stacja.y, h * .68, h * 1.12)
      return { wznios: wysokosc * podejscie, ugiecie: 0, ruch: false }
    }
    czas += dt
    let t = czas - spadek
    if (t < 0) return { wznios: wysokosc * (1 - (czas / spadek) ** 2), ugiecie: 0, ruch: true }

    for (let i = 0; i < sily.length; i++) {
      const sila = sily[i]
      if (uderzenia === i) {
        uderzenia++
        window.dispatchEvent(new CustomEvent("pilka:odbicie", { detail: { sila } }))
      }
      if (t < kontakt) {
        return { wznios: 0, ugiecie: sila * Math.sin(Math.PI * t / kontakt), ruch: true }
      }
      t -= kontakt
      const lot = 2 * spadek * (sily[i + 1] ?? 0)
      if (t < lot) return { wznios: wysokosc * t * (lot - t) / spadek ** 2, ugiecie: 0, ruch: true }
      t -= lot
    }
    return { wznios: 0, ugiecie: 0, ruch: false }
  }
}

function cienKontaktowy() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { krycie: { value: 0 } },
    vertexShader: `
      varying vec2 punkt;
      void main() {
        punkt = uv - .5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform float krycie;
      varying vec2 punkt;
      void main() {
        float r = dot(punkt, punkt);
        float cien = exp(-24. * r) + .8 * exp(-95. * r);
        gl_FragColor = vec4(.03, .055, .16, krycie * cien);
      }
    `,
  })
  return new T.Mesh(new T.PlaneGeometry(), material)
}

function przygotujModel(model: T.Group) {
  const tekstury = new Set<T.Texture>()
  const materialy: T.ShaderMaterial[] = []
  const geometrie: T.BufferGeometry[] = []
  model.traverse(obiekt => {
    if (!(obiekt instanceof T.Mesh)) return
    const material = obiekt.material as T.MeshStandardMaterial
    const { map, normalMap, normalScale } = material
    if (!map || !normalMap) throw new Error("Niepełne tekstury piłki")
    map.anisotropy = normalMap.anisotropy = 4
    tekstury.add(map).add(normalMap)
    geometrie.push(obiekt.geometry)
    obiekt.material = new T.ShaderMaterial({
      vertexColors: true,
      uniforms: {
        nadruk: { value: map },
        faktura: { value: normalMap },
        relief: { value: normalScale.x },
      },
      vertexShader: wierzcholki,
      fragmentShader: powierzchnia,
    })
    materialy.push(obiekt.material)
    material.dispose()
  })
  // Średnica w pliku GLB to 21 cm. Po normalizacji skala grupy to średnica w pikselach.
  model.scale.setScalar(1 / .21)
  return () => {
    geometrie.forEach(g => g.dispose())
    materialy.forEach(m => m.dispose())
    tekstury.forEach(t => {
      t.dispose()
      if (typeof ImageBitmap !== "undefined" && t.image instanceof ImageBitmap) t.image.close()
    })
  }
}

export async function uruchomScene(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  signal: AbortSignal,
  poBledzie: () => void,
) {
  const odpowiedz = await fetch("/modele/pilka-esco.glb", { signal })
  if (!odpowiedz.ok) throw new Error("Nie udało się pobrać piłki")
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  // Tekstury w GLB idą przez adresy blob:. Domyślny ImageBitmapLoader pobiera je fetch(),
  // a CSP appki (next.config.mjs) ma connect-src tylko 'self' — tekstury się nie wczytywały.
  // TextureLoader czyta je przez <img>, a img-src pozwala na blob:, więc CSP zostaje bez zmian.
  loader.register(parser => {
    parser.textureLoader = new T.TextureLoader(parser.options.manager)
    return { name: "ESCO_tekstury_przez_img" }
  })
  const { scene: model } = await loader.parseAsync(await odpowiedz.arrayBuffer(), "")
  const zwolnijModel = przygotujModel(model)
  // Dekodowanie mogło skończyć się już po wyjściu ze strony.
  if (signal.aborted) return zwolnijModel()
  signal.addEventListener("abort", zwolnijModel, { once: true })

  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  signal.addEventListener("abort", () => renderer.dispose(), { once: true })
  const scena = new T.Scene()
  const kamera = new T.OrthographicCamera(0, 1, 0, -1, 1, 4000)
  kamera.position.z = 1800
  const pilka = new T.Group()
  pilka.add(model)
  const cien = cienKontaktowy()
  scena.add(pilka, cien)

  let szer = 0, wys = 0
  let stacje: Stacja[] = []
  const widoczne: Stacja[] = []
  let klatka = 0, poprzedniCzas = 0, kolysanie = 0
  const obroty = obslugaObrotu(obudz)
  const odbicie = final()
  const podazaj = sprezyna()
  const os = new T.Vector3()
  const obrot = new T.Quaternion()
  const bezObrotu = new T.Quaternion()
  const przechyl = new T.Euler()

  function obudz() {
    if (!klatka && !document.hidden && !signal.aborted) klatka = requestAnimationFrame(rysuj)
  }

  function zatrzymaj() {
    cancelAnimationFrame(klatka)
    poprzedniCzas = klatka = 0
  }

  function rysuj(teraz: number) {
    klatka = 0
    if (document.hidden || signal.aborted) return
    const dt = poprzedniCzas ? Math.min((teraz - poprzedniCzas) / 1000, .05) : 1 / 60
    poprzedniCzas = teraz
    try {
      if (gl.isContextLost()) return poBledzie()
      if (ustawKadr(dt)) obudz()
    } catch {
      poBledzie()
    }
  }

  function ustawKadr(dt: number) {
    widoczne.length = 0
    for (const s of stacje) {
      const r = s.element.getBoundingClientRect()
      s.d = Math.min(r.width, r.height)
      if (!s.d) continue
      s.x = r.left + r.width / 2
      s.y = r.top + r.height / 2
      widoczne.push(s)
    }
    if (!widoczne.length || !szer || !wys) {
      obroty.podlacz()
      renderer.clear()
      delete document.documentElement.dataset.pilka3d
      return false
    }

    const cel = odcinek(widoczne, wys)
    const koniec = widoczne.length - 1
    const postep = clamp(podazaj(cel, dt), 0, koniec)
    const i = Math.floor(postep)
    const a = widoczne[i]
    const b = widoczne[Math.min(i + 1, koniec)]
    const t = postep - i
    const p = smoothstep(t, 0, 1)
    const luk = 4 * p * (1 - p)
    const dx = b.x - a.x, dy = b.y - a.y
    const d = lerp(a.d, b.d, p)
    const wysokosc = Math.min(.17 * wys, .19 * dy, 70 + Math.abs(dx) * .14)
    // Długie odstępy (np. FAQ) nie mogą wyrzucać piłki poza kadr.
    // Przy małej odległości w poziomie dodatkowo wyginamy tor w bok.
    const lagodzenie = Math.min(1, .72 * wys / Math.max(1, dy))
    const naBok = (1 - smoothstep(Math.abs(dx), 0, szer * .48)) * Math.min(130, szer * .1)
    let x = lerp(a.x, b.x, p) + luk * naBok * (a.x < szer / 2 ? 1 : -1)
    // Przy szybkim przewijaniu kotwice uciekają w pionie, zanim sprężyna
    // nadąży za zmianą. Ograniczamy tę różnicę do 3% wysokości okna.
    const opoznienie = (clamp(cel - i, 0, 1) - t) * dy
    const limit = .03 * wys
    const korekta = opoznienie - limit * Math.tanh(opoznienie / limit)
    let y = lerp(a.y, b.y, lerp(t, p, lagodzenie)) - wysokosc * luk + korekta
    if (a.nazwa === "start" && t > 0) {
      // Na niskim ekranie duża piłka potrzebuje zapasu nad górną krawędzią.
      y = Math.max(y, d / 2 + 8)
    }
    if (b.nazwa === "cel" && dy > wys) {
      // Wysuń piłkę na margines, żeby między sekcjami nie zasłaniać pytań.
      const bok = smoothstep(t, 0, .3) * (1 - smoothstep(t, .7, 1))
      x = lerp(x, szer - d * .65 - 16, bok)
    }

    // Pełne obroty wracają do zadanej orientacji na końcu każdego łuku.
    // Kąt zależy od drogi, więc przewijanie wstecz odtwarza lot w odwrotną stronę.
    pilka.quaternion.slerpQuaternions(a.obrot, b.obrot, p)
    if (t > 0) {
      const droga = Math.hypot(dx, dy * .55, wysokosc * 2)
      const obwod = Math.PI * (a.d + b.d) / 2
      const obrotyLotu = clamp(Math.floor(droga / obwod + .15), 1, 3)
      os.set(dy * .55, dx, -dx * .15).normalize()
      pilka.quaternion.premultiply(obrot.setFromAxisAngle(os, pelnyObrot * obrotyLotu * p))
    }

    let ruch = postep !== cel
    const start = a.nazwa === "start" && t === 0 && cel === 0 && y + d / 2 > 0 && y - d / 2 < wys
    // Pierwsza klatka może wypaść jeszcze w trakcie animacji wejścia plakatu.
    const krycie = start && kolysanie < 1.5 ? getComputedStyle(a.element).opacity : "1"
    if (canvas.style.opacity !== krycie) canvas.style.opacity = krycie
    obroty.podlacz(start ? a.element : undefined)
    if (start && obroty.krok(dt)) ruch = true
    if (a.nazwa === "start") {
      pilka.quaternion.premultiply(obrot.copy(obroty.obrot).slerp(bezObrotu, p))
      // Dwa spokojne wahnięcia po wejściu. Po nich również otwarcie oddaje GPU.
      if (start && !obroty.trzymana() && kolysanie < 8) {
        kolysanie = Math.min(8, kolysanie + dt)
        ruch = true
      }
      const faza = kolysanie * Math.PI / 2
      const oddech = (1 - p) * (1 - Math.cos(faza)) / 2
      y -= oddech * 5
      pilka.quaternion.premultiply(obrot.setFromEuler(przechyl.set(.022 * oddech, .058 * oddech, 0)))
    } else {
      kolysanie = 0
      obroty.obrot.identity()
    }

    const ostatnia = widoczne[koniec]
    let wznios = 0, ugiecie = 0
    if (ostatnia.nazwa === "cel") {
      const skok = odbicie(ostatnia, wys, dt, postep > koniec - .07 && cel === koniec)
      const udzial = a === ostatnia ? 1 : b === ostatnia ? p : 0
      wznios = skok.wznios * udzial
      ugiecie = skok.ugiecie * udzial
      if (skok.ruch) ruch = true
    }

    // Spłaszczenie względem dolnego punktu piłki, z lekkim ugięciem razem z CTA.
    const skalaY = 1 - .115 * ugiecie
    const skalaX = 1 / Math.sqrt(skalaY)
    pilka.scale.set(d * skalaX, d * skalaY, d)
    pilka.position.set(x, -y + wznios - d * (1 - skalaY) / 2 - 6 * ugiecie, 0)
    const dystans = clamp(luk + wznios / d, 0, 1)
    cien.position.set(x, -y - d * .51 - 5 * ugiecie, -d)
    cien.scale.set(d * (1.3 + .6 * dystans), d * (.21 + .15 * dystans), 1)
    cien.material.uniforms.krycie.value = .2 * (1 - .89 * dystans)

    renderer.render(scena, kamera)
    if (document.documentElement.dataset.pilka3d !== "1") document.documentElement.dataset.pilka3d = "1"
    return ruch
  }

  const rozmiary = new ResizeObserver(obudz)
  function znajdzStacje() {
    rozmiary.disconnect()
    rozmiary.observe(document.body)
    stacje = Array.from(document.querySelectorAll<HTMLElement>("[data-pilka]"), przystanek)
    stacje.forEach(s => rozmiary.observe(s.element))
    obudz()
  }

  function dopasuj() {
    szer = canvas.clientWidth
    wys = canvas.clientHeight
    // Ograniczamy też łączny rozmiar bufora na monitorach 4K.
    const dpr = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(5_000_000 / Math.max(1, szer * wys)))
    renderer.setDrawingBufferSize(szer, wys, dpr)
    kamera.right = szer
    kamera.bottom = -wys
    kamera.updateProjectionMatrix()
    znajdzStacje()
  }

  const zmiany = new MutationObserver(wpisy => {
    // Zmiana licznika w pokazie nie powinna budzić GPU ani przepinać obserwatorów.
    for (const wpis of wpisy) {
      if (wpis.type === "attributes") return znajdzStacje()
      for (const wezel of [...wpis.addedNodes, ...wpis.removedNodes]) {
        if (wezel instanceof Element && (wezel.matches("[data-pilka]") || wezel.querySelector("[data-pilka]"))) {
          return znajdzStacje()
        }
      }
    }
  })
  signal.addEventListener("abort", () => {
    zatrzymaj()
    obroty.podlacz()
    zmiany.disconnect()
    rozmiary.disconnect()
    cien.geometry.dispose()
    cien.material.dispose()
    delete document.documentElement.dataset.pilka3d
  }, { once: true })
  zmiany.observe(document.body, {
    subtree: true, childList: true, attributes: true, attributeFilter: ["data-pilka", "data-pilka-obrot"],
  })
  window.addEventListener("resize", dopasuj, { signal })
  window.addEventListener("scroll", obudz, { signal, passive: true })
  document.addEventListener("visibilitychange", () => document.hidden ? zatrzymaj() : obudz(), { signal })
  dopasuj()
}
