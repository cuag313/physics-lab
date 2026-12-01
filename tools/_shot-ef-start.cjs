const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
  p.on('pageerror', (e) => console.log('[pageerror]', e.message))
  await p.goto('http://localhost:5173/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1200)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '带电粒子在电场中的偏转')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(2000)
  const clickArea = async (n) => {
    const pt = await p.evaluate((name) => { const c = document.querySelector('canvas'); const a = c._dbg.areas.find((x) => x.n === name); const r = c.getBoundingClientRect(); return { x: r.x + a.x + a.w / 2, y: r.y + a.y + a.h / 2 } }, n)
    await p.mouse.click(pt.x, pt.y)
  }
  // 质子 + 板内步，看向下偏转
  await clickArea('boardParticle:proton')
  await sleep(300)
  await clickArea('boardStep:1')
  await sleep(400)
  await p.screenshot({ path: 'shot-ef-proton-step1.png' })
  // 电子 + 板内步，向上偏转
  await clickArea('boardParticle:electron')
  await sleep(300)
  await p.screenshot({ path: 'shot-ef-electron-step1.png' })
  // Start 自动播放：点开始后等两步
  await clickArea('boardStart')
  await sleep(1700)
  const dbg1 = await p.evaluate(() => { const c = document.querySelector('canvas'); return c._dbg })
  console.log('after step1:', JSON.stringify(dbg1.board))
  await sleep(1700)
  const dbg2 = await p.evaluate(() => { const c = document.querySelector('canvas'); return c._dbg })
  console.log('after step2:', JSON.stringify(dbg2.board))
  await p.screenshot({ path: 'shot-ef-auto-final.png' })
  await b.close()
})()
