const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
  p.on('pageerror', (e) => { console.log('[pageerror]', e.message) })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { window.location.reload() })
  await sleep(1500)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1200)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(2000)

  // Tab1 板书截图
  await p.screenshot({ path: 'shot-faraday-iframe-tab1.png' })
  console.log('TAB1', JSON.stringify(await p.evaluate(() => window.__faradayScene && window.__faradayScene.getState())))

  // 切到 Tab2（iframe）
  await p.evaluate(() => { const sc = window.__faradayScene; if (sc) sc.setTab(2) })
  await sleep(7000)
  const frames = await p.frames()
  console.log('FRAMES', frames.length, 'SIM_URL', frames.slice(-1)[0] && frames.slice(-1)[0].url())
  await p.screenshot({ path: 'shot-faraday-iframe-tab2.png' })
  console.log('TAB2', JSON.stringify(await p.evaluate(() => window.__faradayScene && window.__faradayScene.getState())))

  b.close()
})()
