/* 场景一插入深度对照：拔出 / 半插入 / 插到底（每个状态重载页面，避免状态残留） */
const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'

;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const states = [
    { name: 'shot-mag-out.png', dy: -60, label: '拔出' },
    { name: 'shot-mag-half.png', dy: 88, label: '半插入' },
    { name: 'shot-mag-in.png', dy: 150, label: '插到底' },
  ]
  for (const s of states) {
    const p = await b.newPage()
    await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
    await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
    await sleep(1200)
    await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
    await sleep(1000)
    await p.evaluate(() => { const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律'); if (els.length) els[els.length - 1].click() })
    await sleep(1800)
    const r = (await p.evaluate(() => window.__faradayScene.getState())).magRect
    const x = r.x + r.w / 2, y = r.y + 20
    await p.mouse.move(x, y)
    await p.mouse.down()
    for (let i = 1; i <= 10; i++) { await p.mouse.move(x, y + (s.dy * i) / 10); await sleep(25) }
    await sleep(650)
    const st = await p.evaluate(() => window.__faradayScene.getState())
    console.log(s.label, JSON.stringify({ depth: st.depth, needle: st.needle, emf: st.emf }))
    await p.screenshot({ path: s.name })
    await p.mouse.up()
    await p.close()
  }
  await b.close()
})()
