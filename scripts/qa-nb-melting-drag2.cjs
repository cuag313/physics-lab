/* 定位烧杯可抓取点并验证拖拽只动烧杯 */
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
  const info = await pg.evaluate(() => {
    const w = document.querySelector('[data-item="water:paraffin"]')
    const wr = w.getBoundingClientRect()
    const fill = w.querySelector('.nb-water-fill')
    const fr = fill ? fill.getBoundingClientRect() : null
    const pt = fr ? { x: fr.x + fr.width / 2, y: fr.y + fr.height / 2 } : { x: wr.x, y: wr.y }
    const hit = document.elementFromPoint(pt.x, pt.y)
    return { world: [wr.x, wr.y, wr.width, wr.height], fill: fr && [fr.x, fr.y, fr.width, fr.height], pt, hitCls: hit && (hit.className.baseVal || hit.className), hitTag: hit && hit.tagName }
  })
  console.log('probe', JSON.stringify(info))
  const before = await pg.evaluate(() => getComputedStyle(document.querySelector('[data-item="water:paraffin"]')).transform)
  const rigBefore = await pg.evaluate(() => getComputedStyle(document.querySelector('.nb-rig')).transform)
  await pg.mouse.move(info.pt.x, info.pt.y); await pg.mouse.down()
  for (let i = 1; i <= 10; i++) { await pg.mouse.move(info.pt.x - i * 8, info.pt.y + i * 2); await sleep(30) }
  await pg.mouse.up(); await sleep(500)
  const after = await pg.evaluate(() => ({
    beaker: getComputedStyle(document.querySelector('[data-item="water:paraffin"]')).transform,
    rig: getComputedStyle(document.querySelector('.nb-rig')).transform,
    toast: document.querySelector('.nb-toast')?.innerText,
  }))
  console.log('before', before, rigBefore)
  console.log('after ', JSON.stringify(after))
  console.log('烧杯移动:', before !== after.beaker, '| 铁架台被拖走:', rigBefore !== after.rig)
  await pg.screenshot({ path: '_nb-fix-drag.png' })
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })