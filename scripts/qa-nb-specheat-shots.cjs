/* 出图：比热容 自己动手（Tab2）桌面 / 手机横屏 / 手机竖屏 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=specificHeat'
const TAG = process.argv[2] || 'base'

async function open (browser, vp) {
  const pg = await browser.newPage()
  await pg.setViewport(vp)
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1500)
  await pg.evaluate(() => document.querySelectorAll('.scene-tab')[1].click())
  await sleep(1400)
  return pg
}

async function shot (pg, name) {
  await pg.screenshot({ path: `_specheat-${TAG}-${name}.png` })
  const box = await pg.evaluate(() => {
    const st = document.querySelector('.nb-stage').getBoundingClientRect()
    return { stage: [Math.round(st.width), Math.round(st.height)] }
  })
  console.log(name, JSON.stringify(box))
}

;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })

  const desk = await open(browser, { width: 1440, height: 900 })
  await shot(desk, 'desk')

  const land = await open(browser, { width: 844, height: 390, isMobile: true, hasTouch: true })
  await shot(land, 'land')

  const port = await open(browser, { width: 390, height: 844, isMobile: true, hasTouch: true })
  await shot(port, 'port')

  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })
