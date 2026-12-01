const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('ERR', e.stack))
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(700)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(400)
  await p.evaluate(() => { const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '练习使用多用电表'); if (d.length) d[d.length - 1].click() })
  await sleep(1800)
  await p.evaluate(() => {
    const t = [...document.querySelectorAll('button,div,span,a')].filter((x) => /自己动手/.test(x.innerText || '') && (x.innerText || '').length < 14)
    if (t.length) t[0].click()
  })
  await sleep(1200)

  const g = await p.$eval('canvas', (c) => {
    const r = c.getBoundingClientRect()
    return { left: r.x, top: r.y, w: c.clientWidth, h: c.clientHeight }
  })
  const panelW = Math.max(306, Math.min(g.w * 0.285, 420))
  const panelX = g.w - 10 - 44 - panelW
  const stage = { x: 8, y: 8, w: g.w < 1000 || g.h < 540 ? g.w - 16 : panelX - 18, h: g.h - 16 }
  const ss = Math.max(0.58, Math.min(1.32, Math.min(stage.w / 1000, stage.h / 760)))
  const ox = stage.x + (stage.w - 1000 * ss) / 2
  const oy = stage.y + (stage.h - 760 * ss) / 2
  const P = (x, y) => ({ x: g.left + ox + x * ss, y: g.top + oy + y * ss })
  const bbBottom = (stage.y + stage.h - oy) / ss - 8
  const bbH = Math.max(300, Math.min(470, bbBottom - 318))
  console.log('canvas', g, 'ss', ss, 'bbH', bbH)

  const sw = P(374 + 0.45 * 612, 318 + 0.80 * bbH)
  const jp = P(374 + 0.84 * 612, 318 + 0.47 * bbH)
  console.log('switch at', sw, 'jumper at', jp)

  await p.mouse.click(sw.x, sw.y)
  await sleep(700)
  await p.screenshot({ path: 'shot-mm-click1.png' })
  await p.mouse.click(jp.x, jp.y)
  await sleep(700)
  await p.screenshot({ path: 'shot-mm-click2.png' })
  // 点档位环：Ω ×1 在角度 135°（相对 knob 中心）
  const knob = P(0.365 * 438 + 14, 0.700 * 464 + 14)
  const kr = 0.152 * 338
  const a135 = 135 * Math.PI / 180
  const kp = { x: knob.x + Math.sin(a135) * kr * 1.25 * ss, y: knob.y - Math.cos(a135) * kr * 1.25 * ss }
  await p.mouse.click(kp.x, kp.y)
  await sleep(900)
  console.log('select value after ring click:', await p.$eval('select', (s) => s.value))
  console.log('done')
  await b.close()
})()
