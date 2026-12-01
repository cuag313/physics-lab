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
  await sleep(1200)
  const st0 = await p.evaluate(() => window.__faradayScene.getState())
  console.log('IDLE', JSON.stringify(st0))
  const sc = st0.swRect
  // 断开：点一次
  await p.mouse.click(sc.x, sc.y)
  for (let i = 0; i < 10; i++) { await sleep(40); const s = await p.evaluate(() => window.__faradayScene.getState()); console.log('OPEN', i, s.swClosed, 'emf', s.emf, 'needle', s.needle, 'i', s.iPrimary) }
  await p.screenshot({ path: 'shot-mutual-open.png' })
  await sleep(900)
  // 闭合：再点一次
  await p.mouse.click(sc.x, sc.y)
  await sleep(70)
  const sk = await p.evaluate(() => window.__faradayScene.getState())
  console.log('CLOSE-KICK', JSON.stringify(sk))
  await p.screenshot({ path: 'shot-mutual-close.png' })
  await b.close()
})()

