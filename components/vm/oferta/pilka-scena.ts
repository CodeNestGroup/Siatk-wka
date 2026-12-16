/**
 * Co to jest: obrotowe menu i lot piłki ESCO przez sekcje /o-aplikacji.
 * Eksportuje: uruchomScene — podpina ruch i zwalnia zasoby po przerwaniu przez AbortSignal.
 * Używany przez: PilkaLot po sprawdzeniu urządzenia i utworzeniu kontekstu WebGL2.
 * Uwagi: kamera ortograficzna operuje w pikselach CSS. Przy siatce tor
 * piłki łączy się z rzutem perspektywicznym boiska.
 */
import * as T from "three"
import { utworzBoisko } from "./boisko-scena"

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
const obrotStartowy = new T.Quaternion().setFromEuler(new T.Euler(degToRad(-14), degToRad(32), 0))

function przystanek(element: HTMLElement) {
  const nazwa = element.dataset.pilka
  const [x, y] = (element.dataset.pilkaObrot || "0,0").split(",").map(Number)
  const obrot = new T.Quaternion().setFromEuler(new T.Euler(
    Number.isFinite(x) ? degToRad(x) : 0,
    Number.isFinite(y) ? degToRad(y) : 0,
    0,
  ))
  const rozdzial = nazwa === "tworzenie" || nazwa === "mecz" ? element.closest("section") : null
  const hala = nazwa === "start" ? element.closest<HTMLElement>("[data-hero]") : null
  return { element, nazwa, obrot, rozdzial, hala, x: 0, y: 0, d: 0, yStart: 0, doPrzypiecia: 0 }
}

type Stacja = ReturnType<typeof przystanek>
type Punkt = { x: number; y: number; d: number }
type Cel = Punkt & { etap: number; luk: number; obrot: T.Quaternion }

// Laptop zatrzymuje się z piłką poniżej środka okna. Dolot kończymy
// przy wejściu rozdziału pod pasek, również po kliknięciu kotwicy Lenis.
function zHero(a: Stacja, b: Stacja, h: number, obrot: T.Quaternion): Cel {
  if (a.hala) return zHali(a, a.hala, b, h, obrot)
  const droga = Math.max(1, window.scrollY + b.doPrzypiecia)
  const t = smoothstep(window.scrollY / droga, 0, 1)
  const luk = 4 * t * (1 - t)
  const d = lerp(a.d, b.d, t)
  const x = lerp(a.x, b.x, t) - Math.min(115, h * .14) * luk
  const y = lerp(a.yStart, b.y - b.doPrzypiecia, t)
  const wznios = Math.max(0, Math.min(h * .29, y - d / 2 - 76))
  obrot.slerpQuaternions(a.obrot, b.obrot, t)
  return { x, y: y - wznios * luk, d, etap: t, luk, obrot }
}

// Wariant z filmem (hala-wejscie.tsx): przy wejściu do hali piłka wlatuje w głąb kadru nad siatkę
// i maleje (u), a po odpięciu hero jedzie w górę razem z filmem i ląduje przy laptopie kreatora (v).
function zHali(a: Stacja, hala: HTMLElement, b: Stacja, h: number, obrot: T.Quaternion): Cel {
  const r = hala.getBoundingClientRect()
  const q = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1)
  const odjazd = Math.max(0, innerHeight - r.bottom)
  const px = innerWidth * .5
  const py = 64 + (innerHeight - 64) * .4 - odjazd
  const pd = Math.max(60, h * .075)
  const v = smoothstep(1 - b.doPrzypiecia / Math.max(1, innerHeight - 80), 0, 1)
  if (v <= 0) {
    const u = smoothstep(q, .03, .55)
    const luk = 4 * u * (1 - u)
    obrot.slerpQuaternions(a.obrot, b.obrot, u * .5)
    return { x: lerp(a.x, px, u), y: lerp(a.yStart, py, u) - h * .1 * luk, d: lerp(a.d, pd, u), etap: u * .5, luk, obrot }
  }
  const luk = 4 * v * (1 - v)
  obrot.slerpQuaternions(a.obrot, b.obrot, .5 + v * .5)
  return { x: lerp(px, b.x, v), y: lerp(py, b.y - b.doPrzypiecia, v) - h * .08 * luk, d: lerp(pd, b.d, v), etap: .5 + v * .5, luk, obrot }
}

