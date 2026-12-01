const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 })
  p.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
  p.on('pageerror', (e) => { console.log('[pageerror]', e.message) })
  // 直接访问离线单文件 sim
  await p.goto('http://localhost:5173/physics-lab/phet/faradays-electromagnetic-lab.html?locale=zh_CN&homeScreen=false&initialScreen=2', { waitUntil: 'networkidle2' })
  await sleep(3500)
  const info = await p.evaluate(() => ({
    title: document.title,
    simHasCanvas: !!document.querySelector('canvas'),
    bodyText: document.body.innerText.slice(0, 200),
  }))
  console.log('INFO', JSON.stringify(info, null, 2))
  await p.screenshot({ path: 'shot-phet-local-probe.png' })
  b.close()
})()
