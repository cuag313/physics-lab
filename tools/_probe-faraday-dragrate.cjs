const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(1200)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1000)
  await p.evaluate(() => { const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律'); if (els.length) els[els.length - 1].click() })
  await sleep(1600)
  await p.evaluate(() => { const btn = [...document.querySelectorAll('button')].find((x) => (x.innerText || '').includes('小线圈套入大线圈')); if (btn) btn.click() })
  await sleep(1000)
  const st = await p.evaluate(() => window.__faradayScene.getState())
  const s0 = st.sliderRect
  await p.mouse.move(s0.x, s0.y); await p.mouse.down()
  let peakE = 0, peakN = 0
  for (let i = 1; i <= 24; i++) {
    await p.mouse.move(s0.x + i * 7, s0.y)
    await sleep(8)
    const s = await p.evaluate(() => window.__faradayScene.getState())
    if (s.emf > peakE) peakE = s.emf
    if (Math.abs(s.needle) > Math.abs(peakN)) peakN = s.needle
    if (i === 24) console.log('MID', JSON.stringify({ emf: s.emf, needle: s.needle, i: s.iPrimary, rh: s.rhRatio }))
  }
  await p.screenshot({ path: 'shot-mutual-drag.png' })
  await p.mouse.up()
  console.log('PEAK', JSON.stringify({ peakE, peakN }))
  await b.close()
})()