// Położenia na obu końcach łuku są podane w układzie ekranu. Dzięki temu
// nawet długa sekcja FAQ nie podnosi wierzchołka poza kadr.
function lot(stacje: Stacja[], w: number, h: number, obrot: T.Quaternion): Cel {
  for (let i = 0; i < stacje.length - 1; i++) {
    const a = stacje[i], b = stacje[i + 1]
    if (a.nazwa === "start") {
      if (b.doPrzypiecia > 0) return zHero(a, b, h, obrot)
      continue
    }
    if (b.y < h / 2) continue
    const odstep = b.y - a.y
    const postoj = Math.min(odstep * .145, h * .16)
    const wyjazd = h / 2 - postoj
    const przyjazd = b.rozdzial ? b.y - b.doPrzypiecia
      : h / 2 + (b.nazwa === "cel" ? Math.min(h * .18, odstep * .3) : postoj)
    if (a.y >= wyjazd) return { ...a, etap: i, luk: 0 }
    if (b.y <= przyjazd) return { ...b, etap: i + 1, luk: 0 }

    const t = smoothstep((wyjazd - a.y) / (odstep + wyjazd - przyjazd), 0, 1)
    const luk = 4 * t * (1 - t)
    const d = lerp(a.d, b.d, t)
    const naBok = (1 - smoothstep(Math.abs(b.x - a.x), 0, w * .48)) * Math.min(144, w * .12)
    let x = lerp(a.x, b.x, t) + luk * naBok * (a.x < w / 2 ? 1 : -1)
    if (b.nazwa === "cel" && odstep > h) {
      // Między sekcjami ostatniego lotu omijamy pytania po prawej stronie.
      const bok = smoothstep(t, 0, .3) * (1 - smoothstep(t, .7, 1))
      x = lerp(x, w - d * .65 - 16, bok)
    }
    const wysokosc = Math.min(h * .30, h / 2 - d / 2 - 84)
    const y = lerp(wyjazd, przyjazd, t) - Math.max(0, wysokosc) * luk
    obrot.slerpQuaternions(a.obrot, b.obrot, t)
    return { x, y, d, etap: i + t, luk, obrot }
  }
  return { ...stacje[stacje.length - 1], etap: stacje.length - 1, luk: 0 }
}

// Kontakt i małe odbicie zależą od przewinięcia, więc cofają się razem z kamerą.
function przySiatce(q: number) {
  const t = clamp((q - .835) / .165, 0, 1)
  const kontakt = clamp((q - .8) / .035, 0, 1)
  return { wysokosc: .85 * 4 * t * (1 - t), ugiecie: .65 * Math.sin(Math.PI * kontakt), oddalenie: 0 }
}

function naBoisko(a: Stacja, punkt: Punkt, q: number, h: number, obrot: T.Quaternion): Cel {
  const czas = clamp(q / .8, 0, 1)
  const t = smoothstep(czas, 0, 1)
  // Piłka musi opaść szybciej, niż podnosi się kadr z siatką.
  const luk = 4 * czas * (1 - czas)
  // Po odpięciu laptopa jego przystanek jedzie w górę razem ze stroną.
  const y = lerp(a.y + q * h, punkt.y, t) - h * .43 * luk
  const x = lerp(a.x, punkt.x, t) + Math.min(128, h * .16) * 4 * t * (1 - t)
  obrot.slerpQuaternions(a.obrot, obrotStartowy, t)
  return { x, y, d: lerp(a.d, punkt.d, t), etap: t - 1, luk, obrot }
}

// Przy p = 1 następna sekcja dopiero wjeżdża od dołu.
function wystawa(punkt: Punkt, p: number, zaSekcja: number, pierwsza: Stacja, h: number, obrot: T.Quaternion): Cel {
  const przyjazd = pierwsza.y - pierwsza.doPrzypiecia
  const dalej = zaSekcja / Math.max(1, zaSekcja + pierwsza.doPrzypiecia)
  const t = smoothstep(.62 * clamp((p - .84) / .16, 0, 1) + .38 * clamp(dalej, 0, 1), 0, 1)
  const luk = 4 * t * (1 - t)
  const x = lerp(punkt.x, pierwsza.x, t) - Math.min(185, h * .23) * luk
  const y = lerp(punkt.y + zaSekcja, przyjazd, t) - h * .31 * luk
  const d = lerp(punkt.d, pierwsza.d, t)
  obrot.slerpQuaternions(obrotStartowy, pierwsza.obrot, t)
  return { x, y, d, etap: t - 1, luk, obrot }
}

