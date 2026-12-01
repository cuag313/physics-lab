const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('pageerror', (e) => console.log('[pageerror]', e.message))
  p.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
  await p.goto('http://localhost:5173/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1200)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '楞次定律探究')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(1600)

  const d2 = async (dx, dy) => p.evaluate(([x, y]) => {
    const c = document.querySelector('canvas')
    const m = c._t2map
    const r = c.getBoundingClientRect()
    const kx = r.width / c.clientWidth
    return { x: r.x + (m.x0 + x * m.sc) * kx, y: r.y + (m.y0 + y * m.sc) * kx }
  }, [dx, dy])
  const click = async (name) => {
    const pt = await p.evaluate((n) => {
      const c = document.querySelector('canvas')
      const a = (c._clickAreas || []).find((x) => x.n === n)
      if (!a) return null
      const r = c.getBoundingClientRect()
      const kx = r.width / c.clientWidth
      return { x: r.x + (a.x + a.w / 2) * kx, y: r.y + (a.y + a.h / 2) * kx }
    }, name)
    if (!pt) { console.log('[miss]', name); return }
    await p.mouse.click(pt.x, pt.y)
  }
  const dbg = async (tag) => console.log(tag, JSON.stringify(await p.evaluate(() => {
    const c = document.querySelector('canvas'); return c._dbg && c._dbg.t2
  })))

  // Tab2
  await p.evaluate(() => { const t = [...document.querySelectorAll('.scene-tab')].find((x) => (x.innerText || '').includes('设备操作')); if (t) t.click() })
  await sleep(1200)
  await p.screenshot({ path: 'shot-lenz-t2-idle.png' })
  await dbg('idle')

  // 拖动磁铁：从 home 快速推到贴近环
  const from = await d2(300, 230)
  const to = await d2(404, 230)
  await p.mouse.move(from.x, from.y)
  await p.mouse.down()
  for (let i = 1; i <= 12; i++) {
    await p.mouse.move(from.x + (to.x - from.x) * i / 12, from.y)
    await sleep(16)
  }
  await p.screenshot({ path: 'shot-lenz-t2-approach.png' })
  await dbg('approach')
  await p.mouse.up()
  await sleep(160)
  await p.screenshot({ path: 'shot-lenz-t2-swing.png' })
  await dbg('swing')

  // 快速拖回（远离）
  await p.mouse.move(to.x, to.y)
  await p.mouse.down()
  for (let i = 1; i <= 10; i++) {
    await p.mouse.move(to.x + (from.x - to.x) * i / 10, from.y)
    await sleep(16)
  }
  await p.screenshot({ path: 'shot-lenz-t2-leave.png' })
  await dbg('leave')
  await p.mouse.up()

  // 塑料环对照
  await click('t2mat:pe')
  await sleep(300)
  await p.mouse.move(from.x, from.y)
  await p.mouse.down()
  for (let i = 1; i <= 10; i++) {
    await p.mouse.move(from.x + (to.x - from.x) * i / 10, from.y)
    await sleep(16)
  }
  await p.screenshot({ path: 'shot-lenz-t2-plastic.png' })
  await dbg('plastic')
  await p.mouse.up()

  // 开口铝环 + 自动演示
  await click('t2mat:al')
  await click('t2closed:false')
  await sleep(200)
  await p.screenshot({ path: 'shot-lenz-t2-open.png' })
  await click('t2closed:true')
  await click('t2auto')
  await sleep(1400)
  await p.screenshot({ path: 'shot-lenz-t2-auto.png' })
  await dbg('auto')

  const info = await p.evaluate(() => {
    const c = document.querySelector('canvas')
    return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight }
  })
  console.log('canvas', JSON.stringify(info))
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
