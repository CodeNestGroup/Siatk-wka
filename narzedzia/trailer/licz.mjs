/**
 * Co to jest: liczenie filmu ze strony /o-aplikacji do plików wideo.
 * Uruchomienie z głównego folderu repo:
 *   node narzedzia/trailer/licz.mjs            wersja szeroka i pionowa, okładki i pliki do public/img/oferta/trailer
 *   node narzedzia/trailer/licz.mjs pion       tylko pionowa (albo: szeroki)
 *   node narzedzia/trailer/licz.mjs szeroki --kadry 1,3.5,7 --probki 16 --do /tmp/x   same kadry PNG do podglądu
 *   --mistrz /tmp/x zostawia też plik bez strat, a --z-mistrza /tmp/x sam go kompresuje, bez liczenia klatek
 * Każda wersja ma dwa pliki: „-ostry” (HEVC, gęste ekrany: Retina i 4K) i zwykły (H.264, reszta).
 * Uwagi: potrzebuje Chrome i ffmpeg. Klatki liczy pięć procesów Chrome naraz, a każdy oddaje swój kawałek bez strat.
 */
import path from "node:path"
import { spawn, execFileSync } from "node:child_process"
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { studio } from "./studio.mjs"

const SEKUND = 32, FPS = 60, CZESCI = 5
const arg = process.argv.slice(2), opcja = n => arg.includes(n) ? arg[arg.indexOf(n) + 1] : undefined
const PROBKI = Number(opcja("--probki") ?? 48)
const wersje = ["szeroki", "pion"].filter(w => !arg.some(a => a === "szeroki" || a === "pion") || arg.includes(w))
const cel = path.resolve(opcja("--do") ?? path.join(import.meta.dirname, "../../public/img/oferta/trailer"))
const ffmpeg = (...a) => execFileSync("ffmpeg", ["-y", "-v", "error", ...a], { stdio: ["ignore", "inherit", "ignore"] })
const gestosc = w => Number(opcja("--gestosc") ?? (w === "pion" ? 4 / 3 : 2))
const rozmiar = w => ({ ...(w === "pion" ? { szer: 1080, wys: 1920, zapytanie: "?pion" } : { szer: 1920, wys: 1080 }), gestosc: gestosc(w) })

async function policzCzesc(wersja, od, doo, plik) {
  await studio(rozmiar(wersja), async ({ js, zdjecie }) => {
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-preset", "ultrafast", "-qp", "0", "-pix_fmt", "yuv444p", plik], { stdio: ["pipe", "inherit", "inherit"] })
    for (let i = od; i < doo; i++) {
      await js(`klatka(${i / FPS}, ${PROBKI})`)
      if (!ff.stdin.write(await zdjecie())) await new Promise(r => ff.stdin.once("drain", r))
    }
    ff.stdin.end()
    await new Promise((ok, zle) => ff.on("close", kod => kod ? zle(new Error("ffmpeg " + kod)) : ok()))
  })
}

/** Z pliku bez strat robi oba pliki na stronę. */
function zakoduj(mistrz, wersja) {
  // Krzywa sRGB zamiast bt709: Safari rozjaśnia bt709 i brzegi filmu odcinałyby się od nieba na stronie.
  const barwy = ["-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1", "-color_range", "tv", "-movflags", "+faststart", "-an"]
  // Pełne klatki tylko tam, gdzie kamera i tak rusza. Rozłożone równo mrugałyby na spokojnych chmurach.
  const klucze = ["-force_key_frames", "5.4,10.7,16.2,23.1,28.25"]
  const { szer, wys } = rozmiar(wersja), skala = `scale=out_color_matrix=bt709:out_range=tv:flags=lanczos`
  ffmpeg("-i", mistrz, "-vf", skala, "-c:v", "libx265", "-preset", "slow", "-crf", opcja("--crf-ostry") ?? "22", ...klucze,
    "-x265-params", "keyint=-1:scenecut=0:log-level=error", "-tag:v", "hvc1", ...barwy, path.join(cel, `${wersja}-ostry.mp4`))
  // Poziom 4.2 i cztery klatki odniesienia: tyle dekodują sprzętowo także tanie telefony.
  ffmpeg("-i", mistrz, "-vf", `${skala}:w=${szer}:h=${wys}`, "-c:v", "libx264", "-preset", "veryslow", "-crf", opcja("--crf") ?? "22", ...klucze,
    "-x264-params", "keyint=infinite:scenecut=0:ref=4:bframes=4", "-profile:v", "high", "-level", "4.2", ...barwy, path.join(cel, `${wersja}.mp4`))
}

await mkdir(cel, { recursive: true })
for (const wersja of wersje) {
  if (opcja("--kadry")) {
    await studio(rozmiar(wersja), async ({ js, zdjecie }) => {
      for (const t of opcja("--kadry").split(",")) {
        await js(`klatka(${Number(t)}, ${PROBKI})`)
        await writeFile(path.join(cel, `${wersja}-${t.padStart(5, "0")}.png`), await zdjecie())
      }
    })
    continue
  }
  const start = Date.now(), nazwa = `mistrz-${wersja}.mkv`
  if (opcja("--z-mistrza")) zakoduj(path.join(opcja("--z-mistrza"), nazwa), wersja)
  else {
    const robocze = await mkdtemp(path.join(tmpdir(), "trailer-klatki-")), klatek = SEKUND * FPS
    const granica = i => Math.round(klatek * i / CZESCI)
    const czesci = Array.from({ length: CZESCI }, (_, i) => path.join(robocze, `${i}.mkv`))
    await Promise.all(czesci.map((plik, i) => policzCzesc(wersja, granica(i), granica(i + 1), plik)))
    const spis = path.join(robocze, "spis.txt"), mistrz = path.join(opcja("--mistrz") ?? robocze, nazwa)
    await writeFile(spis, czesci.map(c => `file '${c}'\n`).join(""))
    ffmpeg("-f", "concat", "-safe", "0", "-i", spis, "-c", "copy", mistrz)
    console.log(wersja, "klatki policzone w", ((Date.now() - start) / 1000).toFixed(0), "s")
    zakoduj(mistrz, wersja)
    await rm(robocze, { recursive: true, force: true })
  }
  // Okładka to pierwsza klatka, więc przy starcie filmu nic nie przeskakuje.
  for (const [koniec, g] of [["-ostry", gestosc(wersja)], ["", 1]]) await studio({ ...rozmiar(wersja), gestosc: g }, async ({ js, zdjecie }) => {
    await js(`klatka(0, ${PROBKI * 2})`)
    await writeFile(path.join(cel, `${wersja}${koniec}.webp`), await zdjecie("webp"))
  })
  for (const k of ["-ostry", ""]) console.log(`${wersja}${k}`, ((await stat(path.join(cel, `${wersja}${k}.mp4`))).size / 1048576).toFixed(2), "MB")
}
process.exit(0)
