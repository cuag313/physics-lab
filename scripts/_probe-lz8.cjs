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
  const pt = (lx, ly) => [geo.left + geo.ox + lx * geo.ss, geo.top + geo.oy + ly * geo.ss]
  const st = () => p.evaluate(() => {
    const c = document.querySelector('canvas')
    return c._st && { U: c._st.U, I: c._st.I, dir: c._st.dir, closed: c._st.closed, warm: c._st.warm, n: c._st.records.length }
  })

  console.log('geo', JSON.stringify(geo))
  console.log('init', JSON.stringify(await st()))

  // 1) 画布上点电源
  await p.mouse.click(...pt(476, 546)); await sleep(700)
  console.log('after canvas power', JSON.stringify(await st()))

  // 2) 画布上点顺
  await p.mouse.click(...pt(441, 522)); await sleep(600)
  console.log('after canvas dir+', JSON.stringify(await st()))

  // 3) 画布上点逆（第三段）
  await p.mouse.click(...pt(441, 562)); await sleep(600)
  console.log('after canvas dir-', JSON.stringify(await st()))

  // 4) 拖 U 旋钮（172,544），向上
  const ux = pt(172, 556)
  await p.mouse.move(...ux); await p.mouse.down()
  await p.mouse.move(ux[0], ux[1] - 80, { steps: 12 }); await p.mouse.up(); await sleep(500)
  console.log('after drag U', JSON.stringify(await st()))

  // 5) 拖 I 旋钮（264,544）
  const ix = pt(264, 556)
  await p.mouse.move(...ix); await p.mouse.down()
  await p.mouse.move(ix[0], ix[1] - 80, { steps: 12 }); await p.mouse.up(); await sleep(500)
  console.log('after drag I', JSON.stringify(await st()))

  // 6) 工具栏「记录」
  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('记录')); q && q.click() })
  await sleep(500)
  console.log('after record', JSON.stringify(await st()))

  // 7) 各命中区扫描：在画布上按 40px 网格点一遍，看哪些能改状态
  const hits = await p.evaluate(() => (document.querySelector('canvas')._hits || []).map((a) => ({ x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h), cur: a.cursor || '' })))
  console.log('hits', JSON.stringify(hits))
  console.log('errors', JSON.stringify(errs))
  await b.close()
})()
