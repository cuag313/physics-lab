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
  await p.evaluate(() => { const sc = window.__faradayScene; if (sc) sc.setTab(2) })
  await sleep(500)

  const state = () => p.evaluate(() => window.__faradayScene && window.__faradayScene.getState())
  console.log('STATE', JSON.stringify(await state()))

  // 1) 电表指示器 + 静止（v=0）→ ε 应 0
  await p.evaluate(() => { const sc = window.__faradayScene; sc.setIndicator('meter'); sc.setMotion('hold') })
  await sleep(300)
  await p.screenshot({ path: 'shot-faraday3-meter-hold.png' })
  console.log('METER_HOLD', JSON.stringify(await state()))

  // 2) 模拟靠近（v>0）
  await p.evaluate(() => { const sc = window.__faradayScene; sc.setMotion('approach') })
  await sleep(300)
  await p.screenshot({ path: 'shot-faraday3-meter-near.png' })
  console.log('METER_NEAR', JSON.stringify(await state()))

  // 3) 切灯泡指示器 + 靠近
  await p.evaluate(() => { const sc = window.__faradayScene; sc.setIndicator('bulb'); sc.setMotion('approach') })
  await sleep(300)
  await p.screenshot({ path: 'shot-faraday3-bulb-near.png' })
  console.log('BULB_NEAR', JSON.stringify(await state()))

  // 4) 模拟拖拽：直接改 depth/v 走内核路径
  await p.evaluate(() => {
    const c = document.querySelector('canvas')
    const s = c._sceneState
  })
  const dbg = await p.evaluate(() => document.querySelector('canvas')._dbg)
  console.log('DBG', JSON.stringify(dbg, null, 2))
  b.close()
})()
