const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 3 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(1200)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1000)
  await p.evaluate(() => { const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律'); if (els.length) els[els.length - 1].click() })
  await sleep(1600)
  await p.evaluate(() => { const btn = [...document.querySelectorAll('button')].find((x) => (x.innerText || '').includes('小线圈套入大线圈')); if (btn) btn.click() })
  await sleep(1000)
  const st = await p.evaluate(() => window.__faradayScene.getState())
  // 取 A/B 区域：magRect 不含此处，用画布比例估算
  const box = await p.evaluate(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })
  console.log('canvas', JSON.stringify(box))
  const cx = 660
  const clips = [ { x: 30, y: 360, width: 480, height: 350, n: 'shot-zoom-left.png' }, { x: 555, y: 430, width: 230, height: 290, n: 'shot-zoom-ab.png' } ]; for (const c of clips) { await p.screenshot({ path: c.n, clip: { x: c.x, y: c.y, width: c.width, height: c.height } }) }
  await b.close()
})()


