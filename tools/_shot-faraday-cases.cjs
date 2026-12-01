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

  for (const step of [0, 1, 2]) {
    await p.evaluate((i) => { window.__faradayScene && window.__faradayScene.setStep && window.__faradayScene.setStep(i) }, step)
    // 直接点对应 chip 按钮
    await p.evaluate((i) => {
      const btns = [...document.querySelectorAll('button')].filter((x) => /^[123]·/.test((x.innerText || '').trim()))
      if (btns[i]) btns[i].click()
    }, step)
    await sleep(600)
    const state = await p.evaluate(() => window.__faradayScene && window.__faradayScene.getState())
    console.log('STEP', step, JSON.stringify(state))
    await p.screenshot({ path: `shot-faraday-case-${step + 1}.png` })
  }
  b.close()
})()
