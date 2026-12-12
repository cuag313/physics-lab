/* 找烧杯本体可抓取点，验证只动烧杯不动铁架台 */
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
  const grid = await pg.evaluate(() => {
    const w = document.querySelector('[data-item="water:paraffin"]')
    const fr = w.querySelector('.nb-water-fill').getBoundingClientRect()
    const out = []
    for (const fx of [0.12, 0.3, 0.5, 0.7, 0.88]) {
      for (const fy of [0.2, 0.55, 0.85]) {
        const x = fr.x + fr.width * fx; const y = fr.y + fr.height * fy
        const el = document.elementFromPoint(x, y)
        const inBeaker = el && el.closest('[data-item="water:paraffin"]') !== null
        out.push({ fx, fy, x: Math.round(x), y: Math.round(y), cls: el && (el.className.baseVal ?? el.className), inBeaker })
      }
    }
    return out
  })
  console.log(JSON.stringify(grid.filter(g => g.inBeaker), null, 0))
  const pick = grid.find(g => g.inBeaker)
  if (!pick) { console.log('无可用抓取点'); await browser.close(); return }
  const before = await pg.evaluate(() => ({
    beaker: getComputedStyle(document.querySelector('[data-item="water:paraffin"]')).transform,
    rig: getComputedStyle(document.querySelector('.nb-rig')).transform,
  }))
  await pg.mouse.move(pick.x, pick.y); await pg.mouse.down()
  for (let i = 1; i <= 12; i++) { await pg.mouse.move(pick.x - i * 8, pick.y + i * 2); await sleep(25) }
  await pg.mouse.up(); await sleep(500)
  const after = await pg.evaluate(() => ({
    beaker: getComputedStyle(document.querySelector('[data-item="water:paraffin"]')).transform,
    rig: getComputedStyle(document.querySelector('.nb-rig')).transform,
    toast: document.querySelector('.nb-toast')?.innerText,
  }))
  console.log('before', JSON.stringify(before))
  console.log('after ', JSON.stringify(after))
  console.log('烧杯移动:', before.beaker !== after.beaker, '| 铁架台被拖走:', before.rig !== after.rig)
  await pg.screenshot({ path: '_nb-fix-drag.png' })
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })