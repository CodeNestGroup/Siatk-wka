/**
 * Co to jest: hala z ekranu logowania liczona promień po promieniu (path tracing w WebGL 2).
 * Robi: window.policz(ustawienia) zwraca gotowy obraz. Z `zapamietaj` zostawia w pamięci halę bez piłki,
 *   a z `naTle` liczy tylko prostokąt wokół piłki i wkleja go w tę halę. Dzięki temu tło filmu stoi nieruchomo.
 * Używany przez: scena.html, uruchamiane przez studio.mjs.
 * Uwagi: jednostki to metry. Siatka stoi na z = ZN, szklana ściana na z = ZW, kamera patrzy w stronę ujemnego z.
 *   Kadr, światło i kolory dnia i zmierzchu są w ujecia.json, a DOMYSLNE niżej to wartości wspólne.
 *   Piłka i chmury to te same pliki co na /o-aplikacji (public/img/oferta/wejscie).
 */
const WIERZCH = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`

const SLEDZ = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D poprz, kol, nor, chm;
uniform vec2 R;
uniform int nr, probek, ile;
uniform vec3 kp, kx, ky, kz;
uniform float tanF, ostrosc, przyslona;
uniform vec3 pil, pilD, os;
uniform float katD;
uniform mat3 obr;
uniform vec3 S, Es, Ln;
uniform vec3 luS, gora, dol, chmB, lampa; uniform float niebo0, niebo1, chmX, chmY, chmS, luk; uniform float sunR, mgla, sufit, ZW, ZN, koc, lisc;
out vec4 wyj;
const float PI = 3.14159265, RP = .105, KAT = __KAT__;
const float OL = -9.6, OP = 9.6, OD = .05, OG = 7.6;
const float XL = -11., XP = 11., ZF = 9., HS = 8.2;

uvec4 st;
uvec4 mieszaj(uvec4 v) {
  v = v*1664525u + 1013904223u;
  v.x += v.y*v.w; v.y += v.z*v.x; v.z += v.x*v.y; v.w += v.y*v.z;
  v ^= v >> 16u;
  v.x += v.y*v.w; v.y += v.z*v.x; v.z += v.x*v.y; v.w += v.y*v.z;
  return v;
}
// Losowa kolejność próbek 0..l-1, w każdym pikselu inna (A. Kensler, „Correlated Multi-Jittered Sampling”).
uint kolejnosc(uint i, uint l, uint p) {
  uint w = l - 1u; w |= w >> 1u; w |= w >> 2u; w |= w >> 4u; w |= w >> 8u; w |= w >> 16u;
  do {
    i ^= p; i *= 0xe170893du; i ^= p >> 16u; i ^= (i & w) >> 4u; i ^= p >> 8u; i *= 0x0929eb3fu; i ^= p >> 23u;
    i ^= (i & w) >> 1u; i *= 1u | p >> 27u; i *= 0x6935fa69u; i ^= (i & w) >> 11u; i *= 0x74dcb303u;
    i ^= (i & w) >> 2u; i *= 0x9e501cc3u; i ^= (i & w) >> 2u; i *= 0xc860a3dfu; i &= w; i ^= i >> 5u;
  } while (i >= l);
  return (i + p) % l;
}
// Pierwsze losowania na drodze promienia są rozłożone równo (ciąg R2), a nie całkiem przypadkowo.
// Przy tej samej liczbie próbek obraz ma dzięki temu dużo mniej ziarna.
vec4 los() {
  st.w += 1u;
  if (st.w > 12u) return vec4(mieszaj(st) >> 8u) / 16777216.;
  uvec4 v = mieszaj(uvec4(st.xy, 0u, st.w)), q = mieszaj(uvec4(st.yx, 7u, st.w));
  uint a = kolejnosc(st.z, uint(ile), q.x), b = kolejnosc(st.z, uint(ile), q.y);
  v += uvec4(a, a, b, b)*uvec4(3242174889u, 2447445414u, 3242174889u, 2447445414u);
  return vec4(v >> 8u) / 16777216.;
}
float h2(vec2 p) {
  uvec2 q = uvec2(ivec2(p) + ivec2(60000));
  uint n = q.x * 1597334677u ^ q.y * 3812015801u;
  n = (n ^ (n >> 15u)) * 2246822519u; n ^= n >> 13u; n *= 3266489917u; n ^= n >> 16u;
  return float(n >> 8u) / 16777216.;
}
float sz(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a*sz(p); p = p*2.03 + 17.3; a *= .5; } return s; }

// --- okna i to, co za nimi
bool szyba(vec2 p) {
  if (p.x < OL || p.x > OP || p.y < OD || p.y > OG) return false;
  if (abs(p.x - round(p.x/1.6)*1.6) < .042) return false;
  if (abs(p.y - 3.15) < .030) return false;
  return true;
}
vec3 zaOknem(vec3 p, vec3 d) {
  // Ta sama warstwa chmur co na wejściu /o-aplikacji, ustawiona kilkanaście metrów za szybą.
  vec3 q = p + d * (16. / max(-d.z, .12));
  vec3 niebo = mix(dol, gora, smoothstep(niebo0, niebo1, q.y));
  vec2 u = vec2((q.x + chmX)/chmS + .5, (chmY - q.y)/(chmS*.618) + .4);
  vec4 c = textureLod(chm, vec2(u.x, min(u.y, .995)), 1.5);
  if (u.y < 0.) c = vec4(0);
  vec3 k = pow(c.rgb, vec3(2.0)) * chmB;
  return Ln * mix(niebo, k*1.05, c.a);
}

// --- przecięcia
struct Traf { float t; vec3 n; int m; };
// 1 parkiet, 2 piłka, 3 ściana, 4 okno, 5 taśma siatki, 6 sznurek, 7 osłona słupka, 8 słupek, 9 antenka, 10 sufit, 11 rama okna
int siatka(vec2 p) {
  if (abs(p.x) > 4.75 || p.y < 1.43 || p.y > 2.43) return 0;
  if (p.y > 2.36 || p.y < 1.475 || abs(p.x) > 4.70) return 5;
  vec2 w = p + (vec2(sz(p*2.3), sz(p*2.3 + 40.)) - .5) * .020;
  vec2 d = abs(w - round(w*10.)/10.);
  return min(d.x, d.y) < koc ? 6 : 0;
}
float kula(vec3 o, vec3 d, vec3 c, float r) {
  vec3 a = o - c; float b = dot(a, d); vec3 k = a - b*d; float h = r*r - dot(k, k);
  if (h < 0.) return -1.;
  h = sqrt(h); float t = -b - h; if (t > 1e-4) return t; t = -b + h; return t > 1e-4 ? t : -1.;
}
float walec(vec3 o, vec3 d, vec2 c, float r, float y0, float y1) {
  vec2 a = o.xz - c, e = d.xz; float A = dot(e, e); if (A < 1e-9) return -1.;
  float B = dot(a, e), C = dot(a, a) - r*r, h = B*B - A*C; if (h < 0.) return -1.;
  float t = (-B - sqrt(h)) / A; float y = o.y + d.y*t;
  return t > 1e-4 && y > y0 && y < y1 ? t : -1.;
}
vec3 srodek;
const float DX = XP - .13;
bool drabinka(vec2 p) { // p = (z, y)
  if (p.y < .12 || p.y > 2.72 || p.x < ZW + .7 || p.x > ZF - 1.) return false;
  float k = (p.x - ZW - .7)/.95, u = abs(k - round(k))*.95;
  if (u < .024) return true;
  if (fract(k*.25) > .97) return false;
  float r = (p.y - .30)/.175; return abs(r - round(r))*.175 < .018;
}
bool zaslania(vec3 o, vec3 d, float maxT) {
  float t = kula(o, d, srodek, RP); if (t > 0. && t < maxT) return true;
  if (abs(d.z) > 1e-5) { t = (ZN - o.z)/d.z; if (t > 1e-3 && t < maxT && siatka((o + d*t).xy) > 0) return true; }
  if (d.x > 1e-5) { t = (DX - o.x)/d.x; if (t > 1e-3 && t < maxT && drabinka((o + d*t).zy)) return true; }
  for (int i = 0; i < 2; i++) {
    vec2 c = vec2(i == 0 ? -5.35 : 5.35, ZN);
    t = walec(o, d, c, .115, 0., 2.0); if (t > 0. && t < maxT) return true;
    t = walec(o, d, c, .045, 0., 2.55); if (t > 0. && t < maxT) return true;
  }
  return false;
}
Traf traf(vec3 o, vec3 d) {
  Traf h = Traf(1e9, vec3(0), 0); float t;
  if (d.y < 0.) { t = -o.y/d.y; if (t > 1e-4) h = Traf(t, vec3(0,1,0), 1); }
  else { t = (HS - o.y)/d.y; h = Traf(t, vec3(0,-1,0), 10); }
  if (d.z < 0.) { t = (ZW - o.z)/d.z; if (t < h.t) { vec3 p = o + d*t; h = Traf(t, vec3(0,0,1), szyba(p.xy) ? 4 : (p.y > OD && p.y < OG && abs(p.x) < OP ? 11 : 3)); } }
  else { t = (ZF - o.z)/d.z; if (t < h.t) h = Traf(t, vec3(0,0,-1), 3); }
  if (d.x < 0.) { t = (XL - o.x)/d.x; if (t < h.t) h = Traf(t, vec3(1,0,0), 3); }
  else { t = (XP - o.x)/d.x; if (t < h.t) h = Traf(t, vec3(-1,0,0), 3); }
  if (abs(d.x) > 1e-5) { t = (DX - o.x)/d.x; if (t > 1e-3 && t < h.t && drabinka((o + d*t).zy)) h = Traf(t, vec3(-sign(d.x),0,0), 12); }
  t = kula(o, d, srodek, RP); if (t > 0. && t < h.t) h = Traf(t, (o + d*t - srodek)/RP, 2);
  if (abs(d.z) > 1e-5) { t = (ZN - o.z)/d.z; if (t > 1e-3 && t < h.t) { int m = siatka((o + d*t).xy); if (m > 0) h = Traf(t, vec3(0,0,-sign(d.z)), m); } }
  for (int i = 0; i < 2; i++) {
    vec2 c = vec2(i == 0 ? -5.35 : 5.35, ZN);
    t = walec(o, d, c, .115, 0., 2.0); if (t > 0. && t < h.t) { vec3 p = o + d*t; h = Traf(t, normalize(vec3(p.x - c.x, 0., p.z - c.y)), 7); }
    t = walec(o, d, c, .045, 0., 2.55); if (t > 0. && t < h.t) { vec3 p = o + d*t; h = Traf(t, normalize(vec3(p.x - c.x, 0., p.z - c.y)), 8); }
    c = vec2(i == 0 ? -4.5 : 4.5, ZN + .012);
    t = walec(o, d, c, .010, 1.43, 3.23); if (t > 0. && t < h.t) { vec3 p = o + d*t; h = Traf(t, normalize(vec3(p.x - c.x, 0., p.z - c.y)), 9); }
  }
  return h;
}

// --- parkiet
vec3 parkiet(vec2 p, out vec2 pochyl, out float szorst) {
  const float w = .068, dl = 1.15;
  float ix = floor(p.x/w), fx = fract(p.x/w), prz = h2(vec2(ix, 7.))*dl;
  float iz = floor((p.y + prz)/dl), fz = fract((p.y + prz)/dl);
  float id = h2(vec2(ix, iz)), id2 = h2(vec2(ix + 91., iz - 33.));
  vec3 c = mix(vec3(.565, .365, .205), vec3(.70, .495, .305), id);
  c = mix(c, vec3(.60, .36, .19), .35*step(.86, id2));
  float fala = fbm(vec2(p.x*11. + id*50., p.y*1.3 + id2*80.));
  float sloj = .5 + .5*sin((p.x*95. + fala*16.) + id*40.);
  c *= 1. - .13*smoothstep(.45, 1., sloj)*(.5 + .5*id2);
  c *= .90 + .20*fbm(vec2(p.x*160. + id*300., p.y*5. + id2*60.));
  c *= 1. - .16*smoothstep(.70, .95, sz(vec2(p.x*1100., p.y*34.) + id*500.));
  float gx = min(fx, 1. - fx)*w, gz = min(fz, 1. - fz)*dl;
  c *= 1. - .58*(1. - smoothstep(.00035, .0011, min(gx, gz)));
  pochyl = (vec2(h2(vec2(ix + 5., iz + 2.)), h2(vec2(ix - 8., iz + 6.))) - .5) * vec2(.010, .004);
  pochyl += (vec2(sz(p*vec2(38., 9.)), sz(p*vec2(38., 9.) + 70.)) - .5) * vec2(.010, .004);
  szorst = .062 + .05*fbm(p*vec2(6., 3.) + 11.);
  // linie boiska: trzeci metr, końcowa, boczne i jedna niebieska z innego boiska
  float l = min(min(abs(p.y - (ZN + 3.)) , abs(p.y - (ZN - 3.))), min(abs(p.y - (ZN + 9.)), abs(abs(p.x) - 4.475)));
  float biel = 1. - smoothstep(.0246, .0254, l);
  float inna = abs(length(p - luS.xy) - luS.z);
  float nieb = luk * (1. - smoothstep(.0246, .0254, inna)) * (1. - biel);
  float starcie = .93 + .07*fbm(p*vec2(30., 30.));
  c = mix(c, vec3(.020, .070, .52)*starcie, nieb*.96);
  c = mix(c, vec3(.86, .855, .83)*starcie, biel*.97);
  return c;
}

mat3 obrot(vec3 k, float a) {
  float c = cos(a), s = sin(a), t = 1. - c;
  return mat3(t*k.x*k.x + c, t*k.x*k.y + s*k.z, t*k.x*k.z - s*k.y,
              t*k.x*k.y - s*k.z, t*k.y*k.y + c, t*k.y*k.z + s*k.x,
              t*k.x*k.z + s*k.y, t*k.y*k.z - s*k.x, t*k.z*k.z + c);
}
mat3 doPilki; // świat -> piłka
vec3 skora(vec3 n, out vec3 N) {
  vec3 q = doPilki * n; float z = 1.;
  float kat = acos(clamp(q.z, -1., 1.));
  if (kat > KAT*.97) { kat = KAT*.97; z = -1.; }
  vec2 d = normalize(q.xy + 1e-6) * kat / KAT, u = vec2(d.x*.5 + .5, .5 - d.y*.5);
  vec3 m = textureLod(nor, u, 0.).rgb*2. - 1.; 
  N = z < 0. ? n : normalize(mix(n, normalize(transpose(doPilki) * m), .9));
  vec3 c = pow(textureLod(kol, u, 0.).rgb, vec3(2.2));
  return c*.93;
}

vec3 cosPol(vec3 n, vec2 u) {
  float a = 2.*PI*u.x, z = 1. - 2.*u.y; vec3 v = vec3(sqrt(max(0., 1. - z*z))*vec2(cos(a), sin(a)), z);
  return normalize(n*1.0001 + v);
}
vec3 polowka(vec3 v, vec3 n, float a, vec2 u) {
  vec3 t = normalize(abs(n.y) < .99 ? cross(n, vec3(0,1,0)) : vec3(1,0,0)), b = cross(n, t);
  vec3 vh = normalize(vec3(a*dot(v,t), a*dot(v,b), dot(v,n)));
  float f = 2.*PI*u.x, z = (1. - u.y)*(1. + vh.z) - vh.z, r = sqrt(clamp(1. - z*z, 0., 1.));
  vec3 h = vec3(r*cos(f), r*sin(f), z) + vh; h = normalize(vec3(a*h.x, a*h.y, max(h.z, 1e-6)));
  return normalize(t*h.x + b*h.y + n*h.z);
}
float G1(float c, float a) { return 2.*c / (c + sqrt(a*a + (1. - a*a)*c*c)); }

float slonce(vec3 p, vec3 d) {
  if (d.z >= 0.) return 0.;
  float t = (ZW - p.z)/d.z; vec3 q = p + d*t;
  if (!szyba(q.xy) || zaslania(p, d, t)) return 0.;
  if (lisc <= 0.) return 1.;
  vec2 g = (p + d*(t + 9.)).xy;
  return 1. - lisc*smoothstep(.50, .60, fbm(g*.85 + 3.7));
}
vec3 kierSlonca(vec2 u) {
  vec3 t = normalize(cross(S, vec3(0,1,0))), b = cross(S, t); float r = sunR*sqrt(u.x), a = 2.*PI*u.y;
  return normalize(S + t*r*cos(a) + b*r*sin(a));
}

vec3 promien(vec3 o, vec3 d) {
  vec3 L = vec3(0), T = vec3(1); bool lustro = true;
  for (int b = 0; b < 7; b++) {
    Traf h = traf(o, d);
    if (b == 0 && mgla > 0.) {
      vec4 u = los(); vec3 p = o + d*h.t*u.x, s = kierSlonca(u.yz);
      float c = dot(d, s), g = .55, f = (1. - g*g) / (4.*PI*pow(1. + g*g - 2.*g*c, 1.5));
      L += mgla*h.t*Es*f*slonce(p, s);
    }
    if (h.m == 4) { if (lustro) { vec3 k = T*zaOknem(o + d*h.t, d); L += b > 1 ? min(k, vec3(2.5)) : k; } break; }
    vec3 p = o + d*h.t, n = h.n, N = n, c = vec3(.8); float a = 0., f0 = 0., przesw = 0.;
    if (h.m == 1) { vec2 k; float s; c = parkiet(p.xz, k, s); N = normalize(vec3(k.x, 1., k.y)); a = s; f0 = .045; }
    else if (h.m == 2) { c = skora(n, N); a = .36; f0 = .04; }
    else if (h.m == 3) {
      c = vec3(.80, .79, .77);
    }
    else if (h.m == 11) c = vec3(.72, .73, .74);
    else if (h.m == 12) { c = vec3(.66, .45, .27); a = .22; f0 = .04; }
    else if (h.m == 5) { c = vec3(.93, .93, .92); przesw = .52; }
    else if (h.m == 6) c = vec3(.10, .11, .13);
    else if (h.m == 7) { c = vec3(.012, .050, .42); a = .30; f0 = .04; }
    else if (h.m == 8) { c = vec3(.55, .56, .58); a = .25; f0 = .25; }
    else if (h.m == 9) c = fract((p.y - 1.43)/.2) < .5 ? vec3(.62, .05, .05) : vec3(.86);
    else if (h.m == 10) { c = vec3(.80); L += T*sufit*lampa; }
    if (dot(N, -d) < .02) N = n;
    float nv = max(dot(N, -d), .02), F = f0 > 0. ? f0 + (1. - f0)*pow(1. - nv, 5.) : 0.;
    float ps = F > 0. ? clamp(F*1.6, .18, .85) : 0.;
    vec4 u = los(), w = los(); vec3 pp = p + n*2e-4, sl = kierSlonca(w.zw), mat = T*c*(1. - F);
    if (przesw > 0. && u.y < przesw) { N = -N; n = -n; pp = p + n*2e-4; }
    // Słońce i okna liczymy zawsze, dla koloru i dla połysku. Losuje się tylko dalsza droga promienia.
    float nl = dot(N, sl);
    if (nl > 0. && dot(n, sl) > 0.) {
      vec3 E = Es*slonce(pp, sl); L += mat*E*nl/PI;
      if (ps > 0.) {
        vec3 hs = normalize(sl - d); float nh = dot(N, hs), q = nh*nh*(a*a - 1.) + 1., D = a*a/(PI*q*q), Fs = f0 + (1. - f0)*pow(1. - max(dot(-d, hs), 0.), 5.);
        L += min(T*E*Fs*D*G1(nv, a)*G1(nl, a)/(4.*nv), vec3(ps*(b > 0 ? 2.5 : 18.)));
      }
    }
    vec3 q = vec3(mix(OL, OP, w.x), mix(OD, OG, w.y), ZW), e = q - pp; float r2 = dot(e, e), r = sqrt(r2); e /= r;
    float cn = dot(N, e), co = -e.z;
    if (cn > 0. && co > 0. && dot(n, e) > 0. && szyba(q.xy) && !zaslania(pp, e, r)) {
      vec3 k = mat*zaOknem(q, e)*cn*co/r2*(OP - OL)*(OG - OD)/PI; L += b > 0 ? min(k, vec3(6.*(1. - ps))) : k;
    }
    o = pp; lustro = u.x < ps;
    if (lustro) {
      vec3 hm = polowka(-d, N, a, u.yz); d = reflect(d, hm);
      if (dot(d, n) <= 0.) break;
      T *= (f0 + (1. - f0)*pow(1. - max(dot(d, hm), 0.), 5.))*G1(max(dot(N, d), .01), a)/ps;
    } else {
      T = mat/(1. - ps); d = cosPol(N, los().xy);
      if (dot(d, n) <= 0.) d = reflect(d, n);
    }
    if (b > 2) { float k = clamp(max(T.x, max(T.y, T.z)), .05, .95); if (los().x > k) break; T /= k; }
  }
  return L;
}

uniform vec2 w0, w1, w2; uniform float wR;
// Obrys wklejki: piłka, jej cień i odbicie w lakierze. Poza nim klatka filmu bierze gotową halę.
float odcinek(vec2 p, vec2 a, vec2 b) { vec2 d = b - a, q = p - a; return length(q - d*clamp(dot(q, d)/max(dot(d, d), 1e-6), 0., 1.)); }
float odWklejki(vec2 p) { return min(odcinek(p, w0, w1), odcinek(p, w0, w2)); }
void main() {
  if (wR > 0. && odWklejki(gl_FragCoord.xy) > wR) { wyj = vec4(0); return; }
  vec3 suma = vec3(0);
  for (int i = 0; i < probek; i++) {
    st = uvec4(uvec2(gl_FragCoord.xy), uint(nr + i), 0u);
    vec4 u = los(), v = los();
    float czas = v.z - .5;
    srodek = pil + pilD*czas; doPilki = katD == 0. ? obr : obr*transpose(obrot(os, katD*czas));
    // filtr trójkątny: ostro, ale bez ząbków
    vec2 j = vec2(u.x < .5 ? sqrt(2.*u.x) - 1. : 1. - sqrt(2. - 2.*u.x), u.y < .5 ? sqrt(2.*u.y) - 1. : 1. - sqrt(2. - 2.*u.y));
    vec2 uv = (gl_FragCoord.xy + j*.85 - .5*R)/(.5*R.y)*tanF;
    vec3 d = normalize(kz + uv.x*kx + uv.y*ky), P = kp + d*(ostrosc/dot(d, kz));
    float r = przyslona*sqrt(u.z), a = 2.*PI*u.w; vec3 o = kp + (kx*cos(a) + ky*sin(a))*r;
    vec3 k = promien(o, normalize(P - o));
    if (!any(isnan(k)) && !any(isinf(k))) suma += min(k, vec3(40.));
  }
  wyj = texelFetch(poprz, ivec2(gl_FragCoord.xy), 0) + vec4(suma, float(probek));
}`

