const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await new Promise(r => setTimeout(r, 1200))
  const info = await p.evaluate(() => {
    const cv = document.querySelector('.scene-main canvas') || document.querySelector('canvas')
    const r = cv.getBoundingClientRect()
    const shell = document.querySelector('.scene-main')
    const s = shell ? shell.getBoundingClientRect() : null
    return { attr: { w: cv.width, h: cv.height }, css: { w: r.width, h: r.height, l: r.left, t: r.top }, dpr: window.devicePixelRatio, shell: s && { w: s.width, h: s.height, l: s.left } }
  })
  console.log(JSON.stringify(info))
  await b.close()
})()
