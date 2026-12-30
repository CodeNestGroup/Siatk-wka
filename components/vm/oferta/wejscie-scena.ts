/**
 * Co to jest: ruchome tło i piłka ESCO w otwarciu strony /o-aplikacji (dwa małe płótna WebGL, bez three).
 * Eksportuje: uruchomScene — rysuje chmury i piłkę, zwraca podskocz() i zatrzymaj().
 * Używany przez: components/vm/oferta/wejscie.tsx.
 * Uwagi:
 * - Chmury to jedno zdjęcie z mapą głębi: bliższe płyną szybciej. Wczytuje się tylko ujęcie
 *   pasujące do okna (szerokie albo pionowe), drugie dopiero po zmianie proporcji.
 * - Mapy piłki powstały z modelu 3D: rzut azymutalny wokół znaku ESCO, do 118° od środka.
 *   Dlatego piłka może się kołysać, ale nie może zrobić pełnego obrotu.
 * - Bez WebGL zostają zwykłe obrazy, a przy „ogranicz ruch” rysujemy po jednej nieruchomej klatce.
 */
const KATALOG = "/img/oferta/wejscie/"
const KAT_MAPY = (118 * Math.PI) / 180

const SHADER_NIEBA = /* glsl */ `
precision highp float;
uniform vec2 R, mysz;
uniform float hor, j, t, prz, kot;
uniform vec4 im;
uniform sampler2D kol, gle;

float szum(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float szumGladki(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(szum(i), szum(i + vec2(1, 0)), f.x), mix(szum(i + vec2(0, 1)), szum(i + 1.), f.x), f.y);
}
vec3 L(vec3 c) { return pow(c / 255., vec3(2.2)); }

// v = odległość nad horyzontem w em okna (jasny pas kończy się nad oknem, żeby biały tekst
// miał kontrast), u = reszta nieba. Ten sam rozkład barw ma tło w CSS (.os-niebo).
vec3 niebo(vec2 p, float hz) {
  float v = max(0., (hz - p.y) / (j * 16.));
  float u = clamp((hz - 10.5 * j * 16. - p.y) / max(1., hz - 10.5 * j * 16.), 0., 1.);
  vec3 c = mix(L(vec3(243, 212, 156)), L(vec3(236, 222, 196)), smoothstep(0., 2.6, v));
  c = mix(c, L(vec3(178, 204, 216)), smoothstep(1.4, 5., v));
  c = mix(c, L(vec3(108, 157, 201)), smoothstep(3.1, 8.4, v));
  c = mix(c, L(vec3(58, 111, 172)), smoothstep(5.2, 11.4, v));
  c = mix(c, L(vec3(33, 76, 146)), smoothstep(0., .42, u));
  c = mix(c, L(vec3(21, 48, 108)), smoothstep(.28, .78, u));
  c = mix(c, L(vec3(14, 23, 66)), smoothstep(.6, 1.05, u));
  vec2 d = (p - vec2(R.x * .5, hz)) / j;
  float o = 1. + .04 * sin(t * .5);
  c = mix(c, L(vec3(255, 193, 92)), .86 * exp(-.5 * (d.x * d.x / (450. * 450.) + d.y * d.y / (52. * 52.))));
  c = mix(c, L(vec3(255, 213, 130)), .85 * exp(-.5 * (d.x * d.x / (270. * 270.) + d.y * d.y / (34. * 34.) * o)));
  c = mix(c, L(vec3(255, 240, 206)), .80 * exp(-.5 * (d.x * d.x / (130. * 130.) + d.y * d.y / (17. * 17.) * o)));
  return pow(clamp(c, 0., 1.), vec3(1. / 2.2));
}

// Zdjęcie przesunięte według głębi; f = faza przepływu od -.5 do .5.
vec4 chmury(vec2 uv, float f) {
  vec2 s = uv, r = vec2(-.17 * f, .004 * sin(t * .29)) + mysz * vec2(.030, .010) - vec2(0, prz / im.w * .10);
  for (int i = 0; i < 5; i++) s = uv - r * (.22 + .78 * texture2D(gle, s).r);
  float g = texture2D(gle, s).r;
  s += (vec2(szumGladki(uv * vec2(26., 17.) + t * .12), szumGladki(uv * vec2(24., 16.) + 9. - t * .11)) - .5) * .0052 * (.35 + g);
  return texture2D(kol, s);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  vec3 c = niebo(p, hor + prz * .16);
  vec2 uv = (p - im.xy - vec2(0, prz * .10)) / im.zw;
  // Dwie fazy przenikają się, więc chmury płyną bez końca z jednego zdjęcia.
  float f1 = fract(t / 26.), f2 = fract(t / 26. + .5);
  vec4 m = mix(chmury(uv, f2 - .5), chmury(uv, f1 - .5), 1. - abs(2. * f1 - 1.));
  c = m.rgb + c * (1. - m.a);
  c += (szum(gl_FragCoord.xy + floor(fract(t) * 61.) * vec2(17., 29.)) - .5) * .008;
  gl_FragColor = vec4(c, 1.);
}`

