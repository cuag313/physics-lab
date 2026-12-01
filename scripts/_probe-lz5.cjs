const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(500)
  await p.evaluate(() => { const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '洛伦兹力与带电粒子偏转'); if (d.length) d[d.length - 1].click() })
  await sleep(2000)

  // 进 Tab2
  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('自己动手')); q && q.click() })
  await sleep(1400)

  const geo = await p.evaluate(() => {
    const c = document.querySelector('canvas')
    const r = c.getBoundingClientRect()
    const W = r.width, H = r.height
    const panelW = Math.max(306, Math.min(W * 0.285, 420))
    const panelX = W - 10 - 44 - panelW
    const stageW = panelX - 18, stageH = H - 16
    const ss = Math.max(0.58, Math.min(1.32, Math.min(stageW / 1000, stageH / 760)))
    return { left: r.left, top: r.top, ss, ox: 8 + (stageW - 1000 * ss) / 2, oy: 8 + (stageH - 760 * ss) / 2 }
  })
  const click = async (lx, ly, wait = 500) => {
    await p.mouse.click(geo.left + geo.ox + lx * geo.ss, geo.top + geo.oy + ly * geo.ss)
    await sleep(wait)
  }

  await click(476, 546)      // 合电源
  await sleep(2600)
  await click(441, 522, 700) // 拨「顺」
  // 加励磁电流：拖 I 旋钮向上
  const ix = geo.left + geo.ox + 264 * geo.ss
  const iy = geo.top + geo.oy + 544 * geo.ss
  await p.mouse.move(ix, iy)
  await p.mouse.down()
  await p.mouse.move(ix, iy - 90, { steps: 10 })
  await p.mouse.up()
  await sleep(900)

  const st0 = await p.evaluate(() => {
    const c = document.querySelector('canvas')
    return c._st && { U: c._st.U, I: c._st.I, dir: c._st.dir, closed: c._st.closed }
  })
  console.log('before3d', JSON.stringify(st0))

  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('3D 视角')); q && q.click() })
  await sleep(3200)
  await p.screenshot({ path: 'shot-lz3d-bend.png' })

  // 双击泡（画面中心稍上）
  const box = await p.evaluate(() => {
    const cs = document.querySelectorAll('canvas')
    const c = cs[cs.length - 1]
    const r = c.getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height }
  })
  const bx = box.x + box.w * 0.5
  const by = box.y + box.h * 0.46
  await p.mouse.click(bx, by)
  await sleep(70)
  await p.mouse.click(bx, by)
  await sleep(1800)
  await p.screenshot({ path: 'shot-lz3d-bend-focus.png' })
  console.log('errors', JSON.stringify(errs))
  await b.close()
})()
