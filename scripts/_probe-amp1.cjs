const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('PAGEERR', e.message))
  p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()) })
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(800)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(450)
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '探究安培力影响因素')
    if (d.length) d[d.length - 1].click()
  })
  await sleep(1800)
  await p.screenshot({ path: 'shot-amp-tab1.png' })

  // 切 Tab2
  await p.evaluate(() => {
    const b2 = [...document.querySelectorAll('button')].find((x) => x.innerText.includes('自己动手'))
    if (b2) b2.click()
  })
  await sleep(900)
  await p.screenshot({ path: 'shot-amp-tab2.png' })

  const info = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    const r = cv.getBoundingClientRect()
    return {
      left: r.left, top: r.top,
      hits: (cv._hits || []).map((a, i) => ({ i, x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h), cur: a.cursor })),
    }
  })
  console.log('hits', JSON.stringify(info.hits, null, 1))
  await b.close()
})()