const SHADER_PILKI = /* glsl */ `
precision highp float;
uniform vec2 R;
uniform float r;
uniform mat3 m;
uniform sampler2D kol, nor;

vec2 mapa(vec3 q) {
  vec2 d = normalize(q.xy + 1e-6) * acos(clamp(q.z, -1., 1.)) / ${KAT_MAPY.toFixed(5)};
  return vec2(d.x * .5 + .5, .5 - d.y * .5);
}
float lampa(vec3 n, vec3 k) {
  float x = max(0., dot(n, normalize(k)) + .35) / 1.35;
  return x * x;
}
float polysk(vec3 n, vec3 k, float o) { return exp((dot(n, normalize(k)) - 1.) * o); }

void main() {
  vec2 p = (gl_FragCoord.xy - .5 * R) / r;
  float d = length(p), px = 1.4 / r;
  if (d > 1. + px) { gl_FragColor = vec4(0); return; }
  vec3 n = vec3(p, sqrt(max(0., 1. - d * d)));
  vec2 u = mapa(n * m);
  vec3 barwa = pow(texture2D(kol, u).rgb, vec3(2.2));
  vec3 N = normalize(mix(n, normalize(m * (texture2D(nor, u).rgb * 2. - 1.)), .9));
  vec3 swiatlo = vec3(.17, .165, .19)
    + vec3(1.16, 1.12, 1.06) * lampa(N, vec3(-.55, .75, .86))
    + vec3(.42, .52, .80) * lampa(N, vec3(.93, .54, -.4))
    + vec3(.34, .31, .29) * lampa(N, vec3(.24, -1., .30))
    + vec3(.16, .16, .20) * lampa(N, vec3(.84, -.2, .6));
  float brzeg = 1. - clamp(n.z, 0., 1.);
  vec3 odbicie = vec3(1., .975, .94) * (.20 * polysk(N, vec3(-.37, .49, .8), 42.) + .05 * polysk(N, vec3(-.75, .1, .62), 50.))
    + vec3(.62, .8, 1.) * (.16 * polysk(N, vec3(.83, .4, .31), 27.) + .16 * brzeg * brzeg * brzeg);
  vec3 w = (barwa * swiatlo + odbicie) * (1. - .35 * exp(-7. * (n.y + 1.)));
  vec3 x = max(w - .79, 0.);
  w -= x * x / (x + .21);
  float a = 1. - smoothstep(1. - px, 1. + px * .2, d);
  gl_FragColor = vec4(pow(w, vec3(1. / 2.2)) * a, a);
}`

type M3 = number[]
type Plotno = { gl: WebGLRenderingContext; u: (n: string) => WebGLUniformLocation | null; usun: () => void }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const mnoz = (a: M3, b: M3): M3 =>
  a.map((_, i) => { const w = i - (i % 3), k = i % 3; return a[w] * b[k] + a[w + 1] * b[3 + k] + a[w + 2] * b[6 + k] })
const obrot = (os: "x" | "y" | "z", kat: number): M3 => {
  const c = Math.cos(kat), s = Math.sin(kat)
  return os === "x" ? [1, 0, 0, 0, c, -s, 0, s, c] : os === "y" ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1]
}
// Obrót, który ustawia znak ESCO przodem do widza.
const ZNAK = mnoz(obrot("x", -.12), obrot("y", .5))

