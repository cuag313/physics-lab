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
  await sleep(1500)

  const box = () => p.evaluate(() => {
    const c = document.querySelector('canvas')
    const r = c.getBoundingClientRect()
    return {
      left: r.left, top: r.top,
      hits: (c._hits || []).map((a, i) => ({ i, x: a.x, y: a.y, w: a.w, h: a.h })),
      st: { tab: c._st.tab, closed: c._st.closed, alpha: c._st.learnAlpha, hint: c._st.hintText, theta: c._st.theta },
    }
  })
  const clickAt = async (idx) => {
    const B = await box()
    const a = B.hits[idx]
    if (!a) { console.log('no hit', idx); return }
    await p.mouse.click(B.left + a.x + a.w / 2, B.top + a.y + a.h / 2)
    await sleep(280)
  }

  // Tab1：默认 α=90
  await p.screenshot({ path: 'shot-amp7-tab1.png' })
  console.log('tab1', (await box()).st)

  // 点 α=45，再通电（hit: 0/1/2 = α 0/45/90，3 = 通电）
  await clickAt(1)
  await clickAt(3)
  await p.screenshot({ path: 'shot-amp7-tab1-a45.png' })
  console.log('tab1 a45', (await box()).st)
  await clickAt(3)

  // 点 α=0，再通电
  await clickAt(0)
  await clickAt(3)
  await p.screenshot({ path: 'shot-amp7-tab1-a0.png' })
  console.log('tab1 a0', (await box()).st)

  // 回 α=90
  await clickAt(2)
  await clickAt(3)
  await p.screenshot({ path: 'shot-amp7-tab1-a90.png' })
  console.log('tab1 a90', (await box()).st)

  // Tab2：置零 → 切 F–sinα → 转到 45° → 合闸
  await p.evaluate(() => {
    const b2 = [...document.querySelectorAll('button')].find((x) => x.innerText.includes('自己动手'))
    if (b2) b2.click()
  })
  await sleep(900)
  await clickAt(5)
  await clickAt(9)
  const B1 = await box()
  const dial = B1.hits[6]
  const setAngle = async (deg) => {
    const rad = (deg * Math.PI) / 180
    const cxD = B1.left + dial.x + dial.w / 2
    const cyD = B1.top + dial.y + dial.h / 2
    await p.mouse.move(cxD + 30, cyD + 10)
    await p.mouse.down()
    await p.mouse.move(cxD + Math.cos(rad) * 30, cyD - Math.sin(rad) * 30, { steps: 8 })
    await p.mouse.up()
    await sleep(240)
  }
  await setAngle(45)
  await clickAt(0)
  await p.screenshot({ path: 'shot-amp7-tab2-a45.png' })
  console.log('tab2 a45', (await box()).st)
  await b.close()
})()