function podazaj(stan: Cel, cel: Cel, k: number) {
  stan.x = lerp(stan.x, cel.x, k)
  stan.y = lerp(stan.y, cel.y, k)
  stan.d = lerp(stan.d, cel.d, k)
  stan.etap = lerp(stan.etap, cel.etap, k)
  stan.luk = lerp(stan.luk, cel.luk, k)
  stan.obrot.slerp(cel.obrot, k)
}

function ladowanie() {
  let ostatni = -1
  let czas = Infinity
  let dolot = 0
  const fazy = [[1, .31, .18], [.46, .2, .06], [.18, 0, 0]]
  return (stan: Cel, cel: Cel, postoj: boolean, dt: number) => {
    const etap = cel.etap
    // Po odbiciu trzeba odlecieć od przystanku, zanim znów można na nim wylądować.
    if (Math.abs(etap - ostatni) > .035) {
      ostatni = -1
      czas = Infinity
    }
    if (postoj && ostatni !== etap) {
      ostatni = etap
      const odleglosc = Math.hypot(stan.x - cel.x, stan.y - cel.y)
      dolot = .16 * smoothstep(odleglosc, .1 * cel.d, 1.6 * cel.d)
      czas = -dolot
    }
    if (czas < 0) {
      // Na krótkim odcinku bezwładność może pozostawić piłkę daleko od celu.
      // Przed kontaktem wygaszamy resztę opóźnienia niezależnie od liczby klatek.
      const przed = smoothstep(-czas, 0, dolot)
      czas = Math.min(0, czas + dt)
      podazaj(stan, cel, 1 - smoothstep(-czas, 0, dolot) / przed)
      return { ugiecie: 0, wznios: 0 }
    }
    if (czas >= .705) return null
    let t = czas
    czas += dt
    for (const [sila, lot, wysokosc] of fazy) {
      const kontakt = .065
      if (t < kontakt) return { ugiecie: sila * Math.sin(Math.PI * t / kontakt), wznios: 0 }
      t -= kontakt
      if (t < lot) return { ugiecie: 0, wznios: wysokosc * 4 * t * (lot - t) / (lot * lot) }
      t -= lot
    }
    return null
  }
}

function obslugaObrotu(obudz: () => void, pilka: T.Group) {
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
    if (e.pointerType !== "mouse" || !(e.target instanceof Element)) return
    if (e.target.closest("a, button, input, textarea, select, p, h1, h2, [contenteditable]")) return
    // Promienie kamery ortograficznej są równoległe do osi Z. Trafienie
    // w kulę sprawdzamy bez przeszukiwania trójkątów wszystkich paneli.
    if (Math.hypot(e.clientX - pilka.position.x, e.clientY + pilka.position.y) > pilka.scale.x / 2) return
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
    const skala = 2.4 / Math.max(1, pilka.scale.x)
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
  return { obrot, podlacz, krok, trzymana: () => palec !== null, wyhamuj() { vx = vy = 0 } }
}

// Długość i szerokość geograficzna w początkowym ujęciu. Różne wysokości
// rozdzielają dłuższe napisy, także gdy dwie etykiety mijają się na brzegu.
const kotwice = new Map([
  ["tworzenie", [0, 36]], ["zapisy", [66, -22]], ["mecz", [139, 24]],
  ["aplikacja", [216, -31]], ["kontakt", [296, -24]],
])