/** Płótno z jednym trójkątem na cały kadr. Zwraca null, gdy przeglądarka nie da WebGL. */
function plotno(cel: HTMLCanvasElement, fragment: string, opcje: WebGLContextAttributes): Plotno | null {
  const gl = cel.getContext("webgl", { antialias: false, ...opcje })
  if (!gl || gl.isContextLost()) return null
  const program = gl.createProgram()
  for (const [typ, kod] of [
    [gl.VERTEX_SHADER, "attribute vec2 a; void main() { gl_Position = vec4(a, 0, 1); }"],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const s = gl.createShader(typ)
    if (!s) return null
    gl.shaderSource(s, kod)
    gl.compileShader(s)
    gl.attachShader(program, s)
    gl.deleteShader(s)
  }
  gl.bindAttribLocation(program, 0, "a")
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("[wejscie] shader:", gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    return null
  }
  gl.useProgram(program)
  const bufor = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, bufor)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  return { gl, u: n => gl.getUniformLocation(program, n), usun: () => { gl.deleteBuffer(bufor); gl.deleteProgram(program) } }
}

function wczytaj(plik: string) {
  return new Promise<HTMLImageElement>((ok, blad) => {
    const obraz = new Image()
    obraz.onload = () => ok(obraz)
    obraz.onerror = () => blad(new Error("Nie wczytano " + plik))
    obraz.src = KATALOG + plik
  })
}

function tekstura(gl: WebGLRenderingContext, obraz: HTMLImageElement, alfa: boolean) {
  const t = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, alfa)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, obraz)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return t
}

// kot = wysokość horyzontu na zdjęciu (ułamek od góry).
type Ujecie = { pliki: [string, string]; kot: number; proporcje: number; tekstury?: WebGLTexture[]; wTrakcie?: boolean }

export type Scena = { podskocz: () => void; zatrzymaj: () => void }

