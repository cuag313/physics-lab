/* Tab1（实验演示）桌面截图 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  await pg.setViewport({ width: 1440, height: 900 })
  await pg.goto('http://localhost:5173/physics-lab/?exp=specificHeat', { waitUntil: 'networkidle2' })
  await sleep(1800)
  await pg.screenshot({ path: '_specheat-tab1-desk.png' })
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })
