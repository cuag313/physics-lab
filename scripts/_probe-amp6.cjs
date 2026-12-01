const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('PAGEERR', e.message))
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(800)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(450)
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '探究安培力影响因素')
    if (d.length) d[d.length - 1].click()
  })
  await sleep(1600)
  await p.evaluate(() => {
    const b2 = [...document.querySelectorAll('button')].find((x) => x.innerText.includes('自己动手'))
    if (b2) b2.click()
  })
  await sleep(900)

  const box = () => p.evaluate(() => {
    const c = document.querySelector('canvas')
    const r = c.getBoundingClientRect()
    return {
      left: r.left, top: r.top,
      hits: (c._hits || []).map((a, i) => ({ i, x: a.x, y: a.y, w: a.w, h: a.h })),
      st: { mode: c._st.mode, closed: c._st.closed, tare: c._st.tare, hint: c._st.hintText },
    }
  })
  const clickAt = async (idx) => {
    const B = await box()
    const a = B.hits[idx]
    await p.mouse.click(B.left + a.x + a.w / 2, B.top + a.y + a.h / 2)
    await sleep(300)
  }

  // 1) 置零（未通电）→ 提示条
  await clickAt(5)
  await p.screenshot({ path: 'shot-amp6-toast.png' })
  console.log('tare', (await box()).st)

  // 2) 点 l2 导线卡（非 L 模式 → 自动切模式 + 自动断电）
  const B = await box()
  const lens = [2, 3, 4]
  await p.mouse.click(B.left + B.hits[lens[1]].x + B.hits[lens[1]].w / 2, B.top + B.hits[lens[1]].y + B.hits[lens[1]].h / 2)
  await sleep(300)
  await p.screenshot({ path: 'shot-amp6-len.png' })
  console.log('len', (await box()).st)

  // 3) 直接点记录（断电）→ 应给出可见提示
  const B2 = await box()
  const rec = B2.hits[10]
  await p.mouse.click(B2.left + rec.x + rec.w / 2, B2.top + rec.y + rec.h / 2)
  await sleep(300)
  await p.screenshot({ path: 'shot-amp6-rec.png' })
  console.log('rec', (await box()).st)

  // 4) 合闸后再点记录
  await clickAt(0)
  const B3 = await box()
  const rec2 = B3.hits[10]
  await p.mouse.click(B3.left + rec2.x + rec2.w / 2, B3.top + rec2.y + rec2.h / 2)
  await sleep(300)
  console.log('rec2', (await box()).st)
  await b.close()
})()
