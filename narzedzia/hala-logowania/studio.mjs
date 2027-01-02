/**
 * Co to jest: Chrome bez okna ze sceną hali. Serwuje pliki z tego folderu i z public.
 * Eksportuje: studio(praca), gdzie praca dostaje funkcję js(wyrażenie) wykonywaną na stronie.
 * Używany przez: licz.mjs.
 * Uwagi: bez dodatkowych paczek. Przeglądarką sterujemy przez CDP i WebSocket wbudowany w Node (22 lub nowszy).
 */
import http from "node:http"
import path from "node:path"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { spawn } from "node:child_process"

const TU = import.meta.dirname, PUBLIC = path.resolve(TU, "../../public")
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
const TYPY = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".webp": "image/webp" }
// Mapa piłki obejmuje 118 stopni od środka znaku, tak samo jak KAT_MAPY w components/vm/oferta/wejscie-scena.ts.
const KAT_MAPY = 118 * Math.PI / 180
const spij = ms => new Promise(r => setTimeout(r, ms))

export async function studio(praca) {
  const serwer = http.createServer(async (pytanie, odp) => {
    const adres = path.posix.normalize(new URL(pytanie.url, "http://x").pathname)
    try {
      const tresc = await readFile(path.join(/^\/scena\.(html|js)$/.test(adres) ? TU : PUBLIC, adres))
      odp.writeHead(200, { "content-type": TYPY[path.extname(adres)] ?? "application/octet-stream" }).end(tresc)
    } catch { odp.writeHead(404).end() }
  })
  await new Promise(r => serwer.listen(0, "127.0.0.1", r))
  const profil = await mkdtemp(path.join(tmpdir(), "hala-"))
  const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--no-first-run", "--use-angle=metal", "about:blank"], { stdio: "ignore" })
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
    }
    const cdp = (method, params = {}) => new Promise(r => { czeka.set(++nr, r); ws.send(JSON.stringify({ id: nr, method, params })) })
    const js = async wyrazenie => {
      const { result } = await cdp("Runtime.evaluate", { expression: wyrazenie, awaitPromise: true, returnByValue: true })
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? "błąd w scenie")
      return result.result.value
    }
    await cdp("Runtime.enable")
    await cdp("Page.navigate", { url: `http://127.0.0.1:${serwer.address().port}/scena.html?kat=${KAT_MAPY}` })
    let gotowe = false
    for (let i = 0; i < 300 && !gotowe && !bledy.length; i++) { await spij(100); gotowe = await js("window.gotowe === true") }
    if (!gotowe) throw new Error("Scena się nie wczytała.\n" + bledy.join("\n").slice(0, 1500))
    await praca(js)
    ws.close()
  } finally {
    chrome.kill()
    serwer.close()
    await spij(300)
    await rm(profil, { recursive: true, force: true }).catch(() => {})
  }
}
