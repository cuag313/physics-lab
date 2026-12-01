const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const open = async (p) => {
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(400)
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '测量电源电动势和内阻')
    if (d.length) d[d.length - 1].click()
  })
  await sleep(2000)
}
;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('PAGEERR', e.message))
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await open(p)
  await p.screenshot({ path: 'shot-emf-tab1b.png' })

  const info = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    const r = cv.getBoundingClientRect()
    return { left: r.left, top: r.top, hits: (cv._hits || []).map((a) => ({ x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h), c: a.cursor })) }
  })
  console.log('tab1 hits', JSON.stringify(info.hits))

  // 点第三个部位（锌筒）
  const h3 = info.hits[2]
  await p.mouse.click(info.left + h3.x + h3.w / 2, info.top + h3.y + h3.h / 2)
  await sleep(500)
  await p.screenshot({ path: 'shot-emf-tab1-part.png' })

  // 拖 Tab1 滑条到最右（R=5）
  const sl = info.hits.find((a) => a.c === 'ew-resize')
  await p.mouse.move(info.left + sl.x + sl.w * 0.1, info.top + sl.y + sl.h / 2)
  await p.mouse.down()
  await p.mouse.move(info.left + sl.x + sl.w * 0.9, info.top + sl.y + sl.h / 2, { steps: 8 })
  await p.mouse.up()
  await sleep(700)
  await p.screenshot({ path: 'shot-emf-tab1-slider.png' })

  // 小窗口
  await p.setViewport({ width: 1180, height: 760 })
  await sleep(1200)
  await p.screenshot({ path: 'shot-emf-compact1.png' })
  await p.evaluate(() => { const t = [...document.querySelectorAll('.scene-tab')].find((x) => x.innerText.includes('自己动手')); if (t) t.click() })
  await sleep(900)
  await p.screenshot({ path: 'shot-emf-compact2.png' })
  await b.close()
})()