function menuPilki(start: Stacja, pilka: T.Group, panele: T.Group, gesty: ReturnType<typeof obslugaObrotu>, obudz: () => void) {
  const cykl = new AbortController()
  const { signal } = cykl
  const przod = new T.Vector3(0, 0, 1)
  const normalna = new T.Vector3()
  const od = new T.Quaternion(), doCelu = new T.Quaternion()
  const odwrotny = start.obrot.clone().invert()
  let wybrany: HTMLElement | null = null
  let czas = Infinity
  let aktywne = false
  let ukryte = false

  const linki = Array.from(start.element.querySelectorAll<HTMLElement>("a[data-pilka-cel]"), link => {
    const [lon, lat] = kotwice.get(link.dataset.pilkaCel ?? "") ?? [0, 0]
    const punkt = new T.Vector3().setFromSphericalCoords(1, degToRad(90 - lat), degToRad(lon)).applyQuaternion(odwrotny)

    function wybierz() {
      if (!aktywne || gesty.trzymana() || wybrany === link) return
      gesty.wyhamuj()
      wybrany = link
      czas = 0
      od.copy(gesty.obrot)
      normalna.copy(punkt).applyQuaternion(panele.quaternion)
      doCelu.setFromUnitVectors(normalna, przod).multiply(od)
      obudz()
    }
    function opusc() {
      if (wybrany !== link) return
      wybrany = null
      // Przelot kursora nie uruchamia obrotu. Jeśli sam napis odjechał
      // spod myszy, dokończ rozpoczęte ustawianie przodem do kamery.
      if (czas < .14) czas = Infinity
      obudz()
    }
    link.addEventListener("pointerenter", wybierz, { signal })
    link.addEventListener("pointerleave", opusc, { signal })
    link.addEventListener("focus", () => { if (link.matches(":focus-visible")) wybierz() }, { signal })
    link.addEventListener("blur", opusc, { signal })
    return { link, punkt }
  })

  function krok(dt: number, wlacz: boolean) {
    aktywne = wlacz
    if (!wlacz || gesty.trzymana()) {
      wybrany = null
      czas = Infinity
    }
    if (czas < .8) {
      czas += dt
      gesty.obrot.slerpQuaternions(od, doCelu, smoothstep(czas, .14, .8))
      return "obrot"
    }
    if (wybrany) return "pauza"
  }

  function rzutuj(lewo: number, gora: number, krycie: number, wHero: boolean) {
    if (ukryte && !wHero) return
    ukryte = !wHero
    for (const { link, punkt } of linki) {
      // W rzucie ortograficznym składowa Z normalnej to cosinus kąta
      // do kamery. Oś Y w CSS ma przeciwny zwrot do osi w Three.js.
      normalna.copy(punkt).applyQuaternion(panele.quaternion)
      const x = pilka.position.x - lewo + normalna.x * pilka.scale.x / 2
      const y = -pilka.position.y - gora - normalna.y * pilka.scale.y / 2
      const widac = krycie * smoothstep(normalna.z, 0, .54)
      // Poza hero linki zostają przy początku nawigacji także dla klawisza Tab.
      link.style.transform = wHero ? `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)` : ""
      link.style.setProperty("--widac", widac.toFixed(3))
      if (widac < .01) {
        if (link.dataset.tyl !== "1") link.dataset.tyl = "1"
      } else if (link.dataset.tyl) delete link.dataset.tyl
    }
  }

  function zwolnij() {
    cykl.abort()
    for (const { link } of linki) {
      link.style.removeProperty("transform")
      link.style.removeProperty("--widac")
      delete link.dataset.tyl
    }
  }
  return { krok, rzutuj, zwolnij }
}

// Spadek i dwa coraz krótsze łuki mają to samo przyspieszenie.
function pierwszeOdbicia(czas: number, wysokosc: number) {
  const spadek = .365, kontakt = .065
  let t = czas - spadek
  if (t < 0) return { wysokosc: wysokosc * (1 - (czas / spadek) ** 2), ugiecie: 0 }
  for (const [sila, lot] of [[1, .30], [.41, .16], [.21, 0]]) {
    if (t < kontakt) return { wysokosc: 0, ugiecie: sila * Math.sin(Math.PI * t / kontakt) }
    t -= kontakt
    if (t < lot) return { wysokosc: wysokosc * t * (lot - t) / spadek ** 2, ugiecie: 0 }
    t -= lot
  }
  return null
}

