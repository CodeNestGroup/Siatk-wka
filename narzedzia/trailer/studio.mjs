/**
 * Co to jest: małe studio do liczenia filmu. Serwuje scenę z tego folderu i steruje przeglądarką Chrome bez okna.
 * Eksportuje: studio(ustawienia, praca). Używany przez: licz.mjs.
 * Uwagi: bez dodatkowych paczek. Chrome obsługujemy przez CDP i WebSocket wbudowany w Node (potrzebny 22.13 lub nowszy).
 *   Model telefonu bierzemy ze strony (telefon-3d-scena.ts), więc w filmie i na stronie jest ten sam.
 */
import http from "node:http"
import path from "node:path"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { spawn } from "node:child_process"
import { stripTypeScriptTypes } from "node:module"

const TU = import.meta.dirname
const REPO = path.resolve(TU, "../..")
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
const TYPY = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png" }
const spij = ms => new Promise(r => setTimeout(r, ms))

async function plik(adres) {
  if (adres === "/telefon.js") {
    const ts = await readFile(path.join(REPO, "components/vm/oferta/telefon-3d-scena.ts"), "utf8")
    // Film sam ustawia telefon w swojej scenie, więc potrzebuje modelu, a nie tylko funkcji rysującej.
    return stripTypeScriptTypes(ts, { mode: "transform" }).replace("return {", "return { telefon, kolejny, tekstury,")
  }
  if (/^\/film\.(html|js|css)$/.test(adres)) return readFile(path.join(TU, adres))
  return readFile(path.join(REPO, adres.startsWith("/three/") ? "node_modules" : "public", adres))
}

export async function studio({ szer, wys, gestosc = 1, zapytanie = "" }, praca) {
  const serwer = http.createServer(async (pytanie, odp) => {
    const adres = path.posix.normalize(new URL(pytanie.url, "http://x").pathname)
    try {
      const tresc = await plik(adres)
      odp.writeHead(200, { "content-type": TYPY[path.extname(adres)] ?? "application/octet-stream" }).end(tresc)
    } catch { odp.writeHead(404).end() }
  })
  await new Promise(r => serwer.listen(0, "127.0.0.1", r))
  const profil = await mkdtemp(path.join(tmpdir(), "trailer-"))
  const chrome = spawn(CHROME, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--no-first-run", "--hide-scrollbars",
    `--window-size=${szer},${wys}`, "--force-device-scale-factor=1", "--use-angle=metal", "about:blank",
  ], { stdio: "ignore" })
  try {
    let port
    for (let i = 0; i < 80 && !port; i++) {
      await spij(150)
      port = (await readFile(path.join(profil, "DevToolsActivePort"), "utf8").catch(() => "")).split("\n")[0]
    }
    const karty = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
    const ws = new WebSocket(karty.find(k => k.type === "page").webSocketDebuggerUrl)
    await new Promise(r => { ws.onopen = r })
    const czeka = new Map(), bledy = []
    let nr = 0
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data)
      if (m.id) { czeka.get(m.id)(m); czeka.delete(m.id) }
      else if (m.method === "Runtime.exceptionThrown") bledy.push(m.params.exceptionDetails.exception?.description ?? "wyjątek")
      else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") bledy.push(m.params.args.map(a => a.value).join(" "))
    }
    const cdp = (method, params = {}) => new Promise(r => { czeka.set(++nr, r); ws.send(JSON.stringify({ id: nr, method, params })) })
    const js = async wyrazenie => {
      const { result } = await cdp("Runtime.evaluate", { expression: wyrazenie, awaitPromise: true, returnByValue: true })
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? "błąd w scenie")
      return result.result.value
    }
    await cdp("Runtime.enable")
    await cdp("Emulation.setDeviceMetricsOverride", { width: szer, height: wys, deviceScaleFactor: gestosc, mobile: false })
    await cdp("Page.navigate", { url: `http://127.0.0.1:${serwer.address().port}/film.html${zapytanie}` })
    let gotowe = false
    for (let i = 0; i < 200 && !gotowe && !bledy.length; i++) { await spij(150); gotowe = await js("window.gotowe === true") }
    if (!gotowe) throw new Error("Scena się nie wczytała.\n" + bledy.join("\n").slice(0, 1500))
    const zdjecie = async (format = "png") => Buffer.from((await cdp("Page.captureScreenshot", format === "png" ? { format, optimizeForSpeed: true } : { format, quality: 84 })).result.data, "base64")
    await praca({ js, zdjecie })
    if (bledy.length) console.error("Konsola sceny:", [...new Set(bledy)].join("\n").slice(0, 1500))
  } finally {
    chrome.kill()
    serwer.close()
    await spij(400)
    await rm(profil, { recursive: true, force: true }).catch(() => {})
  }
}
