/* 探针：Tab2 画布热区是否存在、点击是否生效 */
const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'

;(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new' })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(800)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(500)
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '电表改装与校准')
    if (d.length) d[d.length - 1].click()
  })
  await sleep(1500)
  const t1 = await p.evaluate(() => {
    const cv = document.querySelector('.scene-main canvas')
    const r = cv.getBoundingClientRect()
    return { n: (cv._clickAreas || []).length, box: cv._clickAreas ? cv._clickAreas.slice(0, 4) : null, rect: { l: r.left, t: r.top, w: r.width, h: r.height }, attr: { w: cv.width, h: cv.height } }
  })
  console.log('TAB1', JSON.stringify(t1))
  await p.evaluate(() => { const t = [...document.querySelectorAll('.scene-tab')].find((x) => x.innerText.includes('校准实验')); if (t) t.click() })
  await sleep(900)
  const t2 = await p.evaluate(() => {
    const cv = document.querySelector('.scene-main canvas')
    const r = cv.getBoundingClientRect()
    const a = cv._clickAreas || []
    return { n: a.length, areas: a.map((x) => ({ x: Math.round(x.x), y: Math.round(x.y), w: Math.round(x.w), h: Math.round(x.h), drag: !!x.onDrag })), rect: { l: r.left, t: r.top, w: r.width, h: r.height }, attr: { w: cv.width, h: cv.height } }
  })
  console.log('TAB2', JSON.stringify(t2))
  await b.close()
})()
