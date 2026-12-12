/* 出图：桌面数据表（一位小数）+ 手机横屏器材库 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=meltingCurve'

async function setup (pg, key) {
  const els = await pg.$$('.nb-card')
  for (const n of ['冷水烧杯', '冷水烧杯', '玻璃温度计', '玻璃温度计', '酒精灯', '酒精灯']) {
    const h = await pg.evaluateHandle(x => [...document.querySelectorAll('.nb-card')].find(c => c.innerText.includes(x)), n)
    const b = await h.asElement().boundingBox()
    await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await sleep(330)
  }
}
;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })

  // 桌面：加热到 15s 打开数据表
  const pg = await browser.newPage()
  await pg.setViewport({ width: 1440, height: 900 })
  await pg.goto(URL, { waitUntil: 'networkidle2' }); await sleep(1500)
  await pg.evaluate(() => document.querySelectorAll('.scene-tab')[1].click()); await sleep(1400)
  await setup(pg)
  await pg.evaluate(() => document.querySelector('.nb-match-box button').click()); await sleep(800)
  for (const i of [0, 0, 1, 1]) { const els = await pg.$$('.nb-lamp-hit'); const b = await els[i].boundingBox(); await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await sleep(320) }
  await pg.evaluate(() => document.querySelectorAll('.nb-action')[0].click())
  await sleep(15500)
  await pg.evaluate(() => document.querySelectorAll('.nb-action')[0].click())
  await sleep(400)
  await pg.screenshot({ path: '_nb-fix-desk.png' })
  await pg.evaluate(() => document.querySelector('.nb-table-button').click()); await sleep(600)
  await pg.screenshot({ path: '_nb-fix-table.png' })

  // 手机横屏
  const m = await browser.newPage()
  await m.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true })
  await m.goto(URL, { waitUntil: 'networkidle2' }); await sleep(1600)
  await m.evaluate(() => document.querySelectorAll('.scene-tab')[1].click()); await sleep(1600)
  await m.screenshot({ path: '_nb-fix-mobile.png' })
  const fit = await m.evaluate(() => {
    const st = document.querySelector('.nb-stage').getBoundingClientRect()
    const w = document.querySelector('.nb-svg').getBoundingClientRect()
    return { stage: [Math.round(st.width), Math.round(st.height)], world: [Math.round(w.width), Math.round(w.height)] }
  })
  console.log('手机', JSON.stringify(fit))
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })
