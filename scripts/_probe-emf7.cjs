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
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '测量电源电动势和内阻')
    if (d.length) d[d.length - 1].click()
  })
  await sleep(1900)

  const info = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    const r = cv.getBoundingClientRect()
    return {
      left: r.left, top: r.top,
      hits: (cv._hits || []).map((a) => ({ x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) })),
      pts: (cv.__pts || []).length,
    }
  })
  console.log('hits', JSON.stringify(info.hits))

  // 合闸（自动记第 1 组）
  await p.mouse.click(info.left + info.hits[0].x + info.hits[0].w / 2, info.top + info.hits[0].y + info.hits[0].h / 2)
  await sleep(400)
  await p.screenshot({ path: 'shot-emf7-1.png' })

  // 拖滑片 3 次，每次松手记一组
  const s = info.hits[1]
  const y = info.top + s.y + s.h / 2
  for (const f of [0.25, 0.5, 0.72, 0.9]) {
    await p.mouse.move(info.left + s.x + 2, y)
    await p.mouse.down()
    await p.mouse.move(info.left + s.x + s.w * f, y, { steps: 6 })
    await p.mouse.up()
    await sleep(260)
  }
  await p.screenshot({ path: 'shot-emf7-2.png' })

  // 点「清空」
  await p.mouse.click(info.left + info.hits[2].x + info.hits[2].w / 2, info.top + info.hits[2].y + info.hits[2].h / 2)
  await sleep(350)
  await p.screenshot({ path: 'shot-emf7-3.png' })

  await b.close()
})()
