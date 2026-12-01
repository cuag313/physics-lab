const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function openScene(p, w, h) {
  await p.setViewport({ width: w, height: h })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(800)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(450)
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
  p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()) })

  await openScene(p, 1680, 1000)
  await p.screenshot({ path: 'shot-emf6-tab1.png' })
  const info = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    const r = cv.getBoundingClientRect()
    return {
      left: r.left, top: r.top, w: r.width, h: r.height,
      hits: (cv._hits || []).map((a) => ({ x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h), cur: a.cursor })),
    }
  })
  console.log('canvas', JSON.stringify({ left: info.left, top: info.top, w: info.w, h: info.h }))
  console.log('hits', JSON.stringify(info.hits))

  const clickAt = async (hh) => {
    await p.mouse.click(info.left + hh.x + hh.w / 2, info.top + hh.y + hh.h / 2)
    await sleep(500)
  }
  // 第 1 个 hit 是开关，第 2 个是滑片，第 3 个是纵轴切换
  if (info.hits[0]) { await clickAt(info.hits[0]); await p.screenshot({ path: 'shot-emf6-closed.png' }) }
  if (info.hits[2]) { await clickAt(info.hits[2]); await p.screenshot({ path: 'shot-emf6-notzero.png' }) }
  if (info.hits[1]) {
    const s = info.hits[1]
    await p.mouse.move(info.left + s.x + 4, info.top + s.y + s.h / 2)
    await p.mouse.down()
    await p.mouse.move(info.left + s.x + s.w * 0.75, info.top + s.y + s.h / 2, { steps: 8 })
    await p.mouse.up()
    await sleep(500)
    await p.screenshot({ path: 'shot-emf6-slider.png' })
  }

  await openScene(p, 1180, 760)
  await p.screenshot({ path: 'shot-emf6-small.png' })

  await b.close()
})()