const WYWOLAJ = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D s, tlo; uniform vec2 R; uniform float eksp, moc, nas, biel; uniform vec3 balans;
out vec4 wyj;
vec3 krzywa(vec3 x) { vec3 a = x*x, b = a*a; return 15.5*b*a - 40.14*b*x + 31.96*b - 6.868*a*x + .4298*a + .1191*x - .00232; }
const mat3 do2020 = mat3(vec3(.6274, .0691, .0164), vec3(.3293, .9195, .0880), vec3(.0433, .0113, .8956));
const mat3 z2020 = mat3(vec3(1.6605, -.1246, -.0182), vec3(-.5876, 1.1329, -.1006), vec3(-.0728, -.0083, 1.1187));
const mat3 wej = mat3(vec3(.856627153315983, .137318972929847, .11189821299995), vec3(.0951212405381588, .761241990602591, .0767994186031903), vec3(.0482516061458583, .101439036467562, .811302368396859));
const mat3 wyjm = mat3(vec3(1.1271005818144368, -.1413297634984383, -.14132976349843826), vec3(-.11060664309660323, 1.157823702216272, -.11060664309660294), vec3(-.016493938717834573, -.016493938717834257, 1.2519364065950405));
uniform vec2 w0, w1, w2; uniform float wR;
// Obrys wklejki: piłka, jej cień i odbicie w lakierze. Poza nim klatka filmu bierze gotową halę.
float odcinek(vec2 p, vec2 a, vec2 b) { vec2 d = b - a, q = p - a; return length(q - d*clamp(dot(q, d)/max(dot(d, d), 1e-6), 0., 1.)); }
float odWklejki(vec2 p) { return min(odcinek(p, w0, w1), odcinek(p, w0, w2)); }
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
void main() {
  vec4 t = texelFetch(s, ivec2(gl_FragCoord.xy), 0); vec3 c = t.rgb/max(t.a, 1.);
  if (wR > 0.) { vec4 b = texelFetch(tlo, ivec2(gl_FragCoord.xy), 0); c = mix(b.rgb/b.a, c, 1. - smoothstep(wR*.82, wR, odWklejki(gl_FragCoord.xy))); }
  c *= eksp*balans;
  vec2 q = gl_FragCoord.xy/R - .5; c *= 1. - .34*dot(q, q);
  c = wej*(do2020*c); c = clamp((log2(max(c, 1e-10)) + 12.47393)/16.5, 0., 1.); c = krzywa(c);
  c = pow(max(c*biel, 0.), vec3(moc)); float l = dot(c, vec3(.2126, .7152, .0722)); c = l + mix(nas, 1., smoothstep(.72, .98, l))*(c - l);
  c = wyjm*c; c = pow(max(c, 0.), vec3(2.2)); c = clamp(z2020*c, 0., 1.);
  c = mix(12.92*c, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c));
  c += (h(gl_FragCoord.xy) + h(gl_FragCoord.xy + 31.7) - 1.)*.006;
  wyj = vec4(c, 1.);
}`

const plotno = document.querySelector("canvas")
const gl = plotno.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" })
if (!gl.getExtension("EXT_color_buffer_float")) console.error("brak buforów float")
function program(fs) {
  const p = gl.createProgram()
  for (const [typ, kod] of [[gl.VERTEX_SHADER, WIERZCH], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(typ); gl.shaderSource(s, kod); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s).slice(0, 1500))
    gl.attachShader(p, s)
  }
  gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link: " + gl.getProgramInfoLog(p).slice(0, 1500))
  return { p, u: n => gl.getUniformLocation(p, n) }
}
const KAT_MAPY = Number(new URLSearchParams(location.search).get("kat"))
const sledz = program(SLEDZ.replace("__KAT__", KAT_MAPY.toFixed(5))), wywolaj = program(WYWOLAJ)
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

async function tekstura(adres, j) {
  const o = await createImageBitmap(await (await fetch(adres)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" })
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + j); gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o)
  if (j === 3) gl.generateMipmap(gl.TEXTURE_2D)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, j === 3 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
}
let bufory = [], W = 0, H = 0
function rozmiar(w, h) {
  if (w === W && h === H) return
  W = plotno.width = w; H = plotno.height = h
  bufory.forEach(b => { gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f) })
  bufory = [0, 1].map(() => {
    const t = gl.createTexture(), f = gl.createFramebuffer()
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    return { t, f }
  })
}
const norm = a => { const l = Math.hypot(...a); return a.map(x => x/l) }, kr = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]]
const mn = (a, b) => a.map((_, i) => { const w = i - i%3, k = i%3; return a[w]*b[k] + a[w + 1]*b[3 + k] + a[w + 2]*b[6 + k] })
const ob = (k, a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = k; return [t*x*x + c, t*x*y - s*z, t*x*z + s*y, t*x*y + s*z, t*y*y + c, t*y*z - s*x, t*x*z - s*y, t*y*z + s*x, t*z*z + c] }
const tr = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]

export const DOMYSLNE = {
  W: 640, H: 640, spp: 64, kam: [.55, .40, 1.45], cel: [-.05, .50, -2.2], fov: 44, przyslona: .006,
  pilka: [0, .105, 0], obrot: [.10, -.25, -.05], slonce: [.62, .78, -1], Es: 15, sun: [1, .85, .66], niebo: 2.3, sunR: .0035, mgla: .004, sufit: .35,
  ZW: -8.6, ZN: -3.3, koc: .0036, lisc: 0, eksp: 1, moc: 1.45, nas: 1.2, biel: 1, balans: [1, 1, 1], niebo0: 4, niebo1: 14, chmX: 0, chmY: 6, chmS: 44, luk: 1, lukS: [-2.6, 3.0, 6.6], gora: [.17, .43, .92], dol: [1.02, 1.0, .97], chmB: [1.16, 1.13, 1.11], lampa: [1, 1, 1.02],
}
let zapas = null // zapamiętane tło bez piłki
/** Punkty na ekranie: środek piłki, koniec jej cienia i środek odbicia, a do tego promień obrysu w pikselach. */
function obrys(o, kx, ky, kz) {
  const S = norm(o.slonce), r = .105, T = Math.tan(o.fov*Math.PI/360), [x, y, z] = o.pilka, il = (a, b) => a.reduce((s, v, i) => s + v*b[i], 0)
  const rzut = P => { const v = P.map((a, i) => a - o.kam[i]), g = il(v, kz); return [(il(v, kx)/g/T*H/W*.5 + .5)*W, (il(v, ky)/g/T*.5 + .5)*H, g] }
  const punkty = [o.pilka, [x - S[0]*(y + r)/S[1], 0, z - S[2]*(y + r)/S[1]], [x, -y, z]].map(rzut)
  return { punkty, R: r*1.45/Math.max(.3, Math.min(...punkty.map(p => p[2])))/T*H*.5 + 12*W/2000 }
}
window.policz = async ustaw => {
  const o = { ...DOMYSLNE, ...ustaw }
  rozmiar(o.W, o.H)
  const { u } = sledz; gl.useProgram(sledz.p)
  const kz = norm(o.cel.map((v, i) => v - o.kam[i])), kx = norm(kr(kz, [0, 1, 0])), ky = kr(kx, kz)
  const v3 = (n, a) => gl.uniform3f(u(n), ...a), f = (n, a) => gl.uniform1f(u(n), a)
  v3("kp", o.kam); v3("kx", kx); v3("ky", ky); v3("kz", kz); f("tanF", Math.tan(o.fov*Math.PI/360)); f("przyslona", o.przyslona)
  f("ostrosc", o.ostrosc ?? (o.ostrzNa ?? o.pilka).reduce((a, v, i) => a + (v - o.kam[i])*kz[i], 0) - .06)
  // Piłka patrzy znakiem w stronę kamery: najpierw obrót własny, potem obrót świata do kamery.
  const meta = o.pilkaKoniec ?? o.pilka, kat = Math.atan2(o.kam[0] - meta[0], o.kam[2] - meta[2])
  let M = [ob([0, 1, 0], kat + o.obrot[1]), ob([1, 0, 0], o.obrot[0]), ob([0, 0, 1], o.obrot[2]), ob([1, 0, 0], -.12), ob([0, 1, 0], .5)].reduce(mn)
  if (o.toczenie) M = mn(ob(o.toczenie.os, o.toczenie.kat), M)
  gl.uniformMatrix3fv(u("obr"), false, M) // kolumny = transpozycja, czyli świat -> piłka
  v3("pil", o.pilka); v3("pilD", o.toczenie?.krok ?? [0, 0, 0]); v3("os", o.toczenie?.os ?? [1, 0, 0]); f("katD", o.toczenie?.katD ?? 0)
  v3("luS", o.lukS); v3("gora", o.gora); v3("dol", o.dol); v3("chmB", o.chmB); v3("lampa", o.lampa); v3("S", norm(o.slonce)); v3("Es", o.sun.map(v => v*o.Es)); v3("Ln", [o.niebo, o.niebo, o.niebo])
  for (const n of ["sunR", "mgla", "sufit", "ZW", "ZN", "koc", "lisc", "niebo0", "niebo1", "chmX", "chmY", "chmS", "luk"]) f(n, o[n])
  gl.uniform2f(u("R"), W, H); gl.uniform1i(u("kol"), 0); gl.uniform1i(u("nor"), 1); gl.uniform1i(u("poprz"), 2); gl.uniform1i(u("chm"), 3)
  gl.viewport(0, 0, W, H); gl.activeTexture(gl.TEXTURE2)
  const w = o.naTle ? obrys(o, kx, ky, kz) : { punkty: [[0, 0], [0, 0], [0, 0]], R: 0 }
  const ramka = p => { p.punkty.forEach((q, i) => gl.uniform2f(p.u("w" + i), q[0], q[1])); gl.uniform1f(p.u("wR"), p.R) }
  ramka({ ...w, u })
  let pr = [0, 0, W, H]
  if (w.R) {
    const xs = w.punkty.map(p => p[0]), ys = w.punkty.map(p => p[1]), ogr = (v, m) => Math.round(Math.min(m, Math.max(0, v)))
    pr = [ogr(Math.min(...xs) - w.R, W), ogr(Math.min(...ys) - w.R, H), ogr(Math.max(...xs) + w.R, W), ogr(Math.max(...ys) + w.R, H)]
    gl.enable(gl.SCISSOR_TEST); gl.scissor(pr[0], pr[1], pr[2] - pr[0], pr[3] - pr[1])
  }
  const pusto = pr[2] - pr[0] < 2 || pr[3] - pr[1] < 2
  for (const b of bufory) { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }
  const naRaz = Math.max(1, Math.min(24, Math.round(3e6/Math.max(1, (pr[2] - pr[0])*(pr[3] - pr[1]))))), jeden = new Float32Array(4), t0 = performance.now()
  let a = 0
  for (let i = 0; i < o.spp && !pusto; i += naRaz) {
    gl.uniform1i(u("nr"), i); gl.uniform1i(u("probek"), naRaz); gl.uniform1i(u("ile"), Math.ceil(o.spp/naRaz)*naRaz)
    gl.bindTexture(gl.TEXTURE_2D, bufory[a].t); gl.bindFramebuffer(gl.FRAMEBUFFER, bufory[1 - a].f); gl.drawArrays(gl.TRIANGLES, 0, 3); a = 1 - a
    if ((i/naRaz) % 6 === 5) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, jeden) // pilnuje kolejki karty graficznej
  }
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, jeden)
  gl.disable(gl.SCISSOR_TEST)
  if (o.zapamietaj) {
    zapas ??= gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, zapas)
    gl.bindFramebuffer(gl.FRAMEBUFFER, bufory[a].f); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 0, 0, W, H, 0)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.activeTexture(gl.TEXTURE2)
  }
  gl.useProgram(wywolaj.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, bufory[a].t)
  const wy = wywolaj.u; gl.uniform1i(wy("s"), 2); gl.uniform1i(wy("tlo"), 4); ramka({ ...w, u: wy }); gl.uniform2f(wy("R"), W, H); gl.uniform1f(wy("eksp"), o.eksp); gl.uniform1f(wy("moc"), o.moc); gl.uniform1f(wy("nas"), o.nas); gl.uniform1f(wy("biel"), o.biel); gl.uniform3f(wy("balans"), ...o.balans)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  const ms = performance.now() - t0
  // Lekka poświata od okien, jak w prawdziwym obiektywie. Liczona w ćwiartce rozmiaru, bo i tak jest rozmyta.
  const plansza = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d")
  const k = plansza(W, H), m = plansza(W/4, H/4)
  k.drawImage(plotno, 0, 0)
  m.filter = `blur(${W*.0055}px) brightness(.9) contrast(1.5)`
  m.drawImage(plotno, 0, 0, W/4, H/4)
  k.globalCompositeOperation = "screen"; k.globalAlpha = .16; k.imageSmoothingQuality = "high"
  k.drawImage(m.canvas, 0, 0, W, H)
  return { ms: Math.round(ms), pr, png: k.canvas.toDataURL("image/" + (o.format ?? "png"), .97).split(",")[1] }
}
await Promise.all([tekstura("/img/oferta/wejscie/pilka-kolor.webp", 0), tekstura("/img/oferta/wejscie/pilka-faktura.webp", 1), tekstura("/img/oferta/wejscie/chmury.webp", 3)])
window.gotowe = true
