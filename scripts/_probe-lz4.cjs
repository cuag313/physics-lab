const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console:' + m.text()) })
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(500)
  await p.evaluate(() => { const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '洛伦兹力与带电粒子偏转'); if (d.length) d[d.length - 1].click() })
  await sleep(2000)

  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('3D 视角')); q && q.click() })
  await sleep(3000)
  await p.screenshot({ path: 'shot-lz3d-home.png' })

  const nCanvas = await p.evaluate(() => document.querySelectorAll('canvas').length)
  console.log('canvas count', nCanvas)

  // 画布几何（3D 浮层里的 canvas 是最后一个）
  const box = await p.evaluate(() => {
    const cs = document.querySelectorAll('canvas')
    const c = cs[cs.length - 1]
    const r = c.getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height }
  })
  console.log('box', JSON.stringify(box))

  const dbl = async (fx, fy) => {
    const x = box.x + box.w * fx
    const y = box.y + box.h * fy
    await p.mouse.click(x, y)
    await sleep(70)
    await p.mouse.click(x, y)
    await sleep(1600)
  }

  // 双击泡（画面中心偏上）
  await dbl(0.5, 0.46)
  await p.screenshot({ path: 'shot-lz3d-focus.png' })

  // 拖拽旋转
  const cx = box.x + box.w * 0.5
  const cy = box.y + box.h * 0.55
  await p.mouse.move(cx, cy)
  await p.mouse.down()
  await p.mouse.move(cx - 260, cy - 60, { steps: 14 })
  await p.mouse.up()
  await sleep(1200)
  await p.screenshot({ path: 'shot-lz3d-rot.png' })

  // 滚轮缩放
  await p.mouse.move(cx, cy)
  await p.mouse.wheel({ deltaY: -420 })
  await sleep(1000)
  await p.screenshot({ path: 'shot-lz3d-zoom.png' })

  // Esc 关闭
  await p.keyboard.press('Escape')
  await sleep(600)
  const gone = await p.evaluate(() => document.querySelectorAll('canvas').length)
  console.log('after esc canvas count', gone)
  console.log('errors', JSON.stringify(errs))
  await b.close()
})()