function wejscie(aktywne: boolean) {
  let czas = -1, wygaszanie = 0, etykiety = 0
  let pierwszyKadr = true
  let przerwane = false
  return {
    przerwij() { przerwane = true },
    krok(p: number, dt: number, gotowa: boolean, spadek?: number) {
      if (pierwszyKadr) {
        aktywne = aktywne && p <= .005 && !przerwane
        pierwszyKadr = false
      }
      if (!aktywne) return null
      // Nie doliczamy czasu pobierania GLB do pierwszego spadku.
      if (gotowa && !przerwane) czas = czas < 0 ? 0 : czas + dt
      // Po przewinięciu od razu liczymy kadr dla bieżącego p. Wygaszamy
      // tylko ostatnie przesunięcie, bez odtwarzania pozostałych odbić.
      const waga = (1 - smoothstep(wygaszanie, 0, .19)) * (1 - smoothstep(p, .02, .18))
      if (przerwane) wygaszanie += dt
      // Ten sam przebieg trwa w hero 0,9 s, a w starszym układzie 1,02 s.
      const czasRuchu = spadek === undefined ? czas : czas * (1.02 / .9)
      const skok = czas < 0 ? { wysokosc: 0, ugiecie: 0 } : pierwszeOdbicia(czasRuchu, spadek ?? 8.6)
      if (!skok || !waga) {
        if (spadek !== undefined && etykiety < .3 && p < .25 && gotowa) {
          etykiety += dt
          return { oddalenie: 0, wysokosc: 0, ugiecie: 0, przerwane, etykiety: smoothstep(etykiety, 0, .3) }
        }
        aktywne = false
        return null
      }
      const oddalenie = 1 - smoothstep(czasRuchu, 0, 1.02)
      return {
        oddalenie: waga * oddalenie, wysokosc: waga * skok.wysokosc,
        ugiecie: waga * skok.ugiecie, przerwane, etykiety: 0,
      }
    },
  }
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
      return { wznios: wysokosc * podejscie, ugiecie: 0, ruch: false, chwyt: 0 }
    }
    czas += dt
    let t = czas - spadek
    if (t < 0) return {
      wznios: wysokosc * (1 - (czas / spadek) ** 2), ugiecie: 0, ruch: true,
      chwyt: smoothstep(czas, 0, spadek),
    }

    for (let i = 0; i < sily.length; i++) {
      const sila = sily[i]
      if (uderzenia === i) {
        uderzenia++
        window.dispatchEvent(new CustomEvent("pilka:odbicie", { detail: { sila } }))
      }
      if (t < kontakt) {
        return { wznios: 0, ugiecie: sila * Math.sin(Math.PI * t / kontakt), ruch: true, chwyt: 1 }
      }
      t -= kontakt
      const lot = 2 * spadek * (sily[i + 1] ?? 0)
      if (t < lot) return { wznios: wysokosc * t * (lot - t) / spadek ** 2, ugiecie: 0, ruch: true, chwyt: 1 }
      t -= lot
    }
    return { wznios: 0, ugiecie: 0, ruch: false, chwyt: 1 }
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

async function wczytajPilke(signal: AbortSignal) {
  const [odpowiedz, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    fetch("/modele/pilka-esco.glb", { signal }),
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/libs/meshopt_decoder.module.js"),
  ])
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
  return model
}

