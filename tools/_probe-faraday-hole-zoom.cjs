/* 孔口合成检查：静止 / 半插入 / 深插，放大 3 倍裁切（裁切窗口按静止态孔口固定） */
const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 3 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(1200)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1000)
  await p.evaluate(() => { const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律'); if (els.length) els[els.length - 1].click() })
  await sleep(1800)

  await p.evaluate(() => window.__faradayScene.setTab(1))
  await sleep(500)
  const r0 = (await p.evaluate(() => window.__faradayScene.getState())).magRect
  const cx = r0.x + r0.w / 2
  const mouth = r0.y + r0.h + 8 // 静止态磁铁下端 ≈ 孔口
  const clip = { x: Math.round(cx - 150), y: Math.round(mouth - 120), width: 300, height: 210 }
  console.log('clip', JSON.stringify(clip), 'mouth', mouth)

  const states = [
    { name: 'shot-hole-zoom-0.png', dy: 0 },
    { name: 'shot-hole-zoom-mid.png', dy: 80 },
    { name: 'shot-hole-zoom-1.png', dy: 170 },
  ]
  for (const s of states) {
    const y = r0.y + 20
    await p.mouse.move(cx, y)
    await p.mouse.down()
    if (s.dy) for (let i = 1; i <= 14; i++) { await p.mouse.move(cx, y + (s.dy * i) / 14); await sleep(18) }
    await sleep(500)
    const st = await p.evaluate(() => window.__faradayScene.getState())
    await p.screenshot({ path: s.name, clip })
    console.log(s.name, 'depth', st.depth)
    await p.mouse.up()
    await sleep(300)
    await p.evaluate(() => window.__faradayScene.setTab(1))
    await sleep(400)
  }
  await b.close()
})()
