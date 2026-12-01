const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('pageerror', (e) => console.log('[pageerror]', e.message))
  p.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 200)) })
  await p.goto('http://localhost:5173/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1200)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '楞次定律探究')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(1600)

  const center = async (name) => p.evaluate((n) => {
    const c = document.querySelector('canvas')
    const a = (c._clickAreas || []).find((x) => x.n === n)
    if (!a) return null
    const r = c.getBoundingClientRect()
    return { x: r.x + (a.x + a.w / 2) * (r.width / c.width), y: r.y + (a.y + a.h / 2) * (r.height / c.height) }
  }, name)
  const click = async (n) => {
    const pt = await center(n)
    if (!pt) { console.log('[miss]', n); return }
    await p.mouse.click(pt.x, pt.y)
  }

  await p.screenshot({ path: 'shot-lenz-t1-s0.png' })
  for (let i = 1; i <= 3; i++) {
    await click(`boardStep:${i}`)
    await sleep(1400)
    await p.screenshot({ path: `shot-lenz-t1-s${i}.png` })
  }
  // 磁极切换后看 step2
  await click('boardBtn:2')
  await click('boardStep:2')
  await sleep(1200)
  await p.screenshot({ path: 'shot-lenz-t1-s2S.png' })

  // Tab2 现状
  await p.evaluate(() => { const t = [...document.querySelectorAll('.scene-tab')].find((x) => (x.innerText || '').includes('设备操作')); if (t) t.click() })
  await sleep(1000)
  await p.screenshot({ path: 'shot-lenz-t2-now.png' })

  const dbg = await p.evaluate(() => {
    const c = document.querySelector('canvas')
    return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight, dbg: c._dbg && c._dbg.tab }
  })
  console.log('canvas', JSON.stringify(dbg))
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
