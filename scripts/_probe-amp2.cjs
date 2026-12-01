const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('PAGEERR', e.message))
  await p.setViewport({ width: 1920, height: 1080 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(800)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(450)
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '探究安培力影响因素')
    if (d.length) d[d.length - 1].click()
  })
  await sleep(1600)
  const cv = await p.$('canvas')
  await cv.screenshot({ path: 'shot-amp-c-tab1.png' })
  const rect = await p.evaluate(() => {
    const c = document.querySelector('canvas')
    const r = c.getBoundingClientRect()
    return { w: r.width, h: r.height, left: r.left, top: r.top }
  })
  console.log('canvas', JSON.stringify(rect))
  await p.evaluate(() => {
    const b2 = [...document.querySelectorAll('button')].find((x) => x.innerText.includes('自己动手'))
    if (b2) b2.click()
  })
  await sleep(900)
  await cv.screenshot({ path: 'shot-amp-c-tab2.png' })
  await b.close()
})()
