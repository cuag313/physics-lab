/* 验证场景一：拖动磁铁 → 感应电动势 → G 表指针偏转 */
const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('pageerror', (e) => console.log('[pageerror]', e.message))
  p.on('response', (r) => { if (r.status() >= 400) console.log('[http]', r.status(), r.url().slice(-60)) })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(1200)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1000)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(1800)

  await p.screenshot({ path: 'shot-mag-idle.png' })
  const s0 = await p.evaluate(() => window.__faradayScene.getState())
  console.log('IDLE', JSON.stringify(s0))
  if (!s0.magRect) { console.log('NO magRect'); await b.close(); return }

  const { x, y } = s0.magRect
  await p.mouse.move(x, y)
  await p.mouse.down()
  for (let i = 1; i <= 10; i++) { await p.mouse.move(x, y + i * 4); await sleep(35) }
  const mid = await p.evaluate(() => window.__faradayScene.getState())
  console.log('DRAG-MID', JSON.stringify(mid))
  await p.screenshot({ path: 'shot-mag-drag.png' })
  for (let i = 11; i <= 20; i++) { await p.mouse.move(x, y + i * 4); await sleep(35) }
  await p.mouse.up()
  await sleep(160)
  const afterUp = await p.evaluate(() => window.__faradayScene.getState())
  console.log('AFTER-UP', JSON.stringify(afterUp))
  await p.screenshot({ path: 'shot-mag-dragged.png' })
  await sleep(900)
  const settled = await p.evaluate(() => window.__faradayScene.getState())
  console.log('SETTLED', JSON.stringify(settled))
  await p.screenshot({ path: 'shot-mag-settled.png' })
  await b.close()
})()
