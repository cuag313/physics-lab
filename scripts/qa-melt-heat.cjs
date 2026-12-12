/* 熔化实验「加热中」画面：验证火焰/气泡/曲线/读数 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const URL = 'http://localhost:5173/physics-lab/?exp=meltingCurve'
const sleep = ms => new Promise(r => setTimeout(r, ms))

;(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await b.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push(String(e)))
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
  await pg.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const cdp = await pg.createCDPSession()
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }] })
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(2000)

  const clickText = async t => {
    const h = await pg.evaluateHandle(t => {
      const els = [...document.querySelectorAll('button')].filter(e => e.innerText.includes(t))
      return els[0] || null
    }, t)
    const el = h.asElement()
    if (!el) return false
    const bb = await el.boundingBox()
    await pg.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2)
    return true
  }

  console.log('click 加热', await clickText('开始加热'))
  await sleep(6500)
  await pg.screenshot({ path: '_melt3-ls-heat.png' })
  await sleep(7000)
  await pg.screenshot({ path: '_melt3-ls-heat2.png' })
  console.log('errs', errs.slice(0, 3))

  // 桌面同屏再看一眼
  const p2 = await b.newPage()
  await p2.setViewport({ width: 1366, height: 768 })
  await p2.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1800)
  const h2 = await p2.evaluateHandle(() => [...document.querySelectorAll('button')].find(e => e.innerText.includes('开始加热')))
  const el2 = h2.asElement()
  if (el2) { const bb = await el2.boundingBox(); await p2.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2) }
  await sleep(9000)
  await p2.screenshot({ path: '_melt3-desk-heat.png' })
  await b.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })