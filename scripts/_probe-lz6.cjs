const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  await p.setViewport({ width: 1366, height: 768, deviceScaleFactor: 1.5 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(500)
  await p.evaluate(() => { const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '洛伦兹力与带电粒子偏转'); if (d.length) d[d.length - 1].click() })
  await sleep(2000)
  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('3D 视角')); q && q.click() })
  await sleep(2000)
  await p.screenshot({ path: 'shot-lz3d-1366.png' })
  // 底部条与右卡是否越界
  const box = await p.evaluate(() => {
    const vis = [...document.querySelectorAll('div')].filter((d) => d.textContent.includes('3D 器材') && d.getBoundingClientRect().width > 400)
    return vis.length ? vis[vis.length - 1].getBoundingClientRect().toJSON() : null
  })
  console.log('panel', JSON.stringify(box))
  console.log('errors', JSON.stringify(errs))
  await b.close()
})()
