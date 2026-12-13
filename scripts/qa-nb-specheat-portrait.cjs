/* 手机竖屏（force-landscape）比热容 Tab2 + 曲线面板 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=specificHeat'

const clickText = async (pg, text) => {
  await pg.evaluate(t => {
    const el = [...document.querySelectorAll('.nb-card')].find(c => c.innerText.includes(t))
    if (el) el.click()
  }, text)
  await sleep(400)
}
const clickSel = async (pg, sel, nth = 0) => {
  await pg.evaluate((s, i) => {
    const el = document.querySelectorAll(s)[i]
    if (el) el.click()
  }, sel, nth)
  await sleep(380)
}

;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  await pg.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1800)
  await clickSel(pg, '.scene-tab', 1)
  await sleep(1600)

  await clickText(pg, '水 100 g')
  await clickText(pg, '玻璃温度计')
  await clickText(pg, '酒精灯')
  await clickSel(pg, '.nb-lamp-hit')
  await clickText(pg, '火柴')
  await sleep(700)
  await clickSel(pg, '.nb-lamp-hit')
  await sleep(400)
  await clickSel(pg, '.nb-action', 0)
  await sleep(18000)
  await pg.screenshot({ path: '_specheat-port-water.png' })
  await clickSel(pg, '.nb-action', 2)
  await sleep(600)
  await pg.screenshot({ path: '_specheat-port-curve.png' })
  const box = await pg.evaluate(() => {
    const q = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }
    return { curve: q('.nb-curve'), stage: q('.nb-stage'), rotated: document.documentElement.classList.contains('force-landscape') }
  })
  console.log(JSON.stringify(box))
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })
