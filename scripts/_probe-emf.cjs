const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('PAGEERR', e.message))
  p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()) })
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(500)
  const found = await p.evaluate(() => {
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '测量电源电动势和内阻')
    if (d.length) d[d.length - 1].click()
    return d.length
  })
  console.log('clicked candidates', found)
  await sleep(2200)
  const box = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    if (!cv) return null
    const r = cv.getBoundingClientRect()
    return { left: r.left, top: r.top, w: r.width, h: r.height, hits: (cv._hits || []).length }
  })
  console.log('canvas', JSON.stringify(box))
  await p.screenshot({ path: 'shot-emf-tab1.png' })
  if (!box) { await b.close(); return }

  // 切 Tab2
  await p.evaluate(() => { const t = [...document.querySelectorAll('.scene-tab')].find((x) => x.innerText.includes('自己动手')); if (t) t.click() })
  await sleep(900)
  await p.screenshot({ path: 'shot-emf-tab2.png' })
  const h2 = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    return { n: (cv._hits || []).length, hits: (cv._hits || []).map((a) => ({ x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) })) }
  })
  console.log('tab2 hits', JSON.stringify(h2))
  await b.close()
})()

