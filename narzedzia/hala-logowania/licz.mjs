/**
 * Co to jest: liczenie obrazu hali na ekran logowania: zdjęcia i krótki film, w którym piłka wtacza się w kadr.
 * Uruchomienie z głównego folderu repo:
 *   node narzedzia/hala-logowania/licz.mjs                      dzień i zmierzch, gotowe pliki do public/img/logowanie
 *   node narzedzia/hala-logowania/licz.mjs dzien                tylko jedna pora (albo: zmierzch)
 *   node narzedzia/hala-logowania/licz.mjs --podglad /tmp/hala  małe zdjęcia obu pór w kilka sekund, bez filmu
 *   --mistrz /tmp/x zostawia pliki robocze, a --z-mistrza /tmp/x tylko je kompresuje, bez liczenia
 * Uwagi: potrzebuje Chrome, ffmpeg i cwebp. Każda pora ma wersję zwykłą i „ostrą” (Retina i 4K).
 *   Całość trwa kilka minut. Kadr, światło i kolory zmienia się w ujecia.json.
 */
import path from "node:path"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { execFileSync, spawn } from "node:child_process"
import { tmpdir } from "node:os"
import { studio } from "./studio.mjs"

const arg = process.argv.slice(2), opcja = n => arg.includes(n) ? arg[arg.indexOf(n) + 1] : undefined
const pory = ["dzien", "zmierzch"].filter(p => !arg.some(a => a === "dzien" || a === "zmierzch") || arg.includes(p))
const ujecia = JSON.parse(await readFile(path.join(import.meta.dirname, "ujecia.json"), "utf8"))
const cel = path.resolve(import.meta.dirname, "../../public/img/logowanie")
const BOK = 2000, MALY = 1100, PROBKI_TLA = 700, PROBKI_KLATKI = [160, 400], FPS = 60

// Piłka toczy się z lewej, spod siatki, i równo zwalnia aż do miejsca z ujecia.json.
// Przez pierwsze klatki piłka jest jeszcze poza kadrem, więc ich nie liczymy i film zaczyna się od razu od wjazdu.
const START = [.28, .105, -4.55], SEKUND = 2.6, PROMIEN = .105, POZA_KADREM = 31

async function policz(pora, folder) {
  const baza = { ...ujecia[pora], W: BOK, H: BOK }, meta = baza.pilka
  const wektor = meta.map((v, i) => v - START[i]), droga = Math.hypot(...wektor), kier = wektor.map(v => v / droga)
  const os = [kier[2], 0, -kier[0]], klatek = Math.round(SEKUND * FPS) + 1
  const zapisz = (nazwa, w) => writeFile(path.join(folder, nazwa), Buffer.from(w.png, "base64"))
  await studio(async js => {
    const licz = u => js(`policz(${JSON.stringify({ ...baza, pilkaKoniec: meta, ostrzNa: meta, ...u })})`)
    await zapisz(`${pora}-pusta.png`, await licz({ pilka: [0, -9, 0], spp: PROBKI_TLA, zapamietaj: true }))
    await zapisz(`${pora}.png`, await licz({ naTle: true, spp: PROBKI_TLA * 2 }))
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "6", "-pix_fmt", "yuv444p", path.join(folder, `${pora}.mkv`)], { stdio: ["pipe", "inherit", "inherit"] })
    for (let i = POZA_KADREM; i < klatek; i++) {
      const q = 1 - i / (klatek - 1), zostalo = droga * q * q, krok = 2 * droga * q / SEKUND / FPS * .5
      const w = await licz({
        // Im wolniej toczy się piłka, tym lepiej widać ziarno, więc ostatnie klatki mają najwięcej próbek.
        naTle: true, spp: Math.round(PROBKI_KLATKI[0] + (PROBKI_KLATKI[1] - PROBKI_KLATKI[0]) * (1 - q) ** 2), format: "jpeg", pilka: meta.map((v, j) => v - kier[j] * zostalo),
        toczenie: { os, kat: -zostalo / PROMIEN, katD: krok / PROMIEN, krok: kier.map(v => v * krok) },
      })
      if (!ff.stdin.write(Buffer.from(w.png, "base64"))) await new Promise(r => ff.stdin.once("drain", r))
    }
    ff.stdin.end()
    await new Promise((ok, zle) => ff.on("close", kod => kod ? zle(new Error("ffmpeg " + kod)) : ok()))
  })
}

function zakoduj(pora, folder) {
  const z = n => path.join(folder, n), d = n => path.join(cel, n)
  const webp = (wej, wyj, ...a) => execFileSync("cwebp", ["-quiet", "-m", "6", "-sharp_yuv", ...a, z(wej), "-o", d(wyj)])
  for (const k of ["", "-pusta"]) {
    webp(`${pora}${k}.png`, `${pora}${k}-ostra.webp`, "-q", "92")
    webp(`${pora}${k}.png`, `${pora}${k}.webp`, "-q", "88", "-resize", String(MALY), String(MALY))
  }
  // Krzywa sRGB (setparams) zamiast bt709: Safari rozjaśnia bt709 i przejście z filmu na zdjęcie byłoby widać.
  for (const [nazwa, bok, crf] of [["-ostry", BOK, "21"], ["", MALY, "21"]]) {
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", z(`${pora}.mkv`),
      "-vf", `scale=${bok}:${bok}:in_color_matrix=bt601:out_color_matrix=bt709:in_range=tv:out_range=tv:flags=lanczos,setparams=colorspace=bt709:color_primaries=bt709:color_trc=iec61966-2-1:range=tv`,
      "-c:v", "libx264", "-preset", "slow", "-crf", crf, "-x264-params", "keyint=infinite:scenecut=0", "-profile:v", "high", "-pix_fmt", "yuv420p",
      "-movflags", "+faststart", "-an", d(`${pora}${nazwa}.mp4`)])
  }
}

if (opcja("--podglad")) {
  const folder = path.resolve(opcja("--podglad"))
  await mkdir(folder, { recursive: true })
  await studio(async js => {
    for (const pora of pory) {
      const w = await js(`policz(${JSON.stringify({ ...ujecia[pora], W: 900, H: 900, spp: 400 })})`)
      await writeFile(path.join(folder, `${pora}.png`), Buffer.from(w.png, "base64"))
    }
  })
} else {
  const gotowe = opcja("--z-mistrza"), folder = path.resolve(gotowe ?? opcja("--mistrz") ?? await mkdtemp(path.join(tmpdir(), "hala-logowania-")))
  await mkdir(folder, { recursive: true })
  await mkdir(cel, { recursive: true })
  const start = Date.now()
  if (!gotowe) await Promise.all(pory.map(p => policz(p, folder)))
  console.log("policzone po", Math.round((Date.now() - start) / 1000), "s, teraz kompresja")
  for (const p of pory) zakoduj(p, folder)
  if (!gotowe && !opcja("--mistrz")) await rm(folder, { recursive: true, force: true })
}