export function uruchomScene(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  signal: AbortSignal,
  poBledzie: () => void,
  pierwszeWejscie: boolean,
  osadz: (hero?: HTMLElement) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  signal.addEventListener("abort", () => renderer.dispose(), { once: true })
  const scena = new T.Scene()
  const kamera = new T.OrthographicCamera(0, 1, 0, -1, 1, 4000)
  kamera.position.z = 1800
  const pilka = new T.Group()
  // Skala rodzica zgniata piłkę pionowo niezależnie od obrotu paneli.
  const panele = new T.Group()
  pilka.add(panele)
  let gotowa = false
  wczytajPilke(signal).then(model => {
    if (!model || signal.aborted) return
    panele.add(model)
    gotowa = true
    obudz()
  }).catch(poBledzie)
  const cien = cienKontaktowy()
  scena.add(pilka, cien)

  renderer.autoClear = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.outputColorSpace = T.SRGBColorSpace
  const boisko = utworzBoisko()
  signal.addEventListener("abort", boisko.zwolnij, { once: true })

  let szer = 0, wys = 0
  let stacje: Stacja[] = []
  const przed: Stacja[] = [], po: Stacja[] = []
  let otwarcie: HTMLElement | null, pole: HTMLElement | null, ekran: HTMLElement | null
  let menu: ReturnType<typeof menuPilki> | undefined
  let klatka = 0, budzik = 0, poprzedniCzas = 0, czas = 0
  const obroty = obslugaObrotu(obudz, pilka)
  const poczatek = wejscie(pierwszeWejscie)
  const odbicie = ladowanie()
  const odbicieFinalowe = final()
  const stan: Cel = { x: 0, y: 0, d: 0, etap: -1, luk: 0, obrot: new T.Quaternion() }
  const kierunek = new T.Quaternion()
  const obrot = new T.Quaternion()
  const bezObrotu = new T.Quaternion()
  const osLotu = new T.Vector3(.55, 1, -.14).normalize()
  const osY = new T.Vector3(0, 1, 0)
  let katBoiska = 0

  function obudz() {
    clearTimeout(budzik)
    if (!klatka && !document.hidden && !signal.aborted) klatka = requestAnimationFrame(rysuj)
  }

  function zatrzymaj() {
    clearTimeout(budzik)
    cancelAnimationFrame(klatka)
    poprzedniCzas = klatka = 0
  }

  function rysuj(teraz: number) {
    klatka = 0
    if (document.hidden || signal.aborted) return
    const dt = poprzedniCzas ? Math.min((teraz - poprzedniCzas) / 1000, .08) : 1 / 60
    poprzedniCzas = teraz
    czas += dt
    try {
      if (gl.isContextLost()) return poBledzie()
      const ruch = ustawKadr(dt)
      if (ruch === "lot") obudz()
      // W spoczynku wystarczy wolniejszy rytm. Scroll i mysz budzą od razu.
      else if (ruch === "oddech") budzik = window.setTimeout(obudz, 30)
    } catch {
      poBledzie()
    }
  }

  function ustawKadr(dt: number) {
    przed.length = po.length = 0
    const sekcja = document.documentElement.dataset.otw3d === "1" && pole && ekran && otwarcie?.getBoundingClientRect()
    let lewo = 0, gora = 0
    for (const s of stacje) {
      const r = s.element.getBoundingClientRect()
      s.d = Math.min(r.width, r.height)
      if (!s.d) continue
      s.x = r.left + r.width / 2
      s.y = r.top + r.height / 2
      if (s.nazwa === "start") {
        lewo = r.left
        gora = r.top
        // W wariancie z filmem środek hero zaczyna się przesuwać dopiero
        // po odpięciu hali. Kompensujemy tylko ten odcinek przewijania.
        s.yStart = s.y + (s.hala ? Math.max(0, innerHeight - s.hala.getBoundingClientRect().bottom) : window.scrollY)
      }
      s.doPrzypiecia = s.rozdzial ? s.rozdzial.getBoundingClientRect().top - 80 : s.y - wys * .66
      if (sekcja && otwarcie && (s.element.compareDocumentPosition(otwarcie) & Node.DOCUMENT_POSITION_FOLLOWING)) przed.push(s)
      else po.push(s)
    }
    renderer.clear()
    if ((!przed.length && !po.length && !sekcja) || !szer || !wys) {
      obroty.podlacz()
      delete document.documentElement.dataset.pilka3d
      return
    }

    // Boisko ma własny numer etapu pomiędzy dwiema listami przystanków.
    // Przy braku pola lub ekranu telefonu zostaje jeden ciągły lot po DOM.
    const numerBoiska = sekcja ? przed.length : -1
    const koniec = numerBoiska + po.length
    const ostatnia = po[po.length - 1]
    const pierwsza = przed[0] ?? po[0]
    const hero = pierwsza?.nazwa === "start" ? pierwsza : undefined
    const stareOtwarcie = !!sekcja && !przed.length && sekcja.top + window.scrollY < innerHeight
    const q = sekcja ? (stareOtwarcie ? 1 : clamp((innerHeight - sekcja.top) / innerHeight, 0, 1)) : 0
    let p = 1
    let cel: Cel
    let intro = hero ? poczatek.krok(window.scrollY / wys, dt, gotowa, hero.yStart + hero.d / 2) : null
    let kontakt = null
    if (sekcja && !q) {
      if (!przed.length) return
      cel = lot(przed, szer, wys, kierunek)
    } else if (sekcja && pole && ekran && (sekcja.bottom >= innerHeight || po[0]?.doPrzypiecia > 0)) {
      p = clamp(-sekcja.top / Math.max(1, sekcja.height - innerHeight), 0, 1)
      const zaSekcja = Math.max(0, innerHeight - sekcja.bottom)
      if (stareOtwarcie) intro = poczatek.krok(p, dt, gotowa)
      kontakt = q < 1 ? przySiatce(q) : null
      const punkt = boisko.rysuj(
        renderer, p, q, czas, pole.getBoundingClientRect(), ekran.getBoundingClientRect(), szer, wys,
        stareOtwarcie ? intro : kontakt, gotowa,
      )
      if (q < 1 && przed.length) {
        cel = naBoisko(przed[przed.length - 1], punkt, q, wys, kierunek)
        cel.etap += numerBoiska
      } else if (po.length) {
        cel = wystawa(punkt, p, zaSekcja, po[0], wys, kierunek)
        cel.etap += numerBoiska + 1
      } else {
        cel = { ...punkt, etap: numerBoiska, luk: 0, obrot: obrotStartowy }
      }
      renderer.clearDepth()
    } else if (po.length) {
      cel = lot(po, szer, wys, kierunek)
      cel.etap += numerBoiska + 1
    } else {
      return
    }

    if (!gotowa) {
      // Przy przywróceniu przewinięcia poza boiskiem plakaty pozostają
      // widoczne aż do pierwszej klatki z modelem.
      if (intro && hero) menu?.rzutuj(lewo, gora, 0, false)
      if (p < .9) document.documentElement.dataset.pilka3d = "1"
      else delete document.documentElement.dataset.pilka3d
      return intro?.przerwane ? "lot" : undefined
    }

    const wHero = !!hero && cel.etap < .14 && hero.hala?.dataset.hr !== "1"
    osadz(wHero && hero.hala ? hero.element.parentElement ?? undefined : undefined)
    const startBoiska = q === 1 && p < .2
    obroty.podlacz(wHero ? hero.element : stareOtwarcie && startBoiska ? otwarcie ?? undefined : undefined)
    const wybor = menu?.krok(dt, wHero)
    const gest = obroty.krok(dt)
    // W przypiętych sekcjach wracamy do tego samego kadru bez opóźnienia.
    const poMeczu = cel.etap > numerBoiska + 1 && !wHero
    const k = !poMeczu || !stan.d ? 1 : 1 - Math.exp(-dt * 3.2)
    const naCelu = cel.etap === koniec && ostatnia?.nazwa === "cel"
    const postoj = Number.isInteger(cel.etap) && cel.etap !== numerBoiska && !wHero && !naCelu
    podazaj(stan, cel, k)
    const skok = odbicie(stan, cel, postoj, dt)
    const d = stan.d
    const odleglosc = Math.hypot(stan.x - cel.x, stan.y - cel.y, d - cel.d)
    const wLocie = odleglosc > (postoj ? 3 : .12) || Math.abs(cel.etap - stan.etap) > .0005

    // Jeden pełny obrót na łuk. Prędkość obrotu wynika z przebytej drogi,
    // a po lądowaniu wraca orientacja podana w data-pilka-obrot.
    panele.quaternion.copy(stan.obrot)
    panele.quaternion.premultiply(obrot.setFromAxisAngle(osLotu, pelnyObrot * stan.etap))
    if (hero && stan.etap < 1) {
      if (wHero && !intro && !wybor && !gest && !obroty.trzymana()) {
        obroty.obrot.premultiply(obrot.setFromAxisAngle(osY, -dt * .23)).normalize()
      }
      obrot.setFromAxisAngle(osY, -.95 * (intro?.oddalenie ?? 0)).premultiply(obroty.obrot)
      panele.quaternion.premultiply(obrot.slerp(bezObrotu, smoothstep(stan.etap, .14, 1)))
    } else if (q > .8 && p < .2) {
      if (startBoiska && !obroty.trzymana() && p < .14) katBoiska += dt * .34
      obrot.setFromAxisAngle(osY, katBoiska - .95 * (intro?.oddalenie ?? 0))
      if (stareOtwarcie) obrot.premultiply(obroty.obrot)
      panele.quaternion.premultiply(obrot.slerp(bezObrotu, 1 - smoothstep(q, .8, 1) + smoothstep(p, .14, .2)))
    }

    let ugiecie = intro?.ugiecie ?? kontakt?.ugiecie ?? skok?.ugiecie ?? 0
    let wznios = d * (skok?.wznios ?? 0) + (hero ? intro?.wysokosc ?? 0 : 0)
    let finalTrwa = false
    if (ostatnia?.nazwa === "cel") {
      const final = odbicieFinalowe(ostatnia, wys, dt, naCelu && stan.etap > koniec - .07)
      // Na czas trzech kontaktów blokujemy piłkę względem przycisku.
      // Inaczej bezwładność przy przewijaniu przesuwałaby ją pod przycisk.
      if (naCelu) {
        stan.x = lerp(stan.x, ostatnia.x, final.chwyt)
        stan.y = lerp(stan.y, ostatnia.y, final.chwyt)
      }
      const udzial = clamp(stan.etap - koniec + 1, 0, 1)
      wznios += final.wznios * udzial
      ugiecie += final.ugiecie * udzial
      finalTrwa = final.ruch
    }

    // Przy zgniataniu dół piłki pozostaje w punkcie kontaktu.
    const { x, y } = stan
    const skalaY = 1 - (naCelu ? .115 : .18) * ugiecie
    const skalaX = naCelu ? 1 / Math.sqrt(skalaY) : 1 + .12 * ugiecie
    const nacisk = naCelu ? 6 * ugiecie : 0
    pilka.scale.set(d * skalaX, d * skalaY, d)
    pilka.position.set(x, -y + wznios - d * (1 - skalaY) / 2 - nacisk, 0)
    const krycie = hero ? (intro?.etykiety ?? 1) * (1 - smoothstep(stan.etap, 0, .14)) : 0
    menu?.rzutuj(lewo, gora, krycie, wHero)
    const dystans = clamp(stan.luk + wznios / d, 0, 1)
    // Podczas dolotu do siatki cień w pikselach ustępuje cieniowi na parkiecie.
    const krycieCienia = q < 1 && sekcja ? 1 - smoothstep(q, 0, .35) : smoothstep(p, .84, .9)
    cien.visible = krycieCienia > 0
    cien.position.set(x, -y - d * .51 - nacisk, -d)
    cien.scale.set(d * (1.3 + .6 * dystans), d * (.21 + .15 * dystans), 1)
    cien.material.uniforms.krycie.value = .2 * (1 - .89 * dystans) * krycieCienia

    renderer.render(scena, kamera)
    if (document.documentElement.dataset.pilka3d !== "1") document.documentElement.dataset.pilka3d = "1"
    if (intro || gest || wLocie || skok || finalTrwa || wybor === "obrot") return "lot"
    if ((wHero || startBoiska) && !wybor && !obroty.trzymana() && y + d / 2 > 0 && y - d / 2 < wys) return "oddech"
  }

  const rozmiary = new ResizeObserver(obudz)
  const selektor = "[data-pilka], [data-hero-pilka], [data-pilka-cel], [data-otwarcie], [data-otw-boisko], [data-otwarcie-ekran]"
  function znajdzStacje() {
    rozmiary.disconnect()
    rozmiary.observe(document.body)
    otwarcie = document.querySelector<HTMLElement>("[data-otwarcie]")
    pole = otwarcie?.querySelector<HTMLElement>("[data-otw-boisko]") ?? null
    ekran = otwarcie?.querySelector<HTMLElement>("[data-otwarcie-ekran]") ?? null
    for (const element of [otwarcie, pole, ekran]) if (element) rozmiary.observe(element)
    stacje = Array.from(document.querySelectorAll<HTMLElement>('[data-pilka]:not([data-pilka="start"]), [data-hero-pilka][data-pilka="start"]'), przystanek)
    menu?.zwolnij()
    menu = stacje[0]?.nazwa === "start" ? menuPilki(stacje[0], pilka, panele, obroty, obudz) : undefined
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
    obudz()
  }

  const zmiany = new MutationObserver(wpisy => {
    // Zmiana licznika w pokazie nie powinna budzić GPU ani przepinać obserwatorów.
    for (const wpis of wpisy) {
      if (wpis.type === "attributes") return znajdzStacje()
      for (const wezel of [...wpis.addedNodes, ...wpis.removedNodes]) {
        if (wezel instanceof Element && (wezel.matches(selektor) || wezel.querySelector(selektor))) {
          return znajdzStacje()
        }
      }
    }
  })
  signal.addEventListener("abort", () => {
    zatrzymaj()
    obroty.podlacz()
    menu?.zwolnij()
    zmiany.disconnect()
    rozmiary.disconnect()
    cien.geometry.dispose()
    cien.material.dispose()
    delete document.documentElement.dataset.pilka3d
  }, { once: true })
  zmiany.observe(document.body, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ["data-pilka", "data-pilka-obrot", "data-hero-pilka", "data-pilka-cel", "data-otwarcie", "data-otw-boisko", "data-otwarcie-ekran"],
  })
  window.addEventListener("resize", dopasuj, { signal })
  window.addEventListener("scroll", () => {
    poczatek.przerwij()
    obudz()
  }, { signal, passive: true })
  document.addEventListener("visibilitychange", () => document.hidden ? zatrzymaj() : obudz(), { signal })
  znajdzStacje()
  dopasuj()
}
