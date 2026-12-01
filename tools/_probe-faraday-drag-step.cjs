const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(1200)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1000)
  await p.evaluate(() => { const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律'); if (els.length) els[els.length - 1].click() })
  await sleep(1800)
  await p.evaluate(() => window.__faradayScene.setTab(1))
  await sleep(500)
  const r = (await p.evaluate(() => window.__faradayScene.getState())).magRect
  const x = r.x + r.w / 2, y0 = r.y + 20
  console.log('rect', JSON.stringify(r))
  await p.mouse.move(x, y0); await p.mouse.down()
  for (let i = 1; i <= 10; i++) {
    await p.mouse.move(x, y0 + i * 7.5); await sleep(30)
    const st = await p.evaluate(() => window.__faradayScene.getState())
    console.log('move', (i * 7.5).toFixed(1), 'depth', st.depth, 'emf', st.emf, 'needle', st.needle)
  }
  await p.mouse.up()
  await b.close()
})()
