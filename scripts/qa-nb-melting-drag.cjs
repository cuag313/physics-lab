/* 修复4 验证：抓烧杯杯身只动烧杯，不再拖走整套铁架台 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  await pg.setViewport({ width: 1440, height: 900 })
  await pg.goto('http://localhost:5173/physics-lab/?exp=meltingCurve', { waitUntil: 'networkidle2' })
  await sleep(1500)
  await pg.evaluate(() => document.querySelectorAll('.scene-tab')[1].click()); await sleep(1500)

  for (const n of ['冷水烧杯', '玻璃温度计', '酒精灯']) {
    const h = await pg.evaluateHandle(x => [...document.querySelectorAll('.nb-card')].find(c => c.innerText.includes(x)), n)
    const el = h.asElement(); const b = await el.boundingBox()
    await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await sleep(400)
  }

  const state = () => pg.evaluate(() => {
    const rig = document.querySelector('.nb-rig')
    const beaker = document.querySelector('[data-item="water:paraffin"]')
    const tr = m => (m && getComputedStyle(m).transform) || ''
    return { rig: tr(rig), beaker: tr(beaker) }
  })
  const before = await state()
  const bk = await pg.evaluate(() => {
    const e = document.querySelector('[data-item="water:paraffin"]'); const r = e.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  await pg.mouse.move(bk.x, bk.y); await pg.mouse.down()
  for (let i = 1; i <= 8; i++) { await pg.mouse.move(bk.x - i * 10, bk.y + i * 3); await sleep(30) }
  await pg.mouse.up(); await sleep(500)
  const after = await state()
  console.log('before', JSON.stringify(before))
  console.log('after ', JSON.stringify(after))
  console.log('铁架台是否被拖走:', before.rig !== after.rig)
  console.log('烧杯是否移动:', before.beaker !== after.beaker)
  await pg.screenshot({ path: '_nb-fix-drag.png' })
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })