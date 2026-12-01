/* 场景二：小线圈套大线圈 —— 截图 + 拖滑片验证 */
const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('pageerror', (e) => console.log('[pageerror]', e.message))
  p.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text()) })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(1200)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1000)
  await p.evaluate(() => { const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律'); if (els.length) els[els.length - 1].click() })
  await sleep(1800)
  // 切到第 2 个情景
  await p.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((x) => (x.innerText || '').includes('小线圈套入大线圈'))
    if (btn) btn.click()
  })
  await sleep(1200)
  let st = await p.evaluate(() => window.__faradayScene.getState())
  console.log('IDLE', JSON.stringify(st))
  await p.screenshot({ path: 'shot-mutual-idle.png' })

  // 拖滑片：向右快速拖
  const sr = st.sliderRect
  console.log('slider', JSON.stringify(sr))
  await p.mouse.move(sr.x, sr.y)
  await p.mouse.down()
  for (let i = 1; i <= 6; i++) { await p.mouse.move(sr.x + i * 18, sr.y); await sleep(30) }
  await sleep(60)
  st = await p.evaluate(() => window.__faradayScene.getState())
  console.log('DRAG', JSON.stringify({ rh: st.rhRatio, i: st.iPrimary, emf: st.emf, needle: st.needle }))
  await p.screenshot({ path: 'shot-mutual-drag.png' })
  await p.mouse.up()
  await sleep(900)
  st = await p.evaluate(() => window.__faradayScene.getState())
  console.log('SETTLED', JSON.stringify({ rh: st.rhRatio, emf: st.emf, needle: st.needle }))
  await p.screenshot({ path: 'shot-mutual-settled.png' })

  // 反向再拖（向左）
  await p.mouse.move(sr.x + 108, sr.y)
  await p.mouse.down()
  for (let i = 1; i <= 6; i++) { await p.mouse.move(sr.x + 108 - i * 18, sr.y); await sleep(30) }
  await sleep(60)
  st = await p.evaluate(() => window.__faradayScene.getState())
  console.log('DRAG-BACK', JSON.stringify({ rh: st.rhRatio, emf: st.emf, needle: st.needle }))
  await p.screenshot({ path: 'shot-mutual-back.png' })
  await p.mouse.up()
  await b.close()
})()