export function uruchomScene(el: {
  hero: HTMLElement; okno: HTMLElement; niebo: HTMLCanvasElement; pilka: HTMLCanvasElement
}, ruch: boolean): Scena {
  const { hero, okno, niebo, pilka } = el
  const stop = new AbortController()
  const sygnal = { signal: stop.signal }
  const zapasowe: HTMLImageElement[] = []
  const ujecia: Record<"szerokie" | "pion", Ujecie> = {
    szerokie: { pliki: ["chmury.webp", "chmury-glebia.webp"], kot: .333, proporcje: 1 },
    pion: { pliki: ["chmury-pion.webp", "chmury-pion-glebia.webp"], kot: .3, proporcje: 1 },
  }
  let W = 0, H = 0, em = 16, horyzont = 0, skalaNieba = 1, bokPilki = 0
  let czas = 0, celX = 0, celY = 0, x = 0, y = 0, wysokosc = 0, predkosc = 0
  let klatka = 0, poprzednia = 0, licznik = 0, widac = false, pilkaGotowa = false

  const ujecie = () => (W / window.innerHeight < .8 ? ujecia.pion : ujecia.szerokie)

  // Zdjęcie sięga dołu sekcji i wystaje po bokach o zapas na przepływ i ruch za kursorem.
  function kadr(z: Ujecie) {
    const wys = (Math.max(H - horyzont, 0) / (1 - z.kot - .012)) * 1.03
    const w = Math.max(W * 1.2, wys * z.proporcje), h = w / z.proporcje
    return [(W - w) / 2, horyzont - z.kot * h, w, h]
  }

  let plNieba = plotno(niebo, SHADER_NIEBA, { alpha: false, powerPreference: "low-power" })
  let plPilki = plotno(pilka, SHADER_PILKI, { alpha: true, premultipliedAlpha: true })
  const uN = plNieba && Object.fromEntries(["R", "mysz", "hor", "j", "t", "prz", "kot", "im"].map(n => [n, plNieba!.u(n)]))
  const uP = plPilki && Object.fromEntries(["R", "r", "m"].map(n => [n, plPilki!.u(n)]))
  if (plNieba) { plNieba.gl.uniform1i(plNieba.u("kol"), 0); plNieba.gl.uniform1i(plNieba.u("gle"), 1) }
  if (plPilki) { plPilki.gl.uniform1i(plPilki.u("kol"), 0); plPilki.gl.uniform1i(plPilki.u("nor"), 1) }

  function rysujNiebo() {
    const z = ujecie()
    if (!plNieba || !uN || !z.tekstury) return
    const { gl } = plNieba, d = skalaNieba
    z.tekstury.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t) })
    gl.uniform2f(uN.R, niebo.width, niebo.height)
    gl.uniform2f(uN.mysz, x, y)
    gl.uniform1f(uN.hor, horyzont * d)
    gl.uniform1f(uN.j, (em / 16) * d)
    gl.uniform1f(uN.t, czas)
    gl.uniform1f(uN.prz, ruch ? Math.min(window.scrollY, H) * d : 0)
    gl.uniform1f(uN.kot, z.kot)
    gl.uniform4fv(uN.im, kadr(z).map(v => v * d))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  function rysujPilke() {
    if (!plPilki || !uP || !pilkaGotowa) return
    const { gl } = plPilki, srednica = bokPilki / 1.1
    const m = [
      obrot("z", .05 * Math.sin(czas * .7)),
      obrot("x", y * .45 + .1 * Math.sin(czas * .83 + 1)),
      obrot("y", x * .7 + .2 * Math.sin(czas * .52)),
      ZNAK,
    ].reduce(mnoz)
    gl.uniform2f(uP.R, pilka.width, pilka.height)
    gl.uniform1f(uP.r, (pilka.width / 1.1) * .5)
    gl.uniformMatrix3fv(uP.m, false, [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    pilka.style.transform = `translate3d(0, ${((.055 * Math.sin(czas * 1.15) + wysokosc) * srednica).toFixed(2)}px, 0)`
  }

  // Bez WebGL: to samo zdjęcie chmur jako zwykły obraz.
  function obrazNieba() {
    const z = ujecie(), obraz = new Image()
    const ustaw = () => {
      z.proporcje = obraz.naturalWidth / obraz.naturalHeight
      ;(["left", "top", "width", "height"] as const).forEach((p, i) => { obraz.style[p] = kadr(z)[i] + "px" })
    }
    obraz.alt = ""
    obraz.onload = () => { rozmiar(); ustaw() }
    window.addEventListener("resize", ustaw, sygnal)
    obraz.src = KATALOG + z.pliki[0]
    niebo.before(obraz)
    zapasowe.push(obraz)
  }
  function obrazPilki() {
    const obraz = new Image()
    obraz.alt = ""
    obraz.className = "os-pilka os-pilka-obraz"
    obraz.src = KATALOG + "pilka.webp"
    pilka.style.display = "none"
    pilka.after(obraz)
    zapasowe.push(obraz)
  }

  async function wczytajNiebo() {
    const z = ujecie(), pl = plNieba
    if (!pl || z.tekstury || z.wTrakcie) return
    z.wTrakcie = true
    try {
      const obrazy = await Promise.all(z.pliki.map(wczytaj))
      if (stop.signal.aborted || pl !== plNieba) return
      z.proporcje = obrazy[0].naturalWidth / obrazy[0].naturalHeight
      z.tekstury = obrazy.map((o, i) => tekstura(pl.gl, o, i === 0))
      rysujNiebo()
      niebo.classList.add("gotowe")
    } catch (e) {
      // Zostaje gradient z CSS, strona jest dalej czytelna.
      console.warn("[wejscie] chmury:", e)
    }
  }
  async function wczytajPilke() {
    const pl = plPilki
    if (!pl) return
    try {
      const obrazy = await Promise.all(["pilka-kolor.webp", "pilka-faktura.webp"].map(wczytaj))
      if (stop.signal.aborted || pl !== plPilki) return
      const { gl } = pl
      obrazy.forEach((o, i) => {
        gl.activeTexture(gl.TEXTURE0 + i)
        tekstura(gl, o, false)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      })
      pilkaGotowa = true
      rysujPilke()
      pilka.classList.add("gotowe")
    } catch (e) {
      console.warn("[wejscie] piłka:", e)
      if (!stop.signal.aborted) obrazPilki()
    }
  }

  function rozmiar() {
    W = hero.clientWidth
    H = hero.clientHeight
    em = parseFloat(getComputedStyle(okno).fontSize)
    horyzont = okno.offsetTop + 8.4 * em
    const gestosc = window.devicePixelRatio || 1
    if (plNieba) {
      // Miękkie chmury nie potrzebują pełnej gęstości ekranu; limit pikseli chroni słabsze karty.
      skalaNieba = Math.min(gestosc, 1.5, Math.sqrt(3.4e6 / Math.max(1, W * H)))
      const w = Math.round(W * skalaNieba), h = Math.round(H * skalaNieba)
      if (niebo.width !== w || niebo.height !== h) {
        niebo.width = w
        niebo.height = h
        plNieba.gl.viewport(0, 0, w, h)
      }
      void wczytajNiebo()
    }
    if (plPilki) {
      bokPilki = Math.min(pilka.clientWidth, W) // bez arkusza stylów płótno mierzyłoby samo siebie i rosło bez końca
      const b = Math.round(bokPilki * Math.min(gestosc, 3))
      if (pilka.width !== b || pilka.height !== b) {
        pilka.width = pilka.height = b
        plPilki.gl.viewport(0, 0, b, b)
      }
    }
  }
  const odswiez = () => { rozmiar(); rysujNiebo(); rysujPilke() }

  function petla(t: number) {
    // Po powrocie do karty nie nadrabiamy przerwy jednym skokiem.
    const dt = Math.min(.05, Math.max(.001, (t - poprzednia) / 1000))
    poprzednia = t
    czas += dt
    const k = 1 - Math.exp(-dt * 3)
    x = lerp(x, celX, k)
    y = lerp(y, celY, k)
    predkosc += (-wysokosc * 60 - predkosc * 7) * dt
    wysokosc += predkosc * dt
    rysujPilke()
    if (licznik++ % 2 === 0) rysujNiebo() // chmurom wystarcza połowa klatek
    klatka = widac ? requestAnimationFrame(petla) : 0
  }

  niebo.addEventListener("webglcontextlost", () => { plNieba = null; niebo.classList.remove("gotowe"); obrazNieba() }, sygnal)
  pilka.addEventListener("webglcontextlost", () => { plPilki = null; pilkaGotowa = false; obrazPilki() }, sygnal)
  rozmiar() // przed obrazami zapasowymi: od proporcji okna zależy wybór zdjęcia
  if (!plNieba) obrazNieba()
  if (!plPilki) obrazPilki()
  void wczytajPilke()
  const naRozmiar = new ResizeObserver(odswiez)
  naRozmiar.observe(hero)
  void document.fonts?.ready.then(() => { if (!stop.signal.aborted) odswiez() })

  // Ostatni wpis: przy szybkim przewijaniu przychodzi ich kilka naraz, a pierwszy bywa już nieaktualny.
  const naEkranie = new IntersectionObserver((w) => {
    widac = w[w.length - 1].isIntersecting
    if (widac && !klatka) {
      poprzednia = performance.now()
      klatka = requestAnimationFrame(petla)
    }
  })
  if (ruch && (plNieba || plPilki)) {
    naEkranie.observe(hero)
    hero.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return
      celX = e.clientX / W - .5
      celY = e.clientY / Math.min(H, window.innerHeight) - .5
    }, sygnal)
    hero.addEventListener("pointerleave", () => { celX = celY = 0 }, sygnal)
  }

  return {
    podskocz() { if (ruch && Math.abs(wysokosc) < .02) predkosc = -1.5 },
    zatrzymaj() {
      stop.abort()
      widac = false
      cancelAnimationFrame(klatka)
      naRozmiar.disconnect()
      naEkranie.disconnect()
      zapasowe.forEach(o => o.remove())
      pilka.style.display = ""
      for (const z of Object.values(ujecia)) z.tekstury?.forEach(t => plNieba?.gl.deleteTexture(t))
      plNieba?.usun()
      plPilki?.usun()
    },
  }
}
