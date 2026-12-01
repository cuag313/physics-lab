const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()) })
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(500)
  await p.evaluate(() => { const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '洛伦兹力与带电粒子偏转'); if (d.length) d[d.length - 1].click() })
  await sleep(2000)

  // Tab1 截图
  await p.screenshot({ path: 'shot-lz-tab1.png' })

  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('自己动手')); q && q.click() })
  await sleep(1200)

  const geo = await p.evaluate(() => {
    const c = document.querySelector('canvas')
    const r = c.getBoundingClientRect()
    const W = r.width, H = r.height
    const panelW = Math.max(306, Math.min(W * 0.285, 420))
    const panelX = W - 10 - 44 - panelW
    const stageW = panelX - 18, stageH = H - 16
    const ss = Math.max(0.58, Math.min(1.32, Math.min(stageW / 1000, stageH / 760)))
    return { left: r.left, top: r.top, ss, ox: 8 + (stageW - 1000 * ss) / 2, oy: 8 + (stageH - 760 * ss) / 2, w: r.width, h: r.height }
  })
  const pt = (lx, ly) => [geo.left + geo.ox + lx * geo.ss, geo.top + geo.oy + ly * geo.ss]
  const st = () => p.evaluate(() => {
    const c = document.querySelector('canvas')
    const s = c._st
    return s && {
      U: s.U, Ud: s.Ud, I: s.I, pol: s.pol, eOn: s.eOn, bOn: s.bOn,
      closed: s.closed, warm: Math.round(s.warm * 100) / 100, n: s.records.length,
      tasks: Object.keys(s.tasks).filter((k) => s.tasks[k]),
    }
  })
  const shot = async (name) => {
    await p.screenshot({
      path: name,
      clip: { x: geo.left + geo.ox, y: geo.top + geo.oy, width: 1000 * geo.ss, height: 760 * geo.ss },
    })
  }
  const drag = async (lx, ly, dy) => {
    const a = pt(lx, ly)
    await p.mouse.move(...a); await p.mouse.down()
    await p.mouse.move(a[0], a[1] + dy, { steps: 14 }); await p.mouse.up(); await sleep(450)
  }

  console.log('geo', JSON.stringify(geo))
  console.log('init', JSON.stringify(await st()))

  await shot('shot-lz2d-off.png')

  await p.mouse.click(...pt(474, 558)); await sleep(300)
  await sleep(2400)
  console.log('power', JSON.stringify(await st()))

  await drag(311, 530, -70)                            // 加速极电压 ↑
  console.log('U', JSON.stringify(await st()))

  await p.mouse.click(...pt(161, 542)); await sleep(300)  // 极性 −
  console.log('pol-', JSON.stringify(await st()))

  await p.mouse.click(...pt(440, 522)); await sleep(350)  // 偏转开关
  console.log('eOn', JSON.stringify(await st()))

  await drag(225, 530, -60)                            // 偏转板电压 ↑
  console.log('Ud', JSON.stringify(await st()))
  await shot('shot-lz2d-e-neg.png')

  await p.mouse.click(...pt(161, 519)); await sleep(500)  // 极性 ＋
  console.log('pol+', JSON.stringify(await st()))
  await shot('shot-lz2d-e-pos.png')

  await p.mouse.click(...pt(440, 522)); await sleep(350)  // 关偏转
  await p.mouse.click(...pt(462, 522)); await sleep(400)  // 开励磁
  console.log('bOn', JSON.stringify(await st()))
  await drag(397, 530, -55)                            // 励磁电流 ↑
  console.log('I', JSON.stringify(await st()))
  await shot('shot-lz2d-b.png')

  // 再加 I 看圆环缩小
  await drag(397, 530, -60)
  console.log('I2', JSON.stringify(await st()))
  await shot('shot-lz2d-b-small.png')

  // 3D
  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('3D 视角')); q && q.click() })
  await sleep(2600)
  await p.screenshot({ path: 'shot-lz3d-home.png' })
  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('励磁电流')); q && q.click() })
  await sleep(1600)
  await p.screenshot({ path: 'shot-lz3d-knobI.png' })
  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('偏转板电压')); q && q.click() })
  await sleep(1600)
  await p.screenshot({ path: 'shot-lz3d-knobUd.png' })

  console.log('errors', JSON.stringify(errs))
  await b.close()
})()
