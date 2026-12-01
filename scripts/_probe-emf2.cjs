const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('PAGEERR', e.message))
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(400)
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '测量电源电动势和内阻')
    if (d.length) d[d.length - 1].click()
  })
  await sleep(2000)
  await p.evaluate(() => { const t = [...document.querySelectorAll('.scene-tab')].find((x) => x.innerText.includes('自己动手')); if (t) t.click() })
  await sleep(900)

  const geo = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    const r = cv.getBoundingClientRect()
    const hits = cv._hits || []
    const slider = hits.find((a) => a.cursor === 'ew-resize' && a.h < 60)
    const sw = [...hits].sort((a, b) => b.w * b.h - a.w * a.h)[0]
    return { left: r.left, top: r.top, slider: { x: slider.x + slider.w / 2, y: slider.y + slider.h / 2, w: slider.w }, sw: { x: sw.x + sw.w / 2, y: sw.y + sw.h / 2 } }
  })
  console.log('geo', JSON.stringify(geo))

  const btn = async (txt) => {
    await p.evaluate((t) => {
      const bt = [...document.querySelectorAll('button')].find((x) => x.innerText.includes(t))
      if (bt) bt.click()
    }, txt)
    await sleep(400)
  }
  const tasks = () => p.evaluate(() => {
    const sp = [...document.querySelectorAll('span')].find((x) => x.innerText.startsWith('任务 '))
    return sp ? sp.innerText : '?'
  })

  await btn('合上闸刀')
  await sleep(600)
  console.log('合闸后', await tasks())

  // 拖滑片：从最左往右，逐步减小外阻，每步记录一组
  const x0 = geo.left + geo.slider.x
  const y0 = geo.top + geo.slider.y
  const x1 = geo.left + geo.slider.x + geo.slider.w / 2
  for (let i = 0; i < 6; i++) {
    const tx = x0 + (i / 5) * (x1 - x0) * 0.9
    await p.mouse.move(x0, y0)
    await p.mouse.down()
    await p.mouse.move(tx, y0, { steps: 6 })
    await p.mouse.up()
    await sleep(450)
    await btn('📌 记录')
  }
  console.log('记录后', await tasks())
  await p.screenshot({ path: 'shot-emf-fit.png' })

  // 读行: 找 canvas 任务的 tip 不可读，改为点截图后人工看
  await p.mouse.click(geo.left + geo.sw.x, geo.top + geo.sw.y)
  await sleep(700)
  console.log('断开后', await tasks())
  await p.screenshot({ path: 'shot-emf-off.png' })
  await b.close()
})()
