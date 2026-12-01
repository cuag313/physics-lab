// 场景三（导轨金属棒切割磁感线）：静止态 / 向右拖 / 向左拖 / 松手后
const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'

;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('pageerror', (e) => console.log('[pageerror]', e.message))
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(800)
  await p.evaluate(() => { window.location.reload() })
  await sleep(1500)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1200)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(2000)
  // 切到第三个 chip
  await p.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter((x) => /^[123]·/.test((x.innerText || '').trim()))
    if (btns[2]) btns[2].click()
  })
  await sleep(700)

  const st = () => p.evaluate(() => window.__faradayScene.getState())
  const s0 = await st()
  console.log('IDLE', JSON.stringify(s0)); console.log('METER', JSON.stringify(await p.evaluate(() => document.querySelector('canvas')._meterBox)))
  await p.screenshot({ path: 'shot-rod-idle.png' })

  const rod = s0.rodRect
  const y = rod.y

  // 向右快拖：从 rod.x 分 14 步推到 +260px
  await p.mouse.move(rod.x, y)
  await p.mouse.down()
  for (let i = 1; i <= 14; i++) {
    await p.mouse.move(rod.x + (260 * i) / 14, y)
    await sleep(16)
    if (i === 9) {
      console.log('MID-RIGHT', JSON.stringify(await st()))
      await p.screenshot({ path: 'shot-rod-mid-right.png' })
    }
  }
  const sRight = await st()
  console.log('DRAG-RIGHT', JSON.stringify(sRight))
  await p.screenshot({ path: 'shot-rod-right.png' })
  await p.mouse.up()
  await sleep(700)
  console.log('SETTLED', JSON.stringify(await st()))
  await p.screenshot({ path: 'shot-rod-settled.png' })

  // 向左拖
  const s1 = await st()
  await p.mouse.move(s1.rodRect.x, y)
  await p.mouse.down()
  for (let i = 1; i <= 14; i++) {
    await p.mouse.move(s1.rodRect.x - (240 * i) / 14, y)
    await sleep(16)
  }
  console.log('DRAG-LEFT', JSON.stringify(await st()))
  await p.screenshot({ path: 'shot-rod-left.png' })
  await p.mouse.up()
  await sleep(800)
  console.log('BACK', JSON.stringify(await st()))
  b.close()
})()

